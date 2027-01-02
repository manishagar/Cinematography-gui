import NotificationManagement from "../components/NotificationManagement";
import Phase6Audit from "../components/Phase6Audit";
import SecurityCenter from "../components/security/SecurityCenter";
import AdminSidebar from "../components/AdminSidebar";
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import '../css/ShreeVaniAdminDashboard.css';
import api from '../utils/axiosConfig';
import {clearSession,sessionId,username} from '../utils/authStorage';
import SessionManagement from './SessionManagement';
import SecuritySettings from '../components/SecuritySettings';
import LoginHistory from '../components/LoginHistory';

export default function ShreeVaniAdminDashboard() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isSessionPage = pathname === "/shree-vani/admin/settings/session-management";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overview,setOverview]=useState({});
  const [revision,setRevision]=useState(0);
  const userName=username() || 'Administrator';
  useEffect(()=>{
    if(pathname!=="/shree-vani/admin/dashboard")return;
    const controller=new AbortController();
    setOverview({});
    const load=(key,path,parse)=>api.get(path,{signal:controller.signal,timeout:10000}).then(r=>{
      const value=parse(r.data); if(!controller.signal.aborted)setOverview(old=>({...old,[key]:{value}}));
    }).catch(e=>{if(!controller.signal.aborted)setOverview(old=>({...old,[key]:{error:e.response?.status===403?'Access restricted':'Unavailable'}}));});
    load('sessions','/admin/users/admin/sessions/active',d=>{if(!Array.isArray(d?.sessions))throw Error();return d.sessions.length;});
    load('audit','/admin/users/admin/operations/audit/summary',d=>{if(!Array.isArray(d?.events)||!Array.isArray(d?.daily))throw Error();return d;});
    load('history','/admin/users/admin/security/history',d=>{if(!Array.isArray(d))throw Error();return d;});
    return ()=>controller.abort();
  },[pathname,revision]);
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutInProgress = useRef(false);

  const logout = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;
    setLoggingOut(true);
    const owner = sessionId();

    try {
      const storedToken = sessionStorage.getItem('svAdminToken');
      if (storedToken?.trim()) {
        const token = storedToken.trim().replace(/^Bearer\s+/i, '');
        const response = await api.post('/admin/users/admin/logout', null, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 10000,
        });
        if (String(response.data?.status || '').toUpperCase() !== 'SUCCESS') {
          console.warn('Local logout completed, but the server did not confirm logout.');
        }
      }
    } catch {
      // Do not retain the local session if the API is unavailable or the token expired.
      console.warn('Local logout completed, but the logout API request failed.');
    } finally {
      if(sessionId()!==owner)return;
      clearSession();
      // Remove a cached default header if the shared client has one.
      if (api.defaults?.headers?.common) {
        delete api.defaults.headers.common.Authorization;
        delete api.defaults.headers.common.authorization;
      }
      navigate('/shree-vani/admin/login', { replace: true });
    }
  };
  useEffect(() => { if (!sessionStorage.getItem('svAdminToken')) navigate('/shree-vani/admin/login', { replace: true }); }, [navigate]);
  return (
    <div className="svd-app svd-premium">
      <AdminSidebar sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} loggingOut={loggingOut} />
      <div className="svd-main-shell">
        <header className="svd-topbar">
          <button className="svd-icon-button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle menu"><Menu size={25} /></button>
          <strong>Shree Vani Admin Portal</strong><span className="svd-account">{userName}</span>
        </header>
        <main className="svd-content">
          {pathname === "/shree-vani/admin/settings/notifications" ? <NotificationManagement /> : pathname === "/shree-vani/admin/settings/audit" ? <Phase6Audit /> : pathname === "/shree-vani/admin/settings/security-center" ? <SecurityCenter api={api} /> : pathname === "/shree-vani/admin/settings/security" ? <SecuritySettings /> : pathname === "/shree-vani/admin/settings/login-history" ? <LoginHistory /> : isSessionPage ? <SessionManagement /> : <>
          <div className="svd-welcome"><div><span className="svd-welcome-kicker">SHREE VANI • CONTROL CENTER</span><h1>Welcome back, {userName}</h1><p>Authentication, security and content overview</p></div><button className="svd-primary-button" onClick={()=>setRevision(n=>n+1)}>Refresh overview</button></div>
          <section className="svd-stats">{[
            ['Your active sessions',overview.sessions?.value,overview.sessions],
            ['Audit events (7 days)',overview.audit?.value?.events.reduce((n,r)=>n+Number(r.total),0),overview.audit],
            ['Failed audit events (7 days)',overview.audit?.value?.events.filter(r=>r.action_status==='FAILED').reduce((n,r)=>n+Number(r.total),0),overview.audit],
            ['Recent account events',overview.history?.value?.length,overview.history]
          ].map(([label,value,state])=><div className="svd-stat-card" key={label}><div className="svd-stat-copy"><span>{label}</span><strong>{value??'—'}</strong><small>{state?.error??(state?'Recorded data':'Loading…')}</small></div></div>)}</section>
          <section className="svd-overview-grid"><article className="svd-panel"><h3>Recent account activity</h3>{overview.history?.error?<p role="alert">{overview.history.error}</p>:!overview.history?<p>Loading…</p>:!overview.history.value.length?<p>No recorded activity.</p>:<div className="svd-file-table-wrap"><table className="svd-file-table"><thead><tr><th>Event</th><th>Result</th><th>Time (IST)</th></tr></thead><tbody>{overview.history.value.slice(0,5).map((r,i)=><tr key={i}><td>{r.action}</td><td>{r.status}</td><td>{r.time?new Date(r.time).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'—'}</td></tr>)}</tbody></table></div>}<button onClick={()=>navigate('/shree-vani/admin/settings/login-history')}>Login history →</button></article>
          <article className="svd-panel"><h3>Quick access</h3><div className="svd-quick-links">{[['Banner management','/banner'],['Security settings','/settings/security'],['Session management','/settings/session-management']].map(([label,path])=><button key={path} onClick={()=>navigate('/shree-vani/admin'+path)}>{label} →</button>)}</div><h3>Files and folders</h3><p>Management is not available yet. No sample counts or local-only records are displayed.</p></article></section>
          <div className="svd-overview-footer">Shree Vani Admin Portal · Times displayed in IST</div>
          </>}
        </main>
      </div>

    </div>
  );
}
