// Signals only: never transmit access JWTs or refresh credentials.
const KEY = 'sv-session-sync-v1';
const TYPES = new Set(['ended','verify','user-verify','login']);
const listeners = new Set();
const seen = new Set();
let channel;
export function matchesSessionEvent(event, sid, name) {
  if (!event || !sid) return false;
  return event.type === 'user-verify' ? !!name && event.username === name : event.sid === sid;
}
function receive(event) {
  if (!event || event.version !== 1 || !TYPES.has(event.type) || typeof event.id !== 'string' || typeof event.sid !== 'string' || !event.sid || typeof event.at !== 'number' || !Number.isFinite(event.at) || Math.abs(Date.now()-event.at)>120000 || seen.has(event.id)) return;
  seen.add(event.id); if(seen.size>256) seen.delete(seen.values().next().value);
  for(const listener of listeners) listener(event);
}
function init() {
  if(typeof window === 'undefined' || init.started) return;
  init.started=true;
  try { channel=new BroadcastChannel(KEY); channel.onmessage=e=>receive(e.data); } catch {}
  window.addEventListener('storage',e=>{if(e.key===KEY && e.newValue)try{receive(JSON.parse(e.newValue));}catch{}});
}
export function subscribeSession(listener) { init();listeners.add(listener);return ()=>listeners.delete(listener); }
export function publishSession(type,sid,username) {
  if(!TYPES.has(type)||!sid||typeof window==='undefined')return;
  init();
  const event={version:1,id:globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,type,sid,at:Date.now(),...(type==='user-verify'?{username}:{})};
  try{channel?.postMessage(event);}catch{}
  try{localStorage.setItem(KEY,JSON.stringify(event));localStorage.removeItem(KEY);}catch{}
}
