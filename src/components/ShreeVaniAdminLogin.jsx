import TurnstileCaptcha from "../components/TurnstileCaptcha";

import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

import ShreeVaniHeader from "../pages/ShreeVaniHeader";

import "../css/ShreeVani.css";
import "../css/ShreeVaniAdmin.css";
import "../css/ShreeVaniAdminLogin.css";
import "../css/PasswordExpiry.css";
import "../css/ForgotPassword.css";

import api from "../utils/axiosConfig";
import OtpLogin from "./OtpLogin";
import ForgotPassword from "./ForgotPassword";

const getLoginErrorMessage = (responseData, fallback = "") => {
  const rawMessages = typeof responseData === "string"
    ? [responseData]
    : [
      ...(Array.isArray(responseData?.messages)
        ? responseData.messages
        : responseData?.messages ? [responseData.messages] : []),
      ...(responseData?.message ? [responseData.message] : []),
    ];

  const messages = rawMessages
    .map((message) =>
      typeof message === "string"
        ? message
        : message?.defaultMessage || message?.message || ""
    )
    .flatMap((message) => message.split(/\n|,\s*/))
    .map((message) => message.trim())
    .filter((message) =>
      message &&
      !/^API executed with (?:errors|warnings)!?$/i.test(message)
    );

  return [...new Set(messages)].join(", ") || fallback;
};

const ShreeVaniAdminLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage || "");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordExpired, setPasswordExpired] = useState(false);
  const [expiredUsername,setExpiredUsername] = useState("");
  const [captchaRequired,setCaptchaRequired]=useState(false);
  const [captchaToken,setCaptchaToken]=useState("");
  const [captchaReset,setCaptchaReset]=useState(0);
  const [loginMethod, setLoginMethod] = useState("password");

  // Admin Login API
  const handleLogin = async (event) => {
    event.preventDefault();

    setSuccessMessage("");
    setError("");
    setPasswordExpired(false);

    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password) {
      setError("Please enter both email and password.");
      return;
    }

    if(captchaRequired&&!captchaToken){setError("Complete CAPTCHA first.");return;}
    setLoading(true);

    try {
      const response = await api.post("/admin/users/admin/login", {email: trimmedUsername, password, captchaToken});

      // Step 5: Read API response
      const result = response.data;
      if (handlePasswordExpiry(result)) {
        return;
      }
      if (!result || typeof result !== "object") {
        throw new Error(
          "Login API returned an unexpected response. Check the Nginx API proxy configuration."
        );
      }

      const status = String(
        result.status || ""
      ).toUpperCase();

      // Step 6: Validate API status
      if (status !== "SUCCESS") {
        throw new Error(
          getLoginErrorMessage(result, "Invalid email or password.")
        );
      }

      // Step 7: Extract token
      const token = result.data;

      if (
        typeof token !== "string" ||
        !token.trim()
      ) {
        throw new Error(
          "Authentication token was not returned by the server."
        );
      }

      // Step 8: Save token
      sessionStorage.setItem("svAdminToken", token);
      sessionStorage.setItem("svAdminUsername", result.username);

      // Step 9: Navigate to dashboard
      navigate("/shree-vani/admin/dashboard", {
        replace: true,
      });

    } catch (err) {
      if(err.response?.status===428){setCaptchaRequired(true);setError("Complete CAPTCHA and try again.");return;}
      const responseData = err.response?.data;

      if (handlePasswordExpiry(responseData)) return;

      let errorMessage = getLoginErrorMessage(
        responseData ?? err.message
      );

      if (!errorMessage && err.response?.status === 401) {
        errorMessage = "Invalid email or password.";
      } else if (!errorMessage && err.response?.status === 403) {
        errorMessage = "Access denied.";
      } else if (!errorMessage && err.response?.status >= 500) {
        errorMessage = "Server error. Please try again later.";
      } else if (!errorMessage && err.request) {
        errorMessage = "Unable to connect to the backend server.";
      } else if (!errorMessage) {
        errorMessage = err.message || "Unable to sign in. Please try again.";
      }

      setError(errorMessage);

    } finally {

      setCaptchaToken("");setCaptchaReset(n=>n+1);
      setLoading(false);
    }
  };

  const handlePasswordExpiry = (responseData) => {

    const messages = Array.isArray(responseData?.messages)
      ? responseData.messages
      : [responseData?.message || ""];

    const expired =
      responseData?.errorCode === "PASSWORD_EXPIRED" ||
      messages.some((message) =>
        String(message)
          .toLowerCase()
          .includes("password has expired")
      );

    if (expired) {
      setExpiredUsername(responseData?.username || "");

      sessionStorage.removeItem("svAdminToken");
      sessionStorage.removeItem("svAdminUsername");

      setPasswordExpired(true);

      setError(
        "Your password has expired. Please change your password."
      );

      return true;
    }

    return false;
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
            {loginMethod !== "forgot" && <>
            <div className="sv-login-welcome">WELCOME BACK</div>
            <h1>Admin Login<span className="sv-login-dot">.</span></h1>

            <p className="sv-admin-login-subtitle">
              Sign in to your Shree Vani Jagat dashboard.
            </p>

            <div className="sv-otp-tabs" role="group" aria-label="Login method">
              <button type="button" aria-pressed={loginMethod === "password"}
                disabled={loading} onClick={() => setLoginMethod("password")}>Login with Password</button>
              <button type="button" aria-pressed={loginMethod === "otp"}
                disabled={loading} onClick={() => { setPassword(""); setLoginMethod("otp"); }}>Login with OTP</button>
            </div>
            </>}
            {loginMethod === "otp" && <OtpLogin onBusyChange={setLoading} />}
            {loginMethod === "forgot" && <ForgotPassword onBack={()=>setLoginMethod("password")} />}
            <div hidden={loginMethod !== "password"}>
            {/* Login Form */}
            <form onSubmit={handleLogin}>
              {captchaRequired && <TurnstileCaptcha onToken={setCaptchaToken} resetKey={captchaReset}/>}

              {/* Username */}
              <label htmlFor="sv-admin-username">
                Registered Email
              </label>

              <input
                id="sv-admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value)
                }
                placeholder="Enter registered email"
                disabled={loading}
                required
              />

              {/* Password */}
              <label htmlFor="sv-admin-password">
                Password
              </label>

              <div className="sv-admin-password-field">
                <input
                  id="sv-admin-password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  placeholder="Enter password"
                  disabled={loading}
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((prev) => !prev)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <div className="sv-admin-forgot-row">
                <button
                  type="button"
                  className="sv-admin-forgot-link"
                  disabled={loading}
                  onClick={() => {
                    setPassword("");
                    setShowPassword(false);
                    setError("");
                    setSuccessMessage("");
                    setPasswordExpired(false);
                    setLoginMethod("forgot");
                  }}
                >
                  Forgot Password?
                </button>
              </div>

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

              {/* Submit */}
              <button
                className="sv-admin-login-submit"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Signing in..."
                  : "Sign In"}
              </button>
              {passwordExpired && (
                <button
                  type="button"
                  className="sv-admin-change-password-btn"
                  onClick={() =>
                    navigate("/shree-vani/admin/expired-password", {
                      replace: true,
                      state: {
                        username: expiredUsername || username.trim()
                      }
                    })
                  }
                >
                  Change Password
                </button>
              )}

            </form>
            </div>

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
