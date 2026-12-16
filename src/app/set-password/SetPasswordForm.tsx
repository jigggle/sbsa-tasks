"use client";
import { useState } from "react";
import { ApiError, api, minutesText } from "@/lib/ui";

export function SetPasswordForm({ mode, token, name, forced }: { mode: "token" | "forced"; token?: string; name?: string; forced?: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 10) { setErr("Use at least 10 characters."); return; }
    if (next !== again) { setErr("The two passwords do not match."); return; }
    setBusy(true); setErr("");
    try {
      await api("/api/auth/password", "POST", mode === "token" ? { token, next } : { current, next });
      window.location.assign("/");
    } catch (x) {
      const e2 = x as ApiError;
      setErr(e2.status === 429 ? `Too many tries. Please wait about ${minutesText(e2.retryAfterSec ?? 60)}.` : e2.message);
      setBusy(false);
    }
  }

  return (
    <div className="authwrap">
      <h1>{mode === "token" ? "Choose your password" : forced ? "Choose a new password" : "Change password"}</h1>
      <form className="card" onSubmit={submit}>
        {mode === "forced" && forced && <p style={{ marginTop: 0 }}>Hi {name}. Before you start, please replace the temporary password you were given.</p>}
        {mode === "token" && <p style={{ marginTop: 0 }}>Pick a password for your account. You will be signed in afterwards.</p>}
        {mode === "forced" && (
          <div className="field">
            <label className="f" htmlFor="cur">{forced ? "Temporary password" : "Current password"}</label>
            <input id="cur" className="in" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required autoFocus />
          </div>
        )}
        <div className="field">
          <label className="f" htmlFor="new">New password <span className="help">(at least 10 characters)</span></label>
          <input id="new" className="in" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={10} required autoFocus={mode === "token"} />
        </div>
        <div className="field">
          <label className="f" htmlFor="again">New password again</label>
          <input id="again" className="in" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%" }}>{busy ? "Saving..." : "Save password"}</button>
      </form>
    </div>
  );
}
