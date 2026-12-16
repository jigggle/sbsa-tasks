"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, api, minutesText } from "@/lib/ui";

export function ProfileForm({ username, name, email }: { username: string; name: string; email: string }) {
  const router = useRouter();
  const [dn, setDn] = useState(name);
  const [em, setEm] = useState(email);
  const [pErr, setPErr] = useState(""); const [pOk, setPOk] = useState(""); const [pBusy, setPBusy] = useState(false);
  const [cur, setCur] = useState(""); const [nw, setNw] = useState(""); const [again, setAgain] = useState("");
  const [wErr, setWErr] = useState(""); const [wOk, setWOk] = useState(""); const [wBusy, setWBusy] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setPErr(""); setPOk("");
    if (!dn.trim()) { setPErr("Name is required."); return; }
    setPBusy(true);
    try {
      const r = await api("/api/profile", "PATCH", { display_name: dn, email: em });
      setDn(r.profile.display_name); setEm(r.profile.email ?? "");
      setPOk("Saved.");
      router.refresh();
    } catch (x) { setPErr((x as Error).message); }
    setPBusy(false);
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setWErr(""); setWOk("");
    if (nw.length < 10) { setWErr("Use at least 10 characters."); return; }
    if (nw !== again) { setWErr("The two passwords do not match."); return; }
    setWBusy(true);
    try {
      await api("/api/profile/password", "POST", { current: cur, next: nw });
      setCur(""); setNw(""); setAgain("");
      setWOk("Password changed. Other devices have been signed out.");
      router.refresh();
    } catch (x) {
      const e2 = x as ApiError;
      setWErr(e2.status === 429 ? `Too many tries. Please wait about ${minutesText(e2.retryAfterSec ?? 60)}.` : e2.message);
    }
    setWBusy(false);
  }

  return (
    <div className="authwrap">
      <h1>Edit profile</h1>
      <form className="card" onSubmit={saveProfile}>
        <div className="field">
          <label className="f" htmlFor="pf-user">Username</label>
          <input id="pf-user" className="in" value={username} readOnly disabled />
        </div>
        <div className="field">
          <label className="f" htmlFor="pf-name">Display name</label>
          <input id="pf-name" className="in" value={dn} onChange={(e) => setDn(e.target.value)} maxLength={100} required autoComplete="name" />
        </div>
        <div className="field">
          <label className="f" htmlFor="pf-email">Email <span className="help">(optional)</span></label>
          <input id="pf-email" className="in" type="email" value={em} onChange={(e) => setEm(e.target.value)} autoComplete="email" />
        </div>
        {pErr && <p className="err" role="alert">{pErr}</p>}
        {pOk && <p role="status">{pOk}</p>}
        <button className="btn primary" type="submit" disabled={pBusy} style={{ width: "100%" }}>{pBusy ? "Saving..." : "Save profile"}</button>
      </form>

      <h2 className="sec">Change password</h2>
      <form className="card" onSubmit={savePassword}>
        <div className="field">
          <label className="f" htmlFor="pw-cur">Current password</label>
          <input id="pw-cur" className="in" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required />
        </div>
        <div className="field">
          <label className="f" htmlFor="pw-new">New password <span className="help">(at least 10 characters)</span></label>
          <input id="pw-new" className="in" type="password" value={nw} onChange={(e) => setNw(e.target.value)} autoComplete="new-password" minLength={10} required />
        </div>
        <div className="field">
          <label className="f" htmlFor="pw-again">New password again</label>
          <input id="pw-again" className="in" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
        </div>
        {wErr && <p className="err" role="alert">{wErr}</p>}
        {wOk && <p role="status">{wOk}</p>}
        <button className="btn primary" type="submit" disabled={wBusy} style={{ width: "100%" }}>{wBusy ? "Saving..." : "Change password"}</button>
      </form>
    </div>
  );
}
