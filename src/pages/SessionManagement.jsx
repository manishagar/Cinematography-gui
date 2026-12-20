import { useCallback, useEffect, useRef, useState } from "react";
import {
    Monitor,
    Smartphone,
    ShieldCheck,
    LogOut,
    RefreshCw
} from "lucide-react";

import api from "../utils/axiosConfig";
import { publishSession } from "../utils/sessionSync";
import { exitSession, sessionId, username } from "../utils/authStorage";
import ForceLogoutPanel from "../components/ForceLogoutPanel";
import "../css/SessionEnhancements.css";
import SessionPolicy from "../components/SessionPolicy";

import "../css/SessionManagement.css";

const prefix = "/admin/users/admin/sessions";

const ist = value => typeof value === "number" && Number.isFinite(value) && Number.isFinite(new Date(value).getTime())
    ? new Intl.DateTimeFormat("en-IN", {timeZone:"Asia/Kolkata", dateStyle:"medium", timeStyle:"short"}).format(new Date(value)) : "Unavailable";

export default function SessionManagement() {
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const pending = useRef(false);
    const reading = useRef(null);
    const mounted = useRef(false);
    const load = useCallback(async () => {
        if (!mounted.current || reading.current || pending.current) return;
        const controller = new AbortController();
        reading.current = controller;
        setLoading(true);
        try {
            const r = await api.get(prefix + "/active", {timeout:10000, signal:controller.signal});
            if (!Array.isArray(r.data?.sessions) || !Number.isInteger(r.data.maxActiveSessions)) throw new Error("Invalid response");
            if (mounted.current && !controller.signal.aborted) {setData(r.data);setError("");}
        } catch (e) {
            if (mounted.current && !controller.signal.aborted) {setData(null);setError("Unable to verify active sessions. Please retry.");}
        } finally {
            if (reading.current === controller) {reading.current = null;if(mounted.current)setLoading(false);}
        }
    }, []);
    useEffect(() => {
        mounted.current = true; load();
        const timer = setInterval(load, 30000);
        window.addEventListener("online", load);
        return () => {mounted.current=false;clearInterval(timer);window.removeEventListener("online",load);reading.current?.abort();reading.current=null;};
    }, [load]);
    async function logout() {
        if (pending.current || !confirm || !data) return;
        pending.current=true;setBusy(true);setActionMessage("");
        reading.current?.abort();reading.current=null;setLoading(false);
        const target=confirm;
        const sid=sessionId(), name=username();
        let leaving=false;
        try {
            const response=await api.post(target === "all" ? prefix+"/logout-all" : prefix+"/"+encodeURIComponent(target.sessionId)+"/logout",null,{timeout:10000});
            if(response.status!==204) throw new Error("Unexpected logout response");
            if(target === "all") {publishSession("user-verify",sid,name);leaving=true;if(sessionId()===sid)exitSession();return;}
            publishSession("ended",target.sessionId);
            if(mounted.current){setData(old=>old?{...old,sessions:old.sessions.filter(s=>s.sessionId!==target.sessionId)}:null);setActionMessage("Device signed out successfully.");}
        } catch(e) {
            if(mounted.current)setActionMessage(e.response?.status===404?"This session is no longer active.":"Logout could not be confirmed. Refresh the list before retrying.");
        } finally {
            pending.current=false;
            if(mounted.current&&!leaving){setBusy(false);setConfirm(null);await load();}
        }
    }
    const sessions=data?.sessions ?? [];

    return (

        <section className="sv-session-page">

            {/* Page Header */}

            <header className="svsm-header">

                <div>
                    <small>ACCOUNT SECURITY</small>

                    <h1>Session Management</h1>

                    <p>
                        Manage your signed-in browsers and devices.
                    </p>
                </div>

                <ShieldCheck size={38} />

            </header>

            {/* Session Statistics */}

            <div className="svsm-stats">

                {[
                    [
                        "Active sessions",
                        data ? sessions.length : "—"
                    ],
                    [
                        "Other sessions",
                        data
                            ? sessions.filter(s => !s.current).length
                            : "—"
                    ],
                    [
                        "Session limit",
                        data?.maxActiveSessions ?? "—"
                    ]
                ].map(([label, value]) => (

                    <div key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                    </div>

                ))}

            </div>

            {/* Active Sessions */}

            <div className="svsm-panel">

                <div className="svsm-heading">

                    <div>
                        <h2>Active Sessions</h2>

                        <p>
                            Browsers currently signed in to your account.
                        </p>
                    </div>

                    <button
                        className="svsm-outline"
                        onClick={load}
                        disabled={busy || loading}
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                </div>

                {loading && (
                    <p role="status">
                        Checking sessions…
                    </p>
                )}

                {!loading && data && sessions.length === 0 && (
                    <p>No active sessions.</p>
                )}

                {sessions.map(s => (

                    <article
                        className="svsm-device"
                        key={s.sessionId}
                    >

                        <div className="svsm-heading">

                            <div className="svsm-device-name">

                                <div className="svsm-icon">

                                    {/Android|iOS|iPadOS/i.test(s.operatingSystem || "")
                                        ? <Smartphone />
                                        : <Monitor />
                                    }

                                </div>

                                <div>
                                    <h3>{s.browser}</h3>
                                    <p>{s.operatingSystem}</p>
                                </div>

                            </div>

                            <span className="svsm-active">

                                {s.current
                                    ? "Current session"
                                    : "Active"
                                }

                            </span>

                        </div>

                        <dl className="svsm-details">

                            <div>
                                <dt>IP address</dt>
                                <dd>
                                    {s.ipAddress || "Unavailable"}
                                </dd>
                            </div>

                            <div>
                                <dt>Login time (IST)</dt>
                                <dd>{ist(s.loginAt)}</dd>
                            </div>

                            <div>
                                <dt>Last activity (IST)</dt>
                                <dd>{ist(s.lastActivityAt)}</dd>
                            </div>

                            <div>
                                <dt>Login method</dt>
                                <dd>{s.loginMethod === "EMAIL_OTP" ? "Email OTP" : s.loginMethod === "PASSWORD" ? "Password" : s.loginMethod || "Unavailable"}</dd>
                            </div>

                            <div><dt>Idle expiry (IST)</dt><dd>{ist(s.idleExpiresAt)}</dd></div>
                            <div><dt>Maximum expiry (IST)</dt><dd>{ist(s.expiresAt)}</dd></div>
                        </dl>

                        {!s.current && (

                            <div className="svsm-device-actions">

                                <button
                                    className="svsm-outline svsm-red"
                                    disabled={busy || loading}
                                    onClick={() => setConfirm(s)}
                                >
                                    <LogOut size={16} />
                                    Logout Device
                                </button>

                            </div>

                        )}

                    </article>

                ))}

            </div>

            {/* Logout All Devices */}

            <div className="svsm-panel">

                <h2>Logout All Devices</h2>

                <p>
                    Sign out of all active sessions,
                    including your current session.
                </p>

                <button
                    className="svsm-danger"
                    disabled={busy || loading || !data || !sessions.length}
                    onClick={() => setConfirm("all")}
                >
                    Logout All Devices
                </button>

            </div>

            {/* NEW: Package 7 Session Security Policy and Audit */}

            <SessionPolicy />

            {actionMessage && <p role="status" className="svsm-action-message">{actionMessage}</p>}
            {/* Error Message */}

            {error && (

                <p
                    role="alert"
                    className="svsm-error"
                >
                    {error}
                </p>

            )}

            {/* Logout Confirmation Dialog */}

            {confirm && (

                <div className="svsm-overlay">

                    <section
                        className="svsm-confirm"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="svsm-confirm-title"
                    >

                        <ShieldCheck size={36} />

                        <h2 id="svsm-confirm-title">

                            {confirm === "all"
                                ? "Logout all devices?"
                                : "Logout this device?"
                            }

                        </h2>

                        <p>

                            {confirm === "all"
                                ? "All your sessions will be revoked."
                                : `${confirm.browser} will be signed out.`
                            }

                        </p>

                        <div className="svsm-confirm-actions">

                            <button
                                autoFocus
                                className="svsm-outline"
                                disabled={busy}
                                onClick={() => setConfirm(null)}
                            >
                                Cancel
                            </button>

                            <button
                                className="svsm-danger"
                                disabled={busy}
                                onClick={logout}
                            >

                                {busy
                                    ? "Logging out…"
                                    : "Confirm Logout"
                                }

                            </button>

                        </div>

                    </section>

                </div>

            )}

        <ForceLogoutPanel />
        </section>

    );
}