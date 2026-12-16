"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { CopyBox } from "@/components/CopyBox";
import { initialsOf, type AccountAdminView, type Role } from "@/lib/types";
import { api } from "@/lib/ui";

type Secret = { who: string; kind: "password" | "link"; value: string };

export function AccountsAdmin({ accounts, meId }: { accounts: AccountAdminView[]; meId: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [secret, setSecret] = useState<Secret | null>(null);
  const [adding, setAdding] = useState(false);
  const [nf, setNf] = useState({ display_name: "", username: "", email: "", role: "member" as Role, group_name: "", mode: "temp" as "temp" | "link" });

  async function run(fn: () => Promise<void>) {
    setErr("");
    try { await fn(); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  const patch = (a: AccountAdminView, p: object) => run(async () => { await api(`/api/admin/accounts/${a.id}`, "PATCH", p); });
  const reset = (a: AccountAdminView, mode: "temp" | "link") => {
    if (!confirm(`Reset the password for ${a.display_name}? They will be signed out.`)) return;
    return run(async () => {
      const r = await api(`/api/admin/accounts/${a.id}/reset-password`, "POST", { mode });
      setSecret(r.tempPassword ? { who: a.display_name, kind: "password", value: r.tempPassword } : { who: a.display_name, kind: "link", value: r.setPasswordUrl });
    });
  };
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    return run(async () => {
      const r = await api("/api/admin/accounts", "POST", nf);
      setSecret(r.tempPassword ? { who: r.account.display_name, kind: "password", value: r.tempPassword } : { who: r.account.display_name, kind: "link", value: r.setPasswordUrl });
      setNf({ display_name: "", username: "", email: "", role: "member", group_name: "", mode: "temp" });
      setAdding(false);
    });
  };

  return (
    <div>
      <h1>People</h1>
      <div className="inline" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <button type="button" className="btn primary" onClick={() => setAdding(!adding)} aria-expanded={adding}>{adding ? "Close" : "Add a person"}</button>
        <Link href="/admin/import" className="btn">Import from CSV</Link>
      </div>

      {secret && (
        <div className="card" role="status">
          <h2 className="sec" style={{ marginTop: 0 }}>{secret.kind === "password" ? "Temporary password" : "Set-password link"} for {secret.who}</h2>
          <div className="warn">Shown once. Copy it now and pass it on privately. It cannot be shown again. {secret.kind === "password" ? "They must choose a new password when they first sign in." : "The link works for 72 hours."}</div>
          <CopyBox value={secret.value} label={secret.kind === "password" ? "Temporary password" : "Link"} />
          <button type="button" className="btn" onClick={() => setSecret(null)}>I have copied it</button>
        </div>
      )}

      {adding && (
        <form className="card" onSubmit={create}>
          <h2 className="sec" style={{ marginTop: 0 }}>New person</h2>
          <div className="grid2">
            <div className="field"><label className="f" htmlFor="n-name">Name</label><input id="n-name" className="in" value={nf.display_name} onChange={(e) => setNf({ ...nf, display_name: e.target.value })} maxLength={100} required /></div>
            <div className="field"><label className="f" htmlFor="n-user">Username <span className="help">(letters, numbers, . _ -)</span></label><input id="n-user" className="in" value={nf.username} onChange={(e) => setNf({ ...nf, username: e.target.value })} autoCapitalize="none" required /></div>
            <div className="field"><label className="f" htmlFor="n-email">Email <span className="help">(optional)</span></label><input id="n-email" className="in" type="email" value={nf.email} onChange={(e) => setNf({ ...nf, email: e.target.value })} /></div>
            <div className="field"><label className="f" htmlFor="n-group">Group <span className="help">(optional)</span></label><input id="n-group" className="in" value={nf.group_name} onChange={(e) => setNf({ ...nf, group_name: e.target.value })} maxLength={100} /></div>
            <div className="field"><label className="f" htmlFor="n-role">Role</label>
              <select id="n-role" className="in" value={nf.role} onChange={(e) => setNf({ ...nf, role: e.target.value as Role })}><option value="member">Member</option><option value="admin">Admin</option></select></div>
            <div className="field"><label className="f" htmlFor="n-mode">First sign-in</label>
              <select id="n-mode" className="in" value={nf.mode} onChange={(e) => setNf({ ...nf, mode: e.target.value as "temp" | "link" })}><option value="temp">Give a temporary password</option><option value="link">Give a set-password link</option></select></div>
          </div>
          <button className="btn primary" type="submit">Create account</button>
        </form>
      )}

      {err && <p className="err" role="alert">{err}</p>}
      <div className="card">
        <div className="tablewrap">
          <table className="tbl">
            <thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className={a.disabled ? "off" : ""}>
                  <td>
                    <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
                      <Avatar person={{ id: a.id, display_name: a.display_name, initials: initialsOf(a.display_name) }} size="sm" label={false} />
                      <span><strong>{a.display_name}</strong>{a.id === meId && " (you)"}<br /><span className="help">{a.username}{a.email ? `, ${a.email}` : ""}{a.group_name ? `, ${a.group_name}` : ""}</span></span>
                    </span>
                  </td>
                  <td>
                    <label className="help" htmlFor={`r-${a.id}`} style={{ display: "none" }}>Role for {a.display_name}</label>
                    <select id={`r-${a.id}`} className="in" aria-label={`Role for ${a.display_name}`} value={a.role} disabled={a.id === meId} onChange={(e) => patch(a, { role: e.target.value })}>
                      <option value="member">Member</option><option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>{a.disabled ? <span className="pill">Disabled</span> : a.must_change_password ? <span className="pill red">Has not set a password yet</span> : <span className="pill ok">Active</span>}</td>
                  <td>
                    <div className="acts">
                      <button type="button" className="btn small" onClick={() => reset(a, "temp")}>Temporary password</button>
                      <button type="button" className="btn small" onClick={() => reset(a, "link")}>Link</button>
                      {a.id !== meId && <button type="button" className={`btn small ${a.disabled ? "" : "danger"}`} onClick={() => patch(a, { disabled: !a.disabled })}>{a.disabled ? "Enable" : "Disable"}</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
