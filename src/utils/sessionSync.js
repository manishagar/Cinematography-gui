// Call only after confirmed server logout. Never broadcast credentials.
export function announceSessionEnded(sid){
 if(!sid)return;
 try{localStorage.setItem('sv-session-ended',JSON.stringify({sid,nonce:crypto.randomUUID()}));}catch{}
}
