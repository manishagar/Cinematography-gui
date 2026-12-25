import { useState } from "react";
import "../css/MfaCode.css";
export default function MfaCode({method,code,onChange,busy,remaining}) {
 const [recovery,setRecovery]=useState(false);
 return <section className="sv-mfa-stage" aria-label="Two-factor verification">
 <div className="sv-mfa-symbol" aria-hidden="true">✓</div>
 <h2>Two-Factor Authentication</h2>
 <p className="sv-mfa-confirm">{method === "otp" ? "Email OTP verified" : "Password verified"}</p>
 <p>{recovery ? "Enter an unused recovery code." : "Enter the six-digit code from your authenticator application."}</p>
 <label htmlFor="sv-mfa-verification">{recovery ? "Recovery code" : "Authenticator code"}</label>
 <input id="sv-mfa-verification" inputMode={recovery ? "text" : "numeric"} autoComplete="off" pattern={recovery ? "[0-9a-fA-F]{32}" : "[0-9]{6}"} maxLength={recovery ? 32 : 6} required value={code} disabled={busy || remaining === 0} onChange={e=>onChange(recovery ? e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0,32) : e.target.value.replace(/\D/g, "").slice(0,6))}/>
 <button type="button" disabled={busy} onClick={()=>{setRecovery(v=>!v);onChange("");}}>{recovery ? "Use authenticator code" : "Use a recovery code"}</button>
 {remaining != null && <p role="status">{remaining > 0 ? `Challenge expires in ${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,"0")}` : "Challenge expired. Return to login."}</p>}
 </section>;
}
