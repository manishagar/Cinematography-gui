import axios from "axios";
import { token as currentToken, sessionId, exitSession } from "./authStorage";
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
});

function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g,"+").replace(/_/g,"/")));
  } catch (error) {
    console.warn("Invalid JWT:", error.message);
    return null;
  }
}

api.interceptors.request.use(
  (config) => {
    const token =
      sessionStorage.getItem("svAdminToken") ||
      localStorage.getItem("authToken");
    const method = (config.method || "get").toUpperCase();
    const target = new URL(config.url || "", config.baseURL || CLEAN_BASE_URL);
    const isPublicAuthRequest = target.origin === new URL(CLEAN_BASE_URL).origin && (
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

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (token && config.method && !target.pathname.startsWith("/admin/users/admin/session") && !target.pathname.startsWith("/admin/users/admin/otp/") && target.pathname !== "/admin/users/admin/logout") {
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

let refreshing;
export function refreshSession(){
 if(refreshing)return refreshing;
 const initial=currentToken(), sid=sessionId(initial);
 const run=async()=>{
  if(!sid || sessionId()!==sid)throw new Error("Session ended");
  // A shared lock serializes cookie rotation across same-origin tabs.
  const r=await axios.post(CLEAN_BASE_URL+"/admin/users/admin/session/refresh",{}, {withCredentials:true,timeout:10000});
  if(sessionId()!==sid || sessionId(r.data.token)!==sid)throw new Error("Session changed");
  sessionStorage.setItem("svAdminToken",r.data.token);
  window.dispatchEvent(new CustomEvent("sv-session-refresh",{detail:r.data}));
  return r.data;
 };
 refreshing=(navigator.locks ? navigator.locks.request("sv-refresh-cookie",run) : Promise.reject(new Error("Browser session locking unavailable"))).finally(()=>refreshing=null);
 return refreshing;
}
api.interceptors.response.use(r=>r,async e=>{
 const c=e.config;
 if(e.response?.status===401 && c && !c._retried && currentToken() && new URL(c.url,c.baseURL||CLEAN_BASE_URL).origin===base.origin && !/\/(login|otp\/|changeExpiredPassword|logout|logout-all)/.test(c.url)){
  c._retried=true;
  try{await refreshSession();return api(c);}catch(err){if(err.response?.status===401 || err.response?.status===403)exitSession();throw err;}
 }
 if(e.response?.status===401 && c?._retried)exitSession();
 throw e;
});
export default api;
