import {useEffect,useState,useRef,useCallback} from 'react';
import api from '../utils/axiosConfig';
import {exitSession,sessionId,token,username} from '../utils/authStorage';
import {readDeadline,remaining,canTouch} from '../utils/sessionClock';
import {subscribeSession,matchesSessionEvent,publishSession} from '../utils/sessionSync';
import {NETWORK_EVENT,failureKind,failureMessage} from '../utils/networkFailure';
import {pollDelay} from '../utils/remoteLogoutNotice';
import '../css/SessionTimeoutModal.css';
const base='/admin/users/admin/session';
export default function SessionManager({children}) {
 const [state,setState]=useState('checking'),[clock,setClock]=useState(null),[now,setNow]=useState(Date.now()),[busy,setBusy]=useState(false);
 const current=useRef(null), flight=useRef(null), generation=useRef(0), terminal=useRef(false), last=useRef(0), mode=useRef('checking'), owner=useRef(sessionId()), verified=useRef(false);
 const queued=useRef(false);
 const [failure,setFailure]=useState(null);
 const outage=useRef(0);
 const dialog=useRef(null), content=useRef(null);
 const change=useCallback(s=>{mode.current=s;setState(s);},[]);
 const finish=useCallback((notify=true,reason=null)=>{terminal.current=true;flight.current?.abort();change('ended');if(sessionId()===owner.current)exitSession(notify,reason);},[change]);
 const check=useCallback(async(touch=false)=>{
  if(terminal.current||flight.current)return;
  if(sessionId()!==owner.current){finish();return;}
  if(!navigator.onLine){change('offline');return;}
  const g=generation.current, startedOutage=outage.current, controller=new AbortController();flight.current=controller;setBusy(true);
  const started=performance.now();
  try {
   const config={timeout:10000,signal:controller.signal,_sessionBound:owner.current};
   const r=touch?await api.post(base+'/continue',{},config):await api.get(base+'/status',config);
   if(g!==generation.current||terminal.current)return;
   if(sessionId()!==owner.current){finish();return;}
   const t=Date.now(), next=readDeadline(r.data,owner.current,t,performance.now()-started);
   current.current=next;setClock(next);setNow(t);
   if(next.deadline<=t){current.current=next;change('checking');return;}
   if(startedOutage!==outage.current){queued.current=true;return;}
   verified.current=true;setFailure(null);change(navigator.onLine?'active':'offline');
   if(touch)publishSession('verify',owner.current);
  } catch(e){if(g!==generation.current||terminal.current)return;
   if(!token()){finish(true,'rejected');return;}
   setFailure(failureKind(e,navigator.onLine));change(navigator.onLine?'unavailable':'offline');
  } finally {if(flight.current===controller){flight.current=null;setBusy(false);if(queued.current&&!terminal.current&&g===generation.current){queued.current=false;queueMicrotask(()=>check());}}}
 },[change,finish]);
 useEffect(()=>{
  generation.current++;check();
  let poll;
  const schedule=()=>{clearTimeout(poll);poll=setTimeout(()=>{check();schedule();},pollDelay(document.visibilityState==='visible'));};
  schedule();
  const tick=setInterval(()=>{const t=Date.now();setNow(t);if(current.current&&t>=current.current.deadline&&!terminal.current&&!flight.current){if(mode.current==='active'){change('checking');check();}}},1000);
  const resume=()=>{schedule();if(document.visibilityState==='visible'&&!terminal.current){change('checking');if(flight.current)queued.current=true;else check();}};
  const offline=()=>{if(!terminal.current){outage.current++;setFailure('offline');change('offline');}};
  const networkFailure=e=>{if(terminal.current||e.detail?.sid!==owner.current)return;outage.current++;setFailure(e.detail.kind);change(navigator.onLine?'unavailable':'offline');};
  window.addEventListener(NETWORK_EVENT,networkFailure);
  const activity=e=>{const t=Date.now();if(e.isTrusted&&mode.current==='active'&&!flight.current&&canTouch(current.current,t,last.current)){last.current=t;check(true);}};
  const unsubscribe=subscribeSession(e=>{if(terminal.current||!matchesSessionEvent(e,owner.current,username()))return;if(e.type==='ended'){finish(false,'ended');return;}if(flight.current){queued.current=true;return;}check();});
  window.addEventListener('online',resume);window.addEventListener('offline',offline);window.addEventListener('pageshow',resume);document.addEventListener('visibilitychange',resume);window.addEventListener('pointerdown',activity);window.addEventListener('keydown',activity);
  return()=>{generation.current++;flight.current?.abort();flight.current=null;clearTimeout(poll);clearInterval(tick);window.removeEventListener('online',resume);window.removeEventListener('offline',offline);window.removeEventListener('pageshow',resume);document.removeEventListener('visibilitychange',resume);window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);unsubscribe();window.removeEventListener(NETWORK_EVENT,networkFailure);queued.current=false;};
 },[check,change,finish]);
 const seconds=clock?remaining(clock.deadline,now):0;
 const warning=state==='active'&&clock&&clock.deadline-now<=clock.warning;
 const blocked=state!=='active'||warning||seconds===0;
 useEffect(()=>{if(content.current)content.current.inert=blocked;if(blocked)dialog.current?.focus();},[blocked]);
 const logout=async()=>{if(terminal.current)return;terminal.current=true;flight.current?.abort();change('ended');try{if(sessionId()===owner.current)await api.post('/admin/users/admin/logout',{}, {timeout:10000,_sessionBound:owner.current});}catch{/* Local exit even if server cannot be reached. */}finally{if(sessionId()===owner.current)exitSession();}};
 const titles={checking:'Checking session',offline:'Connection lost',unavailable:'Service temporarily unavailable',ended:'Session ended'};
 return <>
 {verified.current&&<div ref={content} aria-hidden={blocked?true:undefined}>{children}</div>}
 {blocked&&<div className="sv-session-overlay"><section ref={dialog} tabIndex={-1} className="sv-session-dialog" role="dialog" aria-modal="true" aria-labelledby="sv-timeout-title" onKeyDown={e=>{if(e.key==='Tab'){const nodes=[...e.currentTarget.querySelectorAll('button:not(:disabled)')];if(!nodes.length){e.preventDefault();return;}if(e.shiftKey&&(document.activeElement===nodes[0]||document.activeElement===e.currentTarget)){e.preventDefault();nodes.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus();}}}}>
 <div className="sv-session-symbol" aria-hidden="true">!</div><h2 id="sv-timeout-title">{warning?'Session expiring soon':titles[state]||'Checking session'}</h2>
 {warning?<><p>Your session will expire soon. Continue to stay signed in.</p><div className="sv-session-countdown" aria-label="Time remaining">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</div><progress max={clock.warning/1000} value={Math.min(seconds,clock.warning/1000)}/><p>Continuing cannot extend the maximum session duration.</p></>:<p>{state==='offline'?'Reconnect to verify your session.':state==='ended'?'Signing out.':state==='unavailable'?failureMessage(failure):'Verifying your session before continuing.'}</p>}
 <div className="sv-session-actions">{state!=='ended'&&<><button className="sv-session-continue" disabled={busy||state==='offline'} onClick={()=>check(!!warning&&seconds>0)}>{busy?'Please wait…':warning&&seconds>0?'Continue Session':'Retry'}</button><button className="sv-session-signout" onClick={logout}>Sign Out</button></>}</div>
 </section></div>}
 </>;
}
