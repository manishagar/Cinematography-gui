import { writeNotice, clearNotice } from "./remoteLogoutNotice.js";
import { publishSession } from "./sessionSync.js";
const TOKEN = 'svAdminToken';
const USER = 'svAdminUsername';
const LOGIN = '/shree-vani/admin/login';
export function token() {
  try { return sessionStorage.getItem(TOKEN); } catch { return null; }
}
// Decode for UI use only; the server verifies signature and authorization.
export function decodeToken(value = token()) {
  try {
    if (typeof value !== 'string') return null;
    const parts = value.split('.');
    if (parts.length !== 3 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')), c => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return claims && typeof claims === 'object' && !Array.isArray(claims) ? claims : null;
  } catch { return null; }
}
export function sessionId(value = token()) {
  const sid = decodeToken(value)?.sid;
  return typeof sid === 'string' && sid.trim() ? sid : null;
}
export function username(value = token()) {
  const c = decodeToken(value);
  return typeof c?.username === 'string' ? c.username : typeof c?.sub === 'string' ? c.sub : null;
}
export const userId = (value = token()) => decodeToken(value)?.userId ?? null;
export const roleId = (value = token()) => decodeToken(value)?.roleId ?? null;
export const loginMethod = (value = token()) => decodeToken(value)?.loginMethod ?? null;
export function expiresAt(value = token()) {
  const exp = decodeToken(value)?.exp;
  return typeof exp === 'number' && Number.isFinite(exp) && exp > 0 && Number.isSafeInteger(exp * 1000) ? exp * 1000 : null;
}
export function isTokenExpired(value = token(), now = Date.now()) {
  const end = expiresAt(value);
  return end === null || now >= end;
}
export function hasSession(value = token(), requireSid = true) {
  return !!(username(value) && expiresAt(value) && (!requireSid || sessionId(value)));
}
export function clearSession(notify = true) {
  const sid = sessionId();
  for (const key of [TOKEN, USER]) {
    try { sessionStorage.removeItem(key); } catch { /* storage unavailable */ }
  }
  if (notify && sid) publishSession("ended", sid);
}
export function saveSession(value, name, requireSid = true) {
  if (!hasSession(value, requireSid) || isTokenExpired(value) || typeof name !== 'string' || !name.trim() || username(value) !== name) {
    throw new Error('Invalid authentication response');
  }
  const previous = sessionId();
  try {
    sessionStorage.setItem(USER, name);
    sessionStorage.setItem(TOKEN, value);
  } catch (error) {
    clearSession(false);
    throw error;
  }
  clearNotice();
  if (sessionId(value) !== previous) publishSession("login", sessionId(value));
}
export function exitSession(notify = true, reason = null) {
  clearSession(notify);
  writeNotice(reason);
  window.location.replace(LOGIN);
}
