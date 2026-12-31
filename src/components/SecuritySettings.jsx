import MfaSetup from "./MfaSetup";
import { useCallback, useEffect, useState } from "react";
import api from "../utils/axiosConfig";
import "../css/AccountSecurity.css";
import EmailSecurity from "../components/EmailSecurity";

import TrustedDeviceManagement from "../components/security/TrustedDeviceManagement";

const url = "/admin/users/admin/security/settings";

export default function SecuritySettings() {

  const [data, setData] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Load security settings
  const loadSettings = useCallback(async () => {
    try {
      const response = await api.get(url);
      setData(response.data);
    } catch (e) {
      setError(
        e.response?.data?.message ||
        "Unable to load security settings."
      );
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Save security settings
  async function save(e) {

    e.preventDefault();

    if (busy || !data || !password) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const response = await api.put(url, {
        otpLoginEnabled: data.otpLoginEnabled,
        loginNotifications: data.loginNotifications,
        currentPassword: password
      });

      setMessage(
        response.data.message ||
        "Security settings updated successfully."
      );

      await loadSettings();

    } catch (e) {

      setError(
        e.response?.data?.message ||
        "Unable to save settings."
      );

    } finally {

      setPassword("");
      setBusy(false);

    }
  }

  return (

    <section className="sv-security">

      <h1>Security Settings</h1>

      <p>Manage your account protection.</p>

      {error && (
        <p role="alert" className="sv-sec-error">
          {error}
        </p>
      )}

      {message && (
        <p role="status">
          {message}
        </p>
      )}

      {/* Package 4 - Email Verification and Change Email */}

      <EmailSecurity onUpdated={loadSettings} />

      {/* Existing Authentication Preferences */}

      {data && (

        <form className="sv-personal-panel" onSubmit={save}>

          <h2>Authentication Preferences</h2>

          <div className="sv-sec-row">

            <strong>Email verification</strong>

            <span>
              {data.emailVerified
                ? "Verified"
                : "Not verified"}
            </span>

          </div>

          <div className="sv-sec-row">

            <strong>Password login</strong>

            <span>
              {data.passwordLoginEnabled
                ? "Enabled"
                : "Disabled"}
            </span>

          </div>

          <label className="sv-sec-row">

            Email OTP login

            <input
              type="checkbox"
              checked={Boolean(data.otpLoginEnabled)}
              disabled={
                busy ||
                (!data.emailVerified &&
                  !data.otpLoginEnabled)
              }
              onChange={(e) =>
                setData((previous) => ({
                  ...previous,
                  otpLoginEnabled: e.target.checked
                }))
              }
            />

          </label>

          <label className="sv-sec-row">

            Login notifications

            <input
              type="checkbox"
              checked={Boolean(data.loginNotifications)}
              disabled={busy}
              onChange={(e) =>
                setData((previous) => ({
                  ...previous,
                  loginNotifications: e.target.checked
                }))
              }
            />

          </label>

          <div className="sv-sec-row">

            <strong>Two-Factor Authentication</strong>

            <span>Manage authenticator below</span>

          </div>

          <p>
            Confirm your identity before saving changes.
          </p>

          <label htmlFor="sv-reauth">
            Current password
          </label>

          <input
            id="sv-reauth"
            type="password"
            autoComplete="current-password"
            required
            maxLength={1024}
            value={password}
            disabled={busy}
            onChange={(e) =>
              setPassword(e.target.value)
            }
          />

          <button
            type="submit"
            disabled={busy || !password}
          >
            {busy ? "Saving…" : "Save Changes"}
          </button>

        </form>

      )}

      {data && <MfaSetup />}
      {data && <TrustedDeviceManagement api={api} readOnly={false} />}
    </section>

  );
}