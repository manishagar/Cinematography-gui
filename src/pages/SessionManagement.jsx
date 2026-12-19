import { useCallback, useEffect, useRef, useState } from "react";
import {
    Monitor,
    Smartphone,
    ShieldCheck,
    LogOut,
    RefreshCw
} from "lucide-react";

import api from "../utils/axiosConfig";
import { exitSession } from "../utils/authStorage";
import SessionPolicy from "../components/SessionPolicy";

import "../css/SessionManagement.css";

const prefix = "/admin/users/admin/sessions";

const ist = value =>
    value
        ? new Intl.DateTimeFormat("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short"
        }).format(new Date(value))
        : "Unavailable";

export default function SessionManagement() {

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(null);

    const pending = useRef(false);
    const reading = useRef(false);
    const mounted = useRef(false);

    const load = useCallback(async () => {

        if (reading.current || pending.current) {
            return;
        }

        reading.current = true;

        try {

            const r = await api.get(
                prefix + "/active",
                { timeout: 10000 }
            );

            if (mounted.current) {
                setData(r.data);
                setError("");
            }

        } catch (e) {

            if (mounted.current) {
                setData(null);
                setError(
                    "Unable to verify active sessions. Please retry."
                );
            }

        } finally {

            reading.current = false;

            if (mounted.current) {
                setLoading(false);
            }
        }

    }, []);

    useEffect(() => {

        mounted.current = true;

        load();

        const timer = setInterval(load, 30000);

        return () => {
            mounted.current = false;
            clearInterval(timer);
        };

    }, [load]);

    async function logout() {

        if (pending.current || !confirm) {
            return;
        }

        pending.current = true;

        setBusy(true);
        setError("");

        try {

            await api.post(
                confirm === "all"
                    ? prefix + "/logout-all"
                    : prefix + "/" +
                      encodeURIComponent(confirm.sessionId) +
                      "/logout",
                null,
                { timeout: 10000 }
            );

            if (confirm === "all") {
                exitSession();
                return;
            }

            setConfirm(null);

        } catch (e) {

            setError(
                e.response?.status === 404
                    ? "This session is no longer active."
                    : "Logout could not be confirmed. Please retry."
            );

            setConfirm(null);

        } finally {

            pending.current = false;
            setBusy(false);

            await load();
        }
    }

    const sessions = data?.sessions ?? [];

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
                        disabled={busy}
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

                                    {/Android|iOS/.test(s.operatingSystem)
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
                                <dd>{s.loginMethod}</dd>
                            </div>

                        </dl>

                        {!s.current && (

                            <div className="svsm-device-actions">

                                <button
                                    className="svsm-outline svsm-red"
                                    disabled={busy}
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
                    disabled={busy || !data || !sessions.length}
                    onClick={() => setConfirm("all")}
                >
                    Logout All Devices
                </button>

            </div>

            {/* NEW: Package 7 Session Security Policy and Audit */}

            <SessionPolicy />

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

        </section>

    );
}