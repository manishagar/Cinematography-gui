import {useEffect,useState,useRef,useCallback} from 'react';
import api from '../utils/axiosConfig';
import {exitSession,sessionId} from '../utils/authStorage';
import '../css/SessionTimeoutModal.css';
const base='/admin/users/admin/session';
export default function SessionManager({children}){
 const [state,setState]=useState('checking'),[deadline,setDeadline]=useState(0),[now,setNow]=useState(Date.now());
 const busy=useRef(false),last=useRef(0),end=useRef(0),alive=useRef(false),terminal=useRef(false);
 const check=useCallback(async(touch=false)=>{
  if(busy.current||terminal.current)return;
  if(!navigator.onLine){setState('offline');return;}
  busy.current=true;
  try{const r=touch?await api.post(base+'/continue'):await api.get(base+'/status');
   if(!alive.current)return;
   const d=Number(r.data.idleExpiresAt);if(!Number.isFinite(d)||d<=0)throw new Error('Invalid session response');
   end.current=d;setDeadline(d);setNow(Date.now());setState('active');
  }catch(e){if(!alive.current)return; if(e.response?.status===401){terminal.current=true;setState('ended');}else setState(navigator.onLine?'unavailable':'offline');}
  finally{busy.current=false;}
 },[]);
 useEffect(()=>{alive.current=true;check();
  const poll=setInterval(()=>check(),30000);
  const tick=setInterval(()=>{setNow(Date.now());if(end.current&&Date.now()>=end.current)check();},1000);
  const resume=()=>{if(document.visibilityState==='visible'){setState('checking');check();}};
  const offline=()=>setState('offline');
  const activity=e=>{if(e.isTrusted&&end.current-Date.now()>120000&&Date.now()-last.current>60000){last.current=Date.now();check(true);}};
  const sync=e=>{if(e.key==='sv-session-ended'&&e.newValue){try{if(JSON.parse(e.newValue).sid===sessionId()){terminal.current=true;setState('ended');}}catch{}}};
  window.addEventListener('online',resume);window.addEventListener('offline',offline);window.addEventListener('pageshow',resume);document.addEventListener('visibilitychange',resume);window.addEventListener('pointerdown',activity);window.addEventListener('keydown',activity);window.addEventListener('storage',sync);
  return()=>{alive.current=false;clearInterval(poll);clearInterval(tick);window.removeEventListener('online',resume);window.removeEventListener('offline',offline);window.removeEventListener('pageshow',resume);document.removeEventListener('visibilitychange',resume);window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);window.removeEventListener('storage',sync);};
 },[check]);
 const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
 const warning=state==='active'&&seconds<=120;
 const titles={checking:'Checking session',offline:'Connection Lost',unavailable:'Service Temporarily Unavailable',ended:'Session Ended'};
 return <>{state==='active'&&seconds>0&&children}{(state!=='active'||warning)&&<div className="sv-session-overlay"><section className="sv-session-dialog" role="dialog" aria-modal="true"><h2>{warning?'Session Expiring Soon':titles[state]}</h2><p>{warning?`${seconds} seconds remaining`:state==='ended'?'Please sign in again.':state==='offline'?'Reconnect to verify your session.':'Your session must be verified before continuing.'}</p><div className="sv-session-actions">{state==='ended'?<button className="sv-session-continue" onClick={exitSession}>Sign In Again</button>:<button className="sv-session-continue" onClick={()=>check(warning&&seconds>0)}>{warning&&seconds>0?'Continue Session':'Retry'}</button>}</div></section></div>}</>;
}
