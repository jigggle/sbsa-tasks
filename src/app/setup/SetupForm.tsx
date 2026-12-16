"use client";
import { useState } from "react";
import { ApiError, api, minutesText } from "@/lib/ui";

export function SetupForm({ available }: { available: boolean }) {
  const [f, setF] = useState({ token: "", display_name: "", username: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  if (!available) {
    return (
      <div className="authwrap">
        <h1>First-time setup</h1>
        <div className="card"><p style={{ margin: 0 }}>Setup is not switched on for this site. The person who installed it needs to set the setup code first. See SETUP-GUIDE.md.</p></div>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.password.length < 10) { setErr("Use at least 10 characters for the password."); return; }
    setBusy(true); setErr("");
    try {
      await api("/api/setup", "POST", f);
      window.location.assign("/admin/accounts");
    } catch (x) {
      const e2 = x as ApiError;
      setErr(e2.status === 429 ? `Too many tries. Please wait about ${minutesText(e2.retryAfterSec ?? 60)}.` : e2.status === 404 ? "Setup is already done. Please sign in." : e2.message);
      setBusy(false);
    }
  }

  return (
    <div className="authwrap">
      <h1>Create the first admin</h1>
      <form className="card" onSubmit={submit}>
        <p style={{ marginTop: 0 }}>This only works once. You need the setup code from the person who installed the site.</p>
        <div className="field"><label className="f" htmlFor="tok">Setup code</label><input id="tok" className="in" type="password" value={f.token} onChange={set("token")} autoComplete="off" required /></div>
        <div className="field"><label className="f" htmlFor="dn">Your name</label><input id="dn" className="in" value={f.display_name} onChange={set("display_name")} maxLength={100} autoComplete="name" required /></div>
        <div className="field"><label className="f" htmlFor="un">Username <span className="help">(3 to 50 letters, numbers, . _ -)</span></label><input id="un" className="in" value={f.username} onChange={set("username")} autoCapitalize="none" autoComplete="username" required /></div>
        <div className="field"><label className="f" htmlFor="em">Email <span className="help">(optional)</span></label><input id="em" className="in" type="email" value={f.email} onChange={set("email")} autoComplete="email" /></div>
        <div className="field"><label className="f" htmlFor="pw">Password <span className="help">(at least 10 characters)</span></label><input id="pw" className="in" type="password" value={f.password} onChange={set("password")} autoComplete="new-password" required /></div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%" }}>{busy ? "Creating..." : "Create admin account"}</button>
      </form>
    </div>
  );
}
