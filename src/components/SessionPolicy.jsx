import {useEffect,useState} from 'react';
import api from '../utils/axiosConfig';
import '../css/SessionPolicy.css';
const base='/admin/users/admin/sessions';
export default function SessionPolicy(){
 const [policy,setPolicy]=useState(null),[audit,setAudit]=useState([]),[error,setError]=useState('');
 useEffect(()=>{let active=true;Promise.all([api.get(base+'/policy'),api.get(base+'/audit')]).then(([p,a])=>{if(active){setPolicy(p.data);setAudit(a.data);}}).catch(()=>{if(active)setError('Unable to load session policy or history.');});return()=>{active=false};},[]);
 function download(){const blob=new Blob([JSON.stringify(audit,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='session-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="sv-p7"><h2>Session Security Policy</h2>{error&&<p role="alert">{error}</p>}{policy&&<div className="sv-p7-grid">{[['Idle timeout',policy.idleTimeoutMinutes+' minutes'],['Maximum duration',policy.maxSessionDurationHours+' hours'],['Maximum active sessions',policy.maxActiveSessions],['Refresh token rotation',policy.refreshRotation?'Enabled':'Disabled']].map(([k,v])=><article key={k}><small>{k}</small><strong>{v}</strong></article>)}</div>}<h2>Session Audit History</h2><button type="button" disabled={!audit.length} onClick={download}>Export history (JSON)</button><div className="sv-p7-table"><table><thead><tr><th>Action</th><th>Status</th><th>Method</th><th>Time (IST)</th></tr></thead><tbody>{audit.map((a,i)=><tr key={i}><td>{a.action}</td><td>{a.action_status}</td><td>{a.login_method}</td><td>{a.created_at?new Date(String(a.created_at).replace(' ','T').replace(/Z$/,'')+'Z').toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'—'}</td></tr>)}</tbody></table></div></section>;
}
