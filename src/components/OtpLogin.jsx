import MfaCode from "./MfaCode";
import TurnstileCaptcha from "../components/TurnstileCaptcha";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { sendOtp, verifyOtp, resendOtp } from "../components/otpApi";
import { saveSession, sessionId } from "../utils/authStorage";
import "../css/OtpLogin.css";

export default function OtpLogin({ onBusyChange }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [otp, setOtp] = useState("");
  const [mfa, setMfa] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [replaceOldest, setReplaceOldest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [otpError, setOtpError] = useState("");
  const otpInput = useRef(null);
  useEffect(() => { if (otpError && !busy) otpInput.current?.focus(); }, [otpError, busy]);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [challenge]);
  const remaining = challenge ? Math.max(0, Math.ceil((challenge.expires - now) / 1000)) : 0;
  const cooldown = challenge ? Math.max(0, Math.ceil((challenge.resend - now) / 1000)) : 0;
  const run = async (action, operation = "") => {
    if (lock.current) return;
    lock.current = true; setBusy(true); onBusyChange?.(true); setError(""); setOtpError(""); setMessage("");
    try { await action(); }
    catch (err) {
      const body = err.response?.data;
      const messages = Array.isArray(body?.messages) ? body.messages.filter(m => typeof m === "string" && !/^API executed/i.test(m)) : [];
      const status = err.response?.status;
      if (operation === "verify" && status === 409) {
        setMfa(false); setChallenge(null); setOtp(""); setCaptchaRequired(false);
        setError("Maximum active sessions reached. Sign out from another device, then request a new OTP after the resend cooldown.");
        return;
      }
      if (operation === "verify" && status === 428) { setCaptchaRequired(true); setError("Complete CAPTCHA and try again."); return; }
      if (operation === "verify" && status === 401) {
        setOtp("");
        setOtpError(mfa ? "Invalid or expired authenticator challenge. Restart login if expired." : "Invalid or expired OTP, or attempt limit reached. Retry only if your OTP is still valid; otherwise request a new OTP.");
        return;
      }
      if (operation === "resend" && (status === 400 || status === 401 || status === 429)) {
        setError(status === 429 ? "Too many requests. Please try again later." : "Unable to resend OTP. Please try again later or use Change Email to start again.");
        return;
      }
      let fallback = "Unable to complete OTP request. Please try again.";
      if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") fallback = "OTP request timed out.";
      else if (err.request && !err.response) fallback = "Unable to connect to the server. Check your connection and try again.";
      else if (status === 429) fallback = "Too many requests. Please try again later.";
      else if (status === 401) fallback = "OTP request unauthorized (HTTP 401).";
      else if (status === 403) fallback = "OTP request forbidden (HTTP 403).";
      else if (status === 404 || status === 405) fallback = `OTP endpoint or proxy route unavailable (HTTP ${status}).`;
      else if (status >= 500) fallback = "Authentication service temporarily unavailable. Please try again later.";
      else if (status) fallback = `OTP request failed (HTTP ${status}).`;
      else if (err.message === "Invalid OTP response" || err.message === "Invalid login response") fallback = "Unexpected OTP API response. Check the proxy and response JSON.";
      setError(status >= 500 || !status ? fallback : messages.join(" ") || fallback);
    } finally { if (operation === "verify") { setCaptchaToken(""); setCaptchaReset(n => n + 1); } lock.current = false; setBusy(false); onBusyChange?.(false); }
  };
  const acceptChallenge = (response, operation = "send") => {
    const result = response.data;
    const data = result?.data;
    if (String(result?.status).toLowerCase() !== "success" || !data?.challengeId) throw new Error("Invalid OTP response");
    const expires = Number(data.expiresInSeconds);
    const resend = Number(data.resendAfterSeconds);
    if (typeof data.challengeId !== "string" || !data.challengeId.trim() ||
      data.expiresInSeconds == null || data.resendAfterSeconds == null ||
      !Number.isSafeInteger(expires) || expires <= 0 ||
      !Number.isSafeInteger(resend) || resend < 0) throw new Error("Invalid OTP response");
    const time = Date.now();
    setNow(time);
    const length = Number(data.otpLength ?? 6);
    if (![6,7,8].includes(length)) throw new Error("Invalid OTP length");
    setChallenge({ length, id: data.challengeId, expires: time + expires * 1000, resend: time + resend * 1000 });
    setCaptchaToken(""); setCaptchaReset(n => n + 1);
    setOtp(""); setMessage(operation === "resend" ? "New OTP requested. Please check your email." : "If your account is eligible, an OTP will be sent to your email.");
  };
  const submit = (event) => {
    event.preventDefault();
    if (!challenge) {
      const identifier = email.trim();
      setError(""); setMessage(""); setEmailError("");
      if (!identifier) { setEmailError("Registered email is required."); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier) || identifier.length > 254) {
        setEmailError("Please enter a valid email address."); return;
      }
      return run(async () => acceptChallenge(await sendOtp(identifier)));
    }
    if (Date.now() >= challenge.expires || (mfa ? !/^(?:\d{6}|[0-9a-fA-F]{32})$/.test(otp) : (!/^\d+$/.test(otp) || otp.length !== challenge.length))) return;
    if (captchaRequired && !captchaToken) { setError("Complete CAPTCHA first."); return; }
    return run(async () => {
      const { data: result } = await verifyOtp(challenge.id, otp, captchaToken, replaceOldest);
      const data = result?.data;
      if (data?.mfaChallengeId && !mfa && /^[A-Za-z0-9_-]{43}$/.test(data.mfaChallengeId) && Number.isSafeInteger(data.mfaExpiresInSeconds) && data.mfaExpiresInSeconds > 0 && !data.token) {
        const time = Date.now(); setNow(time); setMfa(true); setOtp(""); setCaptchaRequired(false);
        setChallenge({id:data.mfaChallengeId,length:6,expires:time+data.mfaExpiresInSeconds*1000,resend:0});
        setMessage("Email OTP verified. Enter your authenticator code."); return;
      }
      if (String(result?.status).toLowerCase() !== "success" || typeof data?.token !== "string" || !data.token.trim() || typeof data.username !== "string" || !data.username.trim() || (import.meta.env.VITE_SESSION_ENABLED === "true" && !sessionId(data.token))) throw new Error("Invalid login response");
      saveSession(data.token, data.username, import.meta.env.VITE_SESSION_ENABLED === "true");
      navigate("/shree-vani/admin/dashboard", { replace: true });
    }, "verify");
  };
  return <form className="sv-otp-form" onSubmit={submit} noValidate>
    {!mfa && <>
    <label htmlFor="sv-otp-email">Registered Email</label>
    <input id="sv-otp-email" aria-invalid={!!emailError} aria-describedby={emailError ? "sv-otp-email-error" : undefined} type="email" autoComplete="email" required maxLength={254} value={email} disabled={busy || !!challenge} onChange={e => { setEmail(e.target.value); setEmailError(""); }} placeholder="Enter registered email" />
    {emailError && <p id="sv-otp-email-error" className="sv-login-field-error" role="alert">{emailError}</p>}
    {challenge && <>
      <label htmlFor="sv-otp-code">{mfa ? "Enter authenticator code" : "Enter email OTP"}</label>
      <input id="sv-otp-code" ref={otpInput} aria-invalid={!!otpError} aria-describedby={otpError ? "sv-otp-error" : undefined} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={challenge.length} pattern={`[0-9]{${challenge.length}}`} required disabled={busy || !remaining} value={otp} onChange={e => { setOtp(e.target.value.replace(/\D/g, "").slice(0, challenge.length)); setOtpError(""); }} placeholder="Enter OTP" />
      {otpError && <p id="sv-otp-error" role="alert" className="sv-otp-field-error">{otpError}</p>}
      <p className="sv-otp-info">{remaining ? `OTP expires in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "OTP expired. Request a new OTP."}</p>
    </>}
    </>}
    {mfa && <MfaCode method="otp" code={otp} onChange={setOtp} busy={busy} remaining={remaining}/>}
    {mfa && otpError && <p role="alert" className="sv-otp-field-error">{otpError}</p>}
    {challenge && captchaRequired && <TurnstileCaptcha onToken={setCaptchaToken} resetKey={captchaReset} />}
    {message && <p role="status" className="sv-otp-info">{message}</p>}
    {error && <p role="alert" className="sv-admin-login-error">{error}</p>}
    {challenge && (
      <label className="sv-replace-choice">
        <input
          type="checkbox"
          checked={replaceOldest}
          disabled={busy}
          onChange={(e) =>
            setReplaceOldest(e.target.checked)
          }
        />

        <span className="sv-replace-choice-text">
          If the session limit is reached,
          sign out my oldest session.
        </span>
      </label>
    )}
    <button type="submit" className="sv-admin-login-submit" disabled={busy || (challenge ? !remaining || (mfa ? !/^(?:[0-9]{6}|[0-9a-fA-F]{32})$/.test(otp) : otp.length !== challenge.length) || (captchaRequired && !captchaToken) : false)}>{busy ? "Please wait..." : challenge ? (mfa ? "Verify & Login" : "Verify OTP & Login") : "Send OTP"}</button>
    {challenge && <div className="sv-otp-actions">
      {!mfa && <button type="button" disabled={busy || cooldown > 0} onClick={() => { if (Date.now() >= challenge.resend) run(async () => acceptChallenge(await resendOtp(challenge.id), "resend"), "resend"); }}>{cooldown ? `Resend OTP (${cooldown}s)` : "Resend OTP"}</button>}
      <button type="button" disabled={busy} onClick={() => { setMfa(false); setChallenge(null); setOtp(""); setOtpError(""); setError(""); setMessage(""); setCaptchaRequired(false); setCaptchaToken(""); setCaptchaReset(n => n + 1); }}>{mfa ? "Back to login" : "Change Email"}</button>
    </div>}
  </form>;
}
