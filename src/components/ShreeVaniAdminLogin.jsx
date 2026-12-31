import { Eye, EyeOff } from "lucide-react";
import MfaCode from "./MfaCode";
import TurnstileCaptcha from "../components/TurnstileCaptcha";

import "../css/SessionEnhancements.css";
import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

import ShreeVaniHeader from "../pages/ShreeVaniHeader";

import "../css/ShreeVani.css";
import "../css/ShreeVaniAdmin.css";
import "../css/ShreeVaniAdminLogin.css";
import "../css/PasswordExpiry.css";
import "../css/ForgotPassword.css";

import api from "../utils/axiosConfig";
import { saveSession, sessionId, clearSession } from "../utils/authStorage";
import { readNotice, clearNotice } from "../utils/remoteLogoutNotice";
import OtpLogin from "./OtpLogin";
import ForgotPassword from "./ForgotPassword";

const getLoginErrorMessage = (data, fallback = "") => {
  // Only display structured API messages, not proxy HTML or stack traces.
  const messages = [
    ...(Array.isArray(data?.messages) ? data.messages : [data?.messages]),
    data?.message,
  ].filter(message => typeof message === "string" && message.trim())
    .map(message => message.trim())
    .filter(message => !/^API executed with (?:errors|warnings)!?$/i.test(message));
  return [...new Set(messages)].join(" ") || fallback;
};

const loginError = (err) => {
  const status = err.response?.status;
  const data = err.response?.data;
  if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT")
    return "The login request timed out. Check your connection and try again.";
  if (!err.response && err.request)
    return "Unable to connect to the server. Check your network and try again.";
  switch (status) {
    case 400: return getLoginErrorMessage(data, "Invalid login request.");
    case 401: return "Invalid email or password.";
    case 403: return getLoginErrorMessage(data, "Access denied. Contact your administrator if the problem continues.");
    case 409: return "Maximum active sessions reached. Sign out from another device or wait for an existing session to expire.";
    case 429: return "Too many login attempts. Please try again later.";
    case 404: case 405: return "Login service endpoint unavailable. Contact your administrator.";
    case 502: case 503: case 504: return "Authentication service temporarily unavailable. Please try again later.";
    default: return status >= 500 ? "Unable to sign in due to a server error. Please try again later." : "Unable to sign in. Please try again.";
  }
};

const ShreeVaniAdminLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage || "");

  const [sessionNotice, setSessionNotice] = useState(() => readNotice());
  useEffect(() => { clearNotice(); }, []);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [replaceOldest, setReplaceOldest] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [passwordExpired, setPasswordExpired] = useState(false);
  const [expiredUsername, setExpiredUsername] = useState("");
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [loginMethod, setLoginMethod] = useState("password");
  const [capabilities, setCapabilities] = useState(null);
  const [capabilityError, setCapabilityError] = useState(false);
  const [capabilityRetry, setCapabilityRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setCapabilities(null);
    setCapabilityError(false);
    let timer;
    const load = () => api.get("/admin/users/admin/authentication/capabilities", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (![data?.passwordLoginEnabled, data?.emailOtpLoginEnabled, data?.passwordRecoveryEnabled].every(v => typeof v === "boolean")) throw new Error("Invalid capabilities");
        setCapabilities(data);
        setCapabilityError(false);
        setLoginMethod(previous => previous === "password" && data.passwordLoginEnabled || previous === "otp" && data.emailOtpLoginEnabled || previous === "forgot" && data.passwordRecoveryEnabled ? previous : data.passwordLoginEnabled ? "password" : data.emailOtpLoginEnabled ? "otp" : "password");
      })
      .catch(() => { if (!controller.signal.aborted) { setCapabilityError(true); setCapabilities(null); } })
      .finally(() => { if (!controller.signal.aborted) timer = setTimeout(load, 15000); });
    load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [capabilityRetry]);

  const loginLock = useRef(false);
  const [challenge,setChallenge]=useState(null);
  const [mfaCode,setMfaCode]=useState("");

  const switchMethod = (method) => {
    if (loading || loginLock.current || !capabilities) return;
    if (method === "password" && !capabilities.passwordLoginEnabled) method = capabilities.emailOtpLoginEnabled ? "otp" : "forgot";
    if ((method === "otp" && !capabilities.emailOtpLoginEnabled) || (method === "forgot" && !capabilities.passwordRecoveryEnabled)) return;
    setFieldErrors({});
    setPassword("");
    setShowPassword(false);
    setError("");
    setSuccessMessage("");
    setPasswordExpired(false);
    setExpiredUsername("");
    setCaptchaToken("");
    setCaptchaReset(n => n + 1);
    setChallenge(null); setMfaCode("");
    setLoginMethod(method);
  };

  const handlePasswordExpiry = (data, status) => {
    if (status !== 403) return false;
    const expired = data?.errorCode === "PASSWORD_EXPIRED" ||
      /password has expired/i.test(getLoginErrorMessage(data));
    if (!expired) return false;
    if (typeof data?.username !== "string" || !data.username.trim()) {
      setError("Password expired, but the server did not return your username. Contact your administrator.");
      return true;
    }
    setExpiredUsername(data.username);
    setPasswordExpired(true);
    setPassword("");
    setShowPassword(false);
    setError("Your password has expired. Please change your password.");
    return true;
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!capabilities?.passwordLoginEnabled || loginLock.current || loading || loginMethod !== "password") return;
    setSuccessMessage("");
    setError("");
    setPasswordExpired(false);
    setExpiredUsername("");
    const email = username.trim();
    const errors = {};
    if (!email) errors.email = "Registered email is required.";
    else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Please enter a valid email address.";
    if (!password) errors.password = "Password is required.";
    else if (password.length > 1024) errors.password = "Password is too long.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    if (captchaRequired && !captchaToken) {
      setError("Complete CAPTCHA first.");
      return;
    }
    loginLock.current = true;
    setLoading(true);
    try {
      const { data: result } = await api.post("/admin/users/admin/login", {
        email, password, captchaToken: captchaToken || null, challengeId: challenge?.challengeId || null, code: challenge ? mfaCode : null,
      }, { timeout: 60000, withCredentials: true, params: replaceOldest ? { replaceOldest: true } : {} });
      if(result?.status === "MFA_REQUIRED" && result.challengeId){setChallenge(result);setMfaCode("");return;}
      if (!result || String(result.status).toUpperCase() !== "SUCCESS" ||
        typeof result.data !== "string" || !result.data.trim() ||
        typeof result.username !== "string" || !result.username.trim() ||
        (import.meta.env.VITE_SESSION_ENABLED === "true" && !sessionId(result.data))) {
        setError("The server returned an incomplete authentication response. Contact your administrator.");
        return;
      }
      try {
        saveSession(result.data, result.username, import.meta.env.VITE_SESSION_ENABLED === "true");
      } catch {
        clearSession();
        setError("Unable to save your session. Enable browser storage and try again.");
        return;
      }
      setPassword(""); setChallenge(null); setMfaCode("");
      navigate("/shree-vani/admin/dashboard", { replace: true });
    } catch (err) {
      if(challenge && err.response?.status!==428){setChallenge(null);setMfaCode("");setPassword("");setError(getLoginErrorMessage(err.response?.data,"MFA verification failed. Start login again."));}
      else if (err.response?.status === 428) {
        setCaptchaRequired(true);
        setError("Complete CAPTCHA and try again.");
      } else if (!handlePasswordExpiry(err.response?.data, err.response?.status)) {
        setError(loginError(err));
      }
    } finally {
      setCaptchaToken("");
      setCaptchaReset(n => n + 1);
      loginLock.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="sv-page">
      <ShreeVaniHeader />

      <main className="sv-admin-login-page sv-login-redesign">
        <div className="sv-login-layout">
          <aside className="sv-login-story" aria-label="Welcome to Shree Vani Jagat">
            <div className="sv-login-story-top"><span className="sv-login-emblem">✺</span><span>SHREE VANI JAGAT</span></div>
            <div className="sv-login-story-body">
              <span className="sv-login-kicker">YOUR COMMUNITY · YOUR SPACE</span>
              <h2>Preserving traditions.<br /><em>Connecting hearts.</em></h2>
              <p>Welcome to your administration workspace. Manage your content, community and celebrations with confidence.</p>
              <div className="sv-login-story-pills"><span>✦ Secure access</span><span>✦ Seamless management</span></div>
            </div>
            <div className="sv-login-story-footer">TRADITION <span>✧</span> FAMILY <span>✧</span> COMMUNITY</div>
          </aside>
          <div className="sv-admin-login-card">

            {/* Logo */}
            <div className="sv-admin-login-brand">
              <img
                src="/images/Logo.png"
                alt="Shree Vani Jagat"
              />

              <span>SHREE VANI JAGAT</span>
            </div>

            {/* Title */}
            {loginMethod !== "forgot" && !capabilities?.maintenanceActive && <>
              <div className="sv-login-welcome">WELCOME BACK</div>
              <h1>Admin Login<span className="sv-login-dot">.</span></h1>

              <p className="sv-admin-login-subtitle">
                Sign in to your Shree Vani Jagat dashboard.
              </p>

              <div className="sv-otp-tabs" role="group" aria-label="Login method">
                {capabilities?.passwordLoginEnabled && <button type="button" aria-pressed={loginMethod === "password"}
                  disabled={loading} onClick={() => switchMethod("password")}>Login with Password</button>}
                {capabilities?.emailOtpLoginEnabled && <button type="button" aria-pressed={loginMethod === "otp"}
                  disabled={loading} onClick={() => switchMethod("otp")}>Login with OTP</button>}
              </div>
            </>}
            {!capabilities && !capabilityError && <p role="status">Loading available login methods…</p>}
            {capabilityError && <div role="alert" className="sv-admin-login-error">Unable to load login methods. <button type="button" onClick={() => setCapabilityRetry(n => n + 1)}>Retry</button></div>}
            {capabilities?.maintenanceActive && <section className="sv-maintenance-notice" role="status">
              <h1>Scheduled maintenance</h1>
              <p>{capabilities.maintenanceMessage || "System maintenance is in progress. Please try again later."}</p>
              {capabilities.maintenanceEndAt && <p>Expected completion: {new Date(capabilities.maintenanceEndAt).toLocaleString("en-IN", {timeZone:"Asia/Kolkata"})} IST</p>}
              <p>Login availability is checked automatically every 15 seconds.</p>
              {capabilities.passwordRecoveryEnabled && loginMethod !== "forgot" && <button type="button" onClick={() => switchMethod("forgot")}>Forgot Password?</button>}
            </section>}
            {capabilities && !capabilities.maintenanceActive && !capabilities.passwordLoginEnabled && !capabilities.emailOtpLoginEnabled && <p role="status">Sign-in is currently unavailable.</p>}
            {sessionNotice && <div role="alert" className="sv-admin-login-error">
              <strong>Session ended</strong><p>{sessionNotice}</p>
              <button type="button" className="sv-admin-forgot-link" onClick={() => setSessionNotice("")}>Dismiss</button>
            </div>}
            {capabilities?.emailOtpLoginEnabled && loginMethod === "otp" && <OtpLogin onBusyChange={setLoading} />}
            {capabilities?.passwordRecoveryEnabled && loginMethod === "forgot" && <ForgotPassword onBack={() => switchMethod("password")} />}
            {capabilities?.passwordLoginEnabled && loginMethod === "password" && <div>
              {/* Login Form */}
              <form onSubmit={handleLogin} aria-busy={loading} noValidate>


                {challenge && <><MfaCode method="password" code={mfaCode} onChange={setMfaCode} busy={loading}/><button type="button" disabled={loading} onClick={()=>{setChallenge(null);setMfaCode("");setPassword("");setError("");}}>Back to login</button></>}
                {!challenge && <>
                {/* Username */}
                <label htmlFor="sv-admin-username">
                  Registered Email
                </label>

                <input
                  id="sv-admin-username"
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? "sv-login-email-error" : undefined}
                  type="email"
                  maxLength={254}
                  autoComplete="username"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setFieldErrors(prev => ({ ...prev, email: undefined })); setPasswordExpired(false); setExpiredUsername(""); setError(""); }
                  }
                  placeholder="Enter registered email"
                  disabled={loading}
                  required
                />

                {fieldErrors.email && <p id="sv-login-email-error" className="sv-login-field-error" role="alert">{fieldErrors.email}</p>}

                {/* Password */}
                <label htmlFor="sv-admin-password">
                  Password
                </label>

                <div className={`sv-admin-password-field${fieldErrors.password ? " sv-login-invalid" : ""}`}>
                  <input
                    id="sv-admin-password"
                    aria-invalid={!!fieldErrors.password}
                    aria-describedby={fieldErrors.password ? "sv-login-password-error" : undefined}
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="current-password"
                    maxLength={1024}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setFieldErrors(prev => ({ ...prev, password: undefined })); setPasswordExpired(false); setExpiredUsername(""); setError(""); }
                    }
                    placeholder="Enter password"
                    disabled={loading}
                    required
                  />

                  <button
                    type="button"
                    className="sv-password-toggle"
                    title={showPassword ? "Hide password" : "Show password"}
                    disabled={loading}
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={20} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Eye size={20} strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                </div>

                {fieldErrors.password && <p id="sv-login-password-error" className="sv-login-field-error" role="alert">{fieldErrors.password}</p>}

                {capabilities?.passwordRecoveryEnabled && <div className="sv-admin-forgot-row">
                  <button
                    type="button"
                    className="sv-admin-forgot-link"
                    disabled={loading}
                    onClick={() => switchMethod("forgot")}
                  >
                    Forgot Password?
                  </button>
                </div>}

                </>}
                {successMessage && <p role="status" className="sv-admin-login-success">{successMessage}</p>}
                {/* Error */}
                {error && (
                  <p
                    role="alert"
                    className="sv-admin-login-error"
                  >
                    {error}
                  </p>
                )}

                {captchaRequired && <div className="sv-login-captcha">
                  <TurnstileCaptcha onToken={setCaptchaToken} resetKey={captchaReset} />
                  <button type="button" className="sv-admin-forgot-link" disabled={loading}
                    onClick={() => { setCaptchaToken(""); setCaptchaReset(n => n + 1); }}>Reload CAPTCHA</button>
                </div>}
                {/* Submit */}
                <label className="sv-replace-choice">
                  <input
                    type="checkbox"
                    checked={replaceOldest}
                    disabled={loading}
                    onChange={(e) => setReplaceOldest(e.target.checked)}
                  />

                  <span className="sv-replace-choice-text">
                    If the session limit is reached,
                    sign out my oldest session.
                  </span>
                </label>
                <button
                  className="sv-admin-login-submit"
                  type="submit"
                  disabled={loading || (challenge && !/^(?:\d{6}|[0-9a-fA-F]{32})$/.test(mfaCode)) || (captchaRequired && !captchaToken)}
                >
                  {loading
                    ? "Signing in..."
                    : challenge ? "Verify & Sign In" : "Sign In"}
                </button>
                {passwordExpired && (
                  <button
                    type="button"
                    className="sv-admin-change-password-btn"
                    disabled={loading || !expiredUsername}
                    onClick={() =>
                      navigate("/shree-vani/admin/expired-password", {
                        replace: true,
                        state: {
                          username: expiredUsername
                        }
                      })
                    }
                  >
                    Change Password
                  </button>
                )}

              </form>
            </div>}

            {/* Back */}
            <Link
              to="/shree-vani"
              className="sv-admin-back-link"
            >
              ← Back to Home
            </Link>

          </div>
        </div>
      </main>
    </div>
  );
};

export default ShreeVaniAdminLogin;
