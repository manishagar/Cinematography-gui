import {useEffect,useRef,useState} from "react";
let loader;
function load(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!loader)loader=new Promise((resolve,reject)=>{
  const s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;
  s.onload=()=>resolve(window.turnstile);s.onerror=()=>{loader=null;s.remove();reject(new Error("CAPTCHA unavailable"));};document.head.appendChild(s);
 });return loader;
}
export default function TurnstileCaptcha({onToken,resetKey}){
 const host=useRef(null);const [error,setError]=useState("");
 useEffect(()=>{let active=true,id;onToken("");setError("");
 const key=import.meta.env.VITE_TURNSTILE_SITE_KEY;
 if(!key){setError("CAPTCHA site key is not configured.");return;}
 load().then(t=>{if(!active)return;id=t.render(host.current,{sitekey:key,action:"login",callback:onToken,"expired-callback":()=>onToken(""),"error-callback":()=>{onToken("");setError("CAPTCHA verification unavailable. Retry.");}});}).catch(()=>{if(active)setError("Unable to load CAPTCHA.");});
 return()=>{active=false;if(id!==undefined)window.turnstile?.remove(id);};
 },[onToken,resetKey]);
 return <div><div ref={host}/>{error&&<p role="alert">{error}</p>}</div>;
}
