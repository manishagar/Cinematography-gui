import AdminSidebar from "../components/AdminSidebar";
import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  LockKeyhole,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  KeyRound,
  X,
  ChevronRight, ChevronDown, LayoutDashboard, Image, Folder, FileText, Users, ChartNoAxesColumn, Settings, LogOut, Menu
} from "lucide-react";
import api from "../utils/axiosConfig";
import { publishSession } from "../utils/sessionSync";
import { clearSession, sessionId, username } from "../utils/authStorage";
import "../css/ChangePassword.css";
import "../css/PasswordExpiry.css";
import "../css/ChangePasswordSidebar.css";


const initialForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: ""
};

const initialVisibility = {
  currentPassword: false,
  newPassword: false,
  confirmPassword: false
};

export default function ChangePassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const isExpiredPassword = location.pathname === "/shree-vani/admin/expired-password";
  const expiredUsername = location.state?.username?.trim() || "";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutInProgress = useRef(false);
  const submitLock = useRef(false);
  useEffect(() => {
    if (isExpiredPassword ? !expiredUsername : !sessionStorage.getItem("svAdminToken")) {
      navigate("/shree-vani/admin/login", { replace: true });
    }
  }, [navigate, isExpiredPassword, expiredUsername]);

  const logout = async () => {
    if (logoutInProgress.current || submitLock.current) return;
    logoutInProgress.current = true;
    setLoggingOut(true);
    try {
      const token = sessionStorage.getItem("svAdminToken")?.trim().replace(/^Bearer\s+/i, "");
      if (token) {
        await api.post("/admin/users/admin/logout", null, {
          headers: { Authorization: `Bearer ${token}` }, timeout: 10000
        });
      }
    } catch (error) {
      console.warn("Server logout failed; clearing local session.");
    } finally {
      clearSession();
      if (api.defaults?.headers?.common) {
        delete api.defaults.headers.common.Authorization;
        delete api.defaults.headers.common.authorization;
      }
      navigate("/shree-vani/admin/login", { replace: true });
    }
  };

  const goTo = (path) => {
    if (submitLock.current || logoutInProgress.current) return;
    setSidebarOpen(false);
    navigate(path);
  };

  const [form, setForm] = useState(initialForm);
  const [visible, setVisible] = useState(initialVisibility);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const requirements = [
    { label: "At least 15 characters", valid: form.newPassword.length >= 15 },
    { label: "Maximum 128 characters", valid: form.newPassword.length > 0 && form.newPassword.length <= 128 },
    { label: "Different from current password", valid: !!form.newPassword && form.newPassword !== form.currentPassword },
    { label: "Passwords match", valid: !!form.newPassword && form.newPassword === form.confirmPassword }
  ];

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm(prev => ({
      ...prev,
      [name]: value
    }));

    setErrors(prev => ({
      ...prev,
      [name]: ""
    }));

    setMessage(null);
  };

  const toggleVisibility = (field) => {
    setVisible(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLock.current || logoutInProgress.current) return;
    setMessage(null);
    const validation = {};
    if (!form.currentPassword) validation.currentPassword = "Current password is required.";
    else if (form.currentPassword.length > 1024) validation.currentPassword = "Current password is too long.";
    if (form.newPassword.length < 15 || form.newPassword.length > 128) validation.newPassword = "Use 15 to 128 characters.";
    else if (form.newPassword === form.currentPassword) validation.newPassword = "Choose a different password.";
    if (!form.confirmPassword) validation.confirmPassword = "Confirm your new password.";
    else if (form.newPassword !== form.confirmPassword) validation.confirmPassword = "Passwords do not match.";
    setErrors(validation);
    if (Object.keys(validation).length) return;
    const token = sessionStorage.getItem("svAdminToken")?.trim();
    if (isExpiredPassword ? !expiredUsername : !token) {
      navigate("/shree-vani/admin/login", { replace: true });
      return;
    }
    submitLock.current = true;
    setLoading(true);
    try {
      const response = await api.put(
        isExpiredPassword ? "/admin/users/admin/user/changeExpiredPassword" : "/admin/users/admin/user/changePassword",
        {
          ...(isExpiredPassword ? { username: expiredUsername } : {}),
          currentPassword: form.currentPassword,
          password: form.newPassword,
          confirmPassword: form.confirmPassword
        },
        { timeout: 20000, ...(isExpiredPassword ? {} : { headers: { Authorization: `Bearer ${token}` } }) }
      );
      if (String(response.data?.status).toLowerCase() !== "success") {
        processApiErrors(response.data);
        return;
      }
      setForm(initialForm);
      setVisible(initialVisibility);
      publishSession("user-verify", sessionId() || "expired-password", isExpiredPassword ? expiredUsername : username());
      clearSession();
      navigate("/shree-vani/admin/login", { replace: true, state: { successMessage: "Password changed successfully. Please sign in with your new password." } });
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 && !isExpiredPassword) {
        clearSession();
        navigate("/shree-vani/admin/login", { replace: true });
      } else if (status === 429) {
        setMessage({ type: "error", text: "Too many attempts. Please try again later." });
      } else if (status === 403) {
        setMessage({ type: "error", text: "Request denied. Please sign in again or contact your administrator." });
      } else if (!error.response || status >= 500) {
        setMessage({ type: "error", text: "Unable to confirm the password change. Check your connection and try signing in with the new password before retrying." });
      } else {
        processApiErrors(error.response.data);
      }
    } finally {
      submitLock.current = false;
      setLoading(false);
    }
  };

  const processApiErrors = (data, fallback) => {
    const messages = Array.isArray(data?.messages)
      ? data.messages
      : data?.message ? [data.message] : [];
    const fieldErrors = {};
    const generalErrors = [];
    const fieldMap = {
      currentpassword: "currentPassword",
      password: "newPassword",
      newpassword: "newPassword",
      confirmpassword: "confirmPassword"
    };

    messages.forEach((entry) => {
      if (typeof entry !== "string") return;
      const cleaned = entry.trim();
      if (!cleaned || /^api executed with errors!?$/i.test(cleaned)) return;
      const separator = cleaned.indexOf(":");
      if (separator > 0) {
        const backendField = cleaned.slice(0, separator).trim().toLowerCase();
        const uiField = fieldMap[backendField];
        if (uiField) {
          const detail = cleaned.slice(separator + 1).trim();
          // Keep distinct backend messages, but never repeat the same validation.
          const existing = fieldErrors[uiField]
            ? fieldErrors[uiField].split("; ")
            : [];
          if (detail && !existing.some((msg) => msg.toLowerCase() === detail.toLowerCase())) {
            fieldErrors[uiField] = [...existing, detail].join("; ");
          }
          return;
        }
      }
      if (!generalErrors.includes(cleaned)) generalErrors.push(cleaned);
    });

    setErrors(fieldErrors);
    if (generalErrors.length) {
      setMessage({ type: "error", text: generalErrors.join(". ") });
    } else if (!Object.keys(fieldErrors).length) {
      setMessage({ type: "error", text: fallback || "Unable to change password. Please try again." });
    }
  };

  const handleCancel = () => {
    if (submitLock.current || logoutInProgress.current) return;
    navigate(isExpiredPassword ? "/shree-vani/admin/login" : "/shree-vani/admin/dashboard");
  };

  const renderPasswordField = (label, name) => (
    <div className="cp-field" key={name}>
      <label htmlFor={name}>
        {label} <span className="cp-required">*</span>
      </label>

      <div className={
        `cp-input-wrap ${errors[name] ? "cp-invalid" : ""}`
      }>
        <input
          id={name}
          name={name}
          type={visible[name] ? "text" : "password"}
          value={form[name]}
          disabled={loading || loggingOut}
          maxLength={name === "currentPassword" ? 1024 : 128}
          onChange={handleChange}
          placeholder={`Enter ${label.toLowerCase()}`}
          autoComplete={
            name === "currentPassword"
              ? "current-password"
              : "new-password"
          }
          aria-invalid={Boolean(errors[name])}
          aria-describedby={
            errors[name] ? `${name}-error` : undefined
          }
        />

        <button
          type="button"
          className="cp-eye-button"
          onClick={() => toggleVisibility(name)}
          aria-label={
            visible[name] ? `Hide ${label}` : `Show ${label}`
          }
        >
          {visible[name]
            ? <EyeOff size={20} />
            : <Eye size={20} />}
        </button>
      </div>

      {errors[name] && (
        <span
          className="cp-field-error"
          id={`${name}-error`}
          role="alert"
        >
          {errors[name]}
        </span>
      )}
    </div>
  );

  return (
    <div className={`svcp-shell ${isExpiredPassword ? "svcp-expired-mode" : ""}`}>
      {!isExpiredPassword && <AdminSidebar sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} loggingOut={loggingOut} disabled={loading || loggingOut} />}
      <div className="svcp-main">
      {!isExpiredPassword && <button type="button" className="sva-mobile-toggle" aria-label="Open admin menu" aria-controls="common-admin-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}><Menu size={24} /></button>}
    <div className="cp-page">
      {!isExpiredPassword && <div className="cp-breadcrumb">
        <button
          type="button"
          onClick={() => goTo("/shree-vani/admin/dashboard")}
        >
          Home
        </button>
        <ChevronRight size={15} />
        <span>Settings</span>
        <ChevronRight size={15} />
        <strong>Change Password</strong>
      </div>}

      <div className="cp-card">
        <div className="cp-heading">
          <div className="cp-heading-icon">
            <LockKeyhole size={34} />
          </div>

          <div>
            <h1>Change Password</h1>
            <p>
              Update your account password to keep it secure.
            </p>
          </div>
        </div>

        {isExpiredPassword && <>
          <div className="cp-expired-alert" role="alert">Your password has expired. Please change your password to continue.</div>
          <div className="cp-field"><label htmlFor="expiredUsername">Username</label><div className="cp-input-wrap"><input id="expiredUsername" value={expiredUsername} readOnly /></div></div>
        </>}
        {message && (
          <div
            className={`cp-alert cp-alert-${message.type}`}
            role="alert"
          >
            {message.type === "success"
              ? <CheckCircle2 size={20} />
              : <XCircle size={20} />}

            <span>{message.text}</span>

            <button
              type="button"
              onClick={() => setMessage(null)}
              aria-label="Dismiss message"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="cp-content">
          <form
            className="cp-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {renderPasswordField(
              "Current Password",
              "currentPassword"
            )}

            {renderPasswordField(
              "New Password",
              "newPassword"
            )}

            {renderPasswordField(
              "Confirm New Password",
              "confirmPassword"
            )}

            <div className="cp-actions">
              <button
                type="submit"
                className="cp-submit"
                disabled={loading || loggingOut}
              >
                <KeyRound size={19} />
                {loading
                  ? "Changing Password..."
                  : "Change Password"}
              </button>

              <button
                type="button"
                className="cp-cancel"
                onClick={handleCancel}
                disabled={loading || loggingOut}
              >
                <X size={19} />
                Cancel
              </button>
            </div>
          </form>

          <aside className="cp-requirements">
            <div className="cp-requirements-heading">
              <ShieldCheck size={29} />
              <h2>Password Requirements</h2>
            </div>

            <div className="cp-requirements-list">
              {requirements.map((item) => (
                <div
                  className="cp-requirement"
                  key={item.label}
                >
                  {item.valid ? (
                    <CheckCircle2
                      size={20}
                      className="cp-valid"
                    />
                  ) : (
                    <span className="cp-neutral-check">
                      <CheckCircle2 size={20} />
                    </span>
                  )}

                  <span>{item.label}</span>
                </div>
              ))}
            </div>
            <p className="cp-policy-note">Your current and previous five passwords cannot be reused. All existing sessions are revoked after a successful change.</p>
          </aside>
        </div>
      </div>
    </div>
      </div>
    </div>
  );
}
