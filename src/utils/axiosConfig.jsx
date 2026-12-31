import axios from "axios";
import { token as currentToken, sessionId, exitSession, decodeToken, saveSession, username } from "./authStorage";
import { createRefreshCoordinator } from "./refreshCoordinator";
import { NETWORK_EVENT, failureKind } from "./networkFailure";
import { format } from "date-fns";

const RAW_BASE_URL =
  window._env_?.API_BASE_URL ||
  import.meta.env.VITE_BASE_URL_API;

if (!RAW_BASE_URL) {
  throw new Error(
    "API base URL is not defined. Check env-config.js or VITE_BASE_URL_API."
  );
}

const base = new URL(RAW_BASE_URL);
// Preserve configured gateway port.

export const CLEAN_BASE_URL = base.origin;

const api = axios.create({
  baseURL: CLEAN_BASE_URL,
  withCredentials: true,
  timeout: 20000,
});

api.interceptors.request.use(
  (config) => {
    const token =
      currentToken();
    const method = (config.method || "get").toUpperCase();
    const target = new URL(config.url || "", config.baseURL || CLEAN_BASE_URL);
    const isPublicAuthRequest = target.origin === new URL(CLEAN_BASE_URL).origin && (
      (method === "GET" && target.pathname === "/admin/users/admin/authentication/capabilities") ||
      (method === "POST" && target.pathname === "/admin/users/admin/login") ||
      (method === "PUT" && target.pathname === "/admin/users/admin/user/changeExpiredPassword")
    );

    if (target.origin !== base.origin) { config.withCredentials=false; config.headers.delete("Authorization"); return config; }
    if (isPublicAuthRequest) {
      if (typeof config.headers?.delete === "function") {
        config.headers.delete("Authorization");
      } else if (config.headers) {
        delete config.headers.Authorization;
        delete config.headers.authorization;
      }
      return config;
    }

    if (config._sessionBound && sessionId(token) !== config._sessionBound) {
      throw new Error("Session changed; request cancelled");
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      config._sentToken = token;
      config._sessionBound = sessionId(token);
    } else {
      config.headers.delete("Authorization");
    }

    if (token && config.method && !target.pathname.startsWith("/admin/users/admin/session") && !target.pathname.startsWith("/admin/users/admin/otp/") && !target.pathname.startsWith("/admin/users/admin/password/forgot/") && target.pathname !== "/admin/users/admin/logout") {
      const userData = decodeToken(token);
      const method = config.method.toUpperCase();

      if (!(config.data instanceof FormData) && userData?.username && (method === "POST" || method === "PUT")) {
        if (typeof config.data === "string") {
          config.data = JSON.parse(config.data);
        }

        config.data ||= {};

        if (method === "POST") {
          config.data.createdBy = userData.username;
          config.data.createdAt = format(
            new Date(),
            "yyyy-MM-dd'T'HH:mm:ss"
          );
        } else {
          config.data.modifiedBy = userData.username;
          config.data.modifiedAt = format(
            new Date(),
            "yyyy-MM-dd'T'HH:mm:ss"
          );
        }
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

const coordinate = createRefreshCoordinator({
 readToken: currentToken,
 sessionId,
 lock: navigator.locks ? (name, run) => navigator.locks.request(name, run) : null,
 request: async sid => {
  const response = await axios.post(CLEAN_BASE_URL + "/admin/users/admin/session/refresh",
   {sessionId: sid}, {withCredentials: true, timeout: 10000});
  return response.data;
 },
 accept: (data, previous) => {
  saveSession(data.token, username(previous), true);
  window.dispatchEvent(new CustomEvent("sv-session-refresh", {detail: data}));
 }
});
export function refreshSession(expected = currentToken()) { return coordinate(expected); }

function excluded(path) {
 const prefix = "/admin/users/admin/";
 return ["authentication/capabilities", "login", "user/changeExpiredPassword", "logout", "sessions/logout-all", "session/refresh"].some(p => path === prefix + p)
  || path.startsWith(prefix + "otp/") || path.startsWith(prefix + "password/forgot/")
  || /^\/admin\/users\/admin\/sessions\/[^/]+\/logout$/.test(path);
}
api.interceptors.response.use(r => r, async error => {
 const c = error.config;
 if (error.response?.status !== 401 || !c) throw error;
 const target = new URL(c.url || "", c.baseURL || CLEAN_BASE_URL);
 if (target.origin !== base.origin || excluded(target.pathname)) throw error;
 const sent = c._sentToken;
 const sid = sessionId(sent);
 if (!sid || sessionId() !== sid) throw error;
 if (c._retried) {
  if (currentToken() === sent) exitSession(true, "rejected");
  throw error;
 }
 c._retried = true;
 try { await refreshSession(sent); }
 catch (failure) {
  if (failure.response?.status === 401 && currentToken() === sent) exitSession(true, "rejected");
  const kind = failureKind(failure, navigator.onLine);
  if (kind && sessionId() === sid) window.dispatchEvent(new CustomEvent(NETWORK_EVENT,{detail:{sid,kind}}));
  throw failure;
 }
 if (sessionId() !== sid) throw new Error("Session changed; request cancelled");
 return api(c);
});
// Observe failures after the existing refresh interceptor has finished.
api.interceptors.response.use(r => r, error => {
 const c = error.config;
 if (c?._sessionBound && c._sessionBound === sessionId()) {
   const kind = failureKind(error, navigator.onLine);
   if (kind) window.dispatchEvent(new CustomEvent(NETWORK_EVENT, {detail:{sid:c._sessionBound,kind}}));
 }
 throw error;
});
export default api;
