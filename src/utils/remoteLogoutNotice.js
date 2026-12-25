// Fixed, non-sensitive messages; never display raw backend error text.
const KEY = 'sv-session-end-notice';
const messages = Object.freeze({
  rejected: 'Your session is no longer authorized. It may have expired or been signed out from another device. Please sign in again.',
  ended: 'This session has ended in another browser tab. Please sign in again.'
});
export function noticeMessage(code) {
  return Object.hasOwn(messages, code) ? messages[code] : '';
}
export function writeNotice(code, storage) {
  try { const s = storage ?? sessionStorage; if (noticeMessage(code)) s.setItem(KEY, code); else s.removeItem(KEY); } catch {}
}
export function readNotice(storage) {
  try { return noticeMessage((storage ?? sessionStorage).getItem(KEY)); } catch { return ''; }
}
export function clearNotice(storage) { writeNotice(null, storage); }
export function pollDelay(visible) { return visible ? 10000 : 30000; }
