import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { CLEAN_BASE_URL } from "../utils/axiosConfig";
import "../css/ForgotPassword.css";

const recovery = axios.create({ baseURL: CLEAN_BASE_URL, timeout: 20000, withCredentials: false });
const BASE = "/admin/users/admin/password/forgot";
const OTP_MS = 300000, RESEND_MS = 60000, RESET_MS = 300000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const remaining = (end, now) => Math.max(0, Math.ceil((end - now) / 1000));
const format = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const messageOf = data => Array.isArray(data?.messages) ? data.messages.filter(m => typeof m === "string").join(" ") : "";

export default function ForgotPassword({ onBack }) {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [otpLength,setOtpLength]=useState(6);
  const [otp, setOtp] = useState("");
  const [id, setId] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [notice, setNotice] = useState("");
  const [expiry, setExpiry] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const lock = useRef(false), active = useRef(false), controller = useRef(null);
  useEffect(() => {
    active.current = true;
    const timer = setInterval(() => setClock(Date.now()), 250);
    return () => { active.current = false; clearInterval(timer); controller.current?.abort(); };
  }, []);
  const seconds = remaining(expiry, clock), resendSeconds = remaining(resendAt, clock);
  function fail(text, name = "") { setError(text); setField(name); }
  function restart() {
    if (lock.current) return;
    setStep(0); setId(""); setToken(""); setOtp(""); setPassword(""); setConfirm("");
    setShow(false); setError(""); setField(""); setNotice(""); setExpiry(0);
    // Keep the local resend cooldown when restarting the same flow.
  }
  async function request(action, body) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setField(""); setNotice("");
    const abort = new AbortController(); controller.current = abort;
    const started = Date.now();
    try {
      const { data } = await recovery.post(`${BASE}/${action}`, body, { signal: abort.signal });
      if (!active.current || abort.signal.aborted) return;
      if (String(data?.status).toUpperCase() !== "SUCCESS") throw new Error("Unexpected recovery response");
      const now = Date.now(); setClock(now);
      if (action === "send" || action === "resend") {
        if (!UUID.test(data.challengeId || "")) throw new Error("Invalid challenge response");
        if(![6,7,8].includes(data.otpLength)) throw new Error("Invalid OTP policy");
        setOtpLength(data.otpLength); setId(data.challengeId); setOtp(""); setToken(""); setExpiry(started + data.expiresInSeconds * 1000);
        setResendAt(now + data.resendAfterSeconds * 1000); setStep(1);
        setNotice("If eligible, a verification code will be sent to your registered email. Use the latest code.");
      } else if (action === "verify") {
        if (data.challengeId !== id || !/^[A-Za-z0-9_-]{43}$/.test(data.resetToken || "")) throw new Error("Invalid reset response");
        setToken(data.resetToken); setOtp(""); setExpiry(started + data.expiresInSeconds * 1000); setStep(2);
      } else {
        setId(""); setToken(""); setPassword(""); setConfirm(""); setShow(false); setExpiry(0); setStep(3);
      }
    } catch (e) {
      if (!active.current || abort.signal.aborted) return;
      const status = e.response?.status, msg = messageOf(e.response?.data);
      if (status === 400 && action === "verify") { setOtp(""); fail("Invalid or expired code, or attempt limit reached. Use the latest code or request a new one.", "otp"); }
      else if (status === 400 && action === "reset" && msg.startsWith("password:")) fail(msg.replace(/^password:\s*/, ""), "password");
      else if (status === 400 && action === "reset") { setToken(""); setPassword(""); setConfirm(""); setExpiry(0); fail("Recovery credentials are invalid or expired. Start again to request a new code."); }
      else if (status === 400) fail("Enter a valid registered email address.", "email");
      else if (status === 403) fail("Recovery request was denied. Check your application origin or contact support.");
      else if (status === 429) fail("Too many requests. Please try again later.");
      else if (status >= 500) fail("Password recovery is temporarily unavailable. Please try again later.");
      else if (e.code === "ECONNABORTED" || e.code === "ETIMEDOUT") fail(action === "reset" ? "Request timed out. The password may have changed. Try signing in with the new password before starting recovery again." : "Request timed out. Please try again later.");
      else if (e.request && !e.response) fail(action === "reset" ? "Connection lost. The password may have changed. Try signing in before restarting recovery." : "Unable to connect. Check your network and try again.");
      else fail("Unable to complete recovery. Please try again or contact support.");
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  function submit(e) {
    e.preventDefault(); if (lock.current) return;
    if (step === 0) {
      const value = email.trim();
      if (!value) return fail("Registered email is required.", "email");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.length > 254) return fail("Please enter a valid email address.", "email");
      if (Date.now() < resendAt) return fail("Please wait until the resend cooldown ends.");
      setEmail(value); request("send", { email: value });
    } else if (step === 1) {
      if (Date.now() >= expiry) return fail("Code expired. Request a new OTP.", "otp");
      if (!/^\d+$/.test(otp) || otp.length !== otpLength) return fail(`Enter a ${otpLength}-digit OTP.`, "otp");
      request("verify", { challengeId: id, otp });
    } else if (step === 2) {
      if (!token || Date.now() >= expiry) return fail("Recovery authorization expired. Start again.");
      if (password.length < 15 || password.length > 128) return fail("Use 15 to 128 characters.", "password");
      if (password !== confirm) return fail("Passwords do not match.", "confirm");
      request("reset", { challengeId: id, resetToken: token, password, confirmPassword: confirm });
    }
  }
  const fieldError = name => field === name && error ? <span className="sv-recovery-field-error" role="alert">{error}</span> : null;
  return <section className="sv-recovery" aria-busy={busy}>
    <div className="sv-login-welcome">SECURE ACCOUNT RECOVERY</div>
    <h1>{["Forgot Password?", "Verify your email", "Create new password", "Password updated"][step]}</h1>
    <p className="sv-recovery-intro">{["Enter your registered email to receive a verification code.", "Enter the verification code sent to your registered email.", "Choose a strong new password for your account.", "Your account is ready to use again."][step]}</p>
    <ol className="sv-recovery-steps" aria-label="Recovery progress">{["Email", "Verify OTP", "Password", "Done"].map((name, i) => <li key={name} className={i <= step ? "is-active" : ""} aria-current={i === step ? "step" : undefined}><span>{i < step ? "✓" : i + 1}</span>{name}</li>)}</ol>
    {notice && <p className="sv-recovery-notice" role="status">{notice}</p>}
    {error && !field && <p className="sv-recovery-error" role="alert">{error}</p>}
    {step < 3 ? <form onSubmit={submit} noValidate>
      {step === 0 && <label>Registered email<input type="email" required maxLength={254} autoComplete="email" placeholder="Enter registered email" disabled={busy} value={email} aria-invalid={field === "email"} onChange={e => { setEmail(e.target.value); setError(""); setField(""); }} />{fieldError("email")}</label>}
      {step === 1 && <><p className="sv-recovery-address">{email}</p><label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" maxLength={otpLength} placeholder={`Enter ${otpLength}-digit OTP`} disabled={busy || seconds === 0} value={otp} aria-invalid={field === "otp"} onChange={e => { setOtp(e.target.value.replace(/\D/g, "").slice(0, otpLength)); setError(""); setField(""); }} />{fieldError("otp")}</label><p className="sv-recovery-timer">{seconds ? `Code expires in ${format(seconds)}` : "Code expired. Request a new OTP."}</p><button type="button" disabled={busy || resendSeconds > 0} onClick={() => { if (Date.now() >= resendAt) request("resend", { email }); }}>{resendSeconds ? `Resend in ${resendSeconds}s` : "Resend OTP"}</button></>}
      {step === 2 && <><p className="sv-recovery-timer">{seconds ? `Reset authorization expires in ${format(seconds)}` : "Reset authorization expired. Start again."}</p><label>New password<input required type={show ? "text" : "password"} autoComplete="new-password" minLength={15} maxLength={128} disabled={busy || !seconds} value={password} aria-invalid={field === "password"} onChange={e => { setPassword(e.target.value); setError(""); setField(""); }} />{fieldError("password")}</label><label>Confirm password<input required type={show ? "text" : "password"} autoComplete="new-password" minLength={15} maxLength={128} disabled={busy || !seconds} value={confirm} aria-invalid={field === "confirm"} onChange={e => { setConfirm(e.target.value); setError(""); setField(""); }} />{fieldError("confirm")}</label><label><input type="checkbox" checked={show} disabled={busy} onChange={e => setShow(e.target.checked)} /> Show passwords</label><p>15–128 characters. Do not reuse your current or previous five passwords.</p></>}
      <button className="sv-recovery-primary" type="submit" disabled={busy || (step === 0 && resendSeconds > 0) || (step > 0 && !seconds)}>{busy ? "Please wait…" : step === 0 && resendSeconds ? `Send OTP in ${resendSeconds}s` : ["Send OTP", "Verify OTP", "Reset Password"][step]}</button>
    </form> : <p className="sv-recovery-notice" role="status">Your password has been updated. Existing sessions have been revoked. Sign in again with your new password.</p>}
    {step > 0 && step < 3 && <button type="button" disabled={busy} onClick={restart}>Start again</button>}
    <button type="button" disabled={busy} className="sv-recovery-back" onClick={onBack}>← Back to Login</button>
  </section>;
}
