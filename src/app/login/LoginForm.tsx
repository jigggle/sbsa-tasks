"use client";
import { useState } from "react";
import { ApiError, api, minutesText } from "@/lib/ui";

export function LoginForm({ next, demo }: { next: string; demo: { username: string; password: string; name: string; role: string }[] | null }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await api("/api/auth/login", "POST", { login, password });
      window.location.assign(r.user?.must_change_password ? "/set-password" : next);
    } catch (x) {
      const e2 = x as ApiError;
      setErr(e2.status === 429 ? `Too many tries. Please wait about ${minutesText(e2.retryAfterSec ?? 60)} and try again.` : e2.message);
      setBusy(false);
    }
  }

  return (
    <div className="authwrap">
      <h1>Sign in</h1>
      <form className="card" onSubmit={submit}>
        <div className="field">
          <label className="f" htmlFor="login">Username or email</label>
          <input id="login" className="in" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus required />
        </div>
        <div className="field">
          <label className="f" htmlFor="pw">Password</label>
          <input id="pw" className="in" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%" }}>{busy ? "Signing in..." : "Sign in"}</button>
        <p className="help" style={{ marginBottom: 0 }}>Forgot your password? Ask an admin.</p>
      </form>
      {demo && (
        <div className="demobox" role="note">
          <h2>Demo mode: practice logins</h2>
          <ul>
            {demo.map((a) => (
              <li key={a.username}>{a.name} ({a.role}): <code>{a.username}</code> / <code>{a.password}</code></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
