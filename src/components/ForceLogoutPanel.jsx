import {useEffect,useRef,useState} from "react";
import api from "../utils/axiosConfig";
const path="/admin/users/admin/sessions/force-logout";
export default function ForceLogoutPanel(){
 const [allowed,setAllowed]=useState(false),[user,setUser]=useState(""),[sid,setSid]=useState(""),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false);
 useEffect(()=>{const c=new AbortController();api.get(path+"/permission",{signal:c.signal}).then(r=>{if(!c.signal.aborted)setAllowed(r.data?.allowed===true);}).catch(()=>{});return()=>c.abort();},[]);
 if(!allowed)return null;
 const valid=/^[1-9]\d*$/.test(user)&&Number.isSafeInteger(Number(user))&&(!sid.trim()||/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(sid.trim()));
 async function execute(){if(lock.current||!confirm||!valid)return;lock.current=true;setBusy(true);setMessage("");try{const r=await api.post(path,{userId:Number(user),sessionId:sid.trim()||null});if(!Number.isInteger(r.data?.revoked))throw Error("Unexpected response");setMessage(`${r.data.revoked} session(s) revoked.`);}catch(e){setMessage(e.response?.status===403?"Operation not permitted.":"Logout could not be confirmed. Verify before retrying.");}finally{lock.current=false;setBusy(false);setConfirm(false);}}
 return <section className="svsm-panel sv-force-panel"><h2>Administrator Force Logout</h2><p>Revoke another user's session or all their sessions. Obtain the user ID from your authorized user management records.</p><form onSubmit={e=>{e.preventDefault();if(valid&&!busy)setConfirm(true);}}><label>User ID<input inputMode="numeric" value={user} disabled={busy||confirm} onChange={e=>setUser(e.target.value)} required/></label><label>Session ID (optional; blank means all)<input value={sid} disabled={busy||confirm} onChange={e=>setSid(e.target.value)}/></label><button className="svsm-danger" disabled={!valid||busy||confirm}>Review force logout</button></form>{confirm&&<div role="alert"><p>Revoke {sid.trim()?"the selected session":"all active sessions"} for user {user}?</p><button className="svsm-outline" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button> <button className="svsm-danger" disabled={busy} onClick={execute}>{busy?"Processing…":"Confirm force logout"}</button></div>}<p role="status">{message}</p></section>;
}
