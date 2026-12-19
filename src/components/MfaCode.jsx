import {useState} from 'react';
import './css/MfaCode.css';
// Presentation component only; parent must provide verified server challenge handler.
export default function MfaCode({onVerify,onCancel,busy=false,error=''}){
 const [code,setCode]=useState(''),[recovery,setRecovery]=useState(false);
 return <form className="sv-mfa-code" onSubmit={e=>{e.preventDefault();onVerify(code,recovery);}}><h2>Two-Factor Authentication</h2><p>{recovery?'Enter one unused recovery code.':'Enter the code from your authenticator app.'}</p><label htmlFor="sv-mfa-code">{recovery?'Recovery code':'Verification code'}</label><input id="sv-mfa-code" autoComplete="one-time-code" inputMode={recovery?'text':'numeric'} value={code} maxLength={recovery?64:6} onChange={e=>setCode(recovery?e.target.value:e.target.value.replace(/\D/g,''))} required disabled={busy}/>{error&&<p role="alert">{error}</p>}<button disabled={busy||(!recovery&&!/^\d{6}$/.test(code))||!code}>Verify</button><button type="button" disabled={busy} onClick={()=>{setRecovery(!recovery);setCode('')}}>{recovery?'Use authenticator':'Use recovery code'}</button><button type="button" disabled={busy} onClick={onCancel}>Cancel</button></form>;
}
