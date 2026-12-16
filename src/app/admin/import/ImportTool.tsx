"use client";
import Link from "next/link";
import { useState } from "react";
import { CopyBox } from "@/components/CopyBox";
import { api } from "@/lib/ui";

interface Row { line: number; name: string; email: string; role: string; group: string; action: "create" | "update" | "unchanged" | "error"; error?: string; username?: string; tempPassword?: string; setPasswordUrl?: string }
const LABEL = { create: "New", update: "Update", unchanged: "No change", error: "Problem" } as const;
const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;

export function ImportTool() {
  const [csv, setCsv] = useState("name,email,role,group\n");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [applied, setApplied] = useState(false);
  const [pw, setPw] = useState<"temp" | "link">("temp");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(mode: "preview" | "apply") {
    setBusy(true); setErr("");
    try {
      const r = await api("/api/admin/import", "POST", { csv, mode, passwords: pw });
      setRows(r.rows); setApplied(mode === "apply");
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setCsv(await f.text()); setRows(null); setApplied(false);
  }
  function download() {
    const secretCol = pw === "temp" ? "temporary_password" : "set_password_link";
    const lines = [["name", "email", "username", "result", secretCol].join(",")];
    for (const r of rows ?? []) {
      const link = r.setPasswordUrl ? (r.setPasswordUrl.startsWith("/") ? window.location.origin + r.setPasswordUrl : r.setPasswordUrl) : "";
      lines.push([r.name, r.email, r.username ?? "", r.action === "error" ? r.error ?? "problem" : r.action, r.tempPassword ?? link].map(esc).join(","));
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv" }));
    a.download = "new-accounts.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const bad = rows?.some((r) => r.action === "error");
  const todo = rows?.filter((r) => r.action === "create" || r.action === "update").length ?? 0;
  const secrets = rows?.filter((r) => r.tempPassword || r.setPasswordUrl) ?? [];

  return (
    <div>
      <Link href="/admin/accounts" className="back">&larr; People</Link>
      <h1>Import people</h1>
      <div className="card">
        <p style={{ marginTop: 0 }}>Paste a list or upload a CSV file. The first line must be the column names.</p>
        <ul className="help" style={{ marginTop: 0 }}>
          <li><code className="code">name</code>: full name</li>
          <li><code className="code">email</code>: their email (used to match people already in the system)</li>
          <li><code className="code">role</code>: admin or member</li>
          <li><code className="code">group</code>: optional, for example a team name</li>
        </ul>
        <div className="field">
          <label className="f" htmlFor="csv">CSV text</label>
          <textarea id="csv" className="in" style={{ minHeight: 160, fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 14 }} value={csv} onChange={(e) => { setCsv(e.target.value); setRows(null); setApplied(false); }} spellCheck={false} />
        </div>
        <div className="field">
          <label className="f" htmlFor="file">Or upload a file</label>
          <input id="file" className="in" type="file" accept=".csv,text/csv" onChange={onFile} />
        </div>
        <div className="field">
          <label className="f" htmlFor="pwm">New people sign in with</label>
          <select id="pwm" className="in" value={pw} onChange={(e) => { setPw(e.target.value as "temp" | "link"); setRows(null); setApplied(false); }}>
            <option value="temp">A temporary password</option><option value="link">A set-password link (72 hours)</option>
          </select>
        </div>
        {!applied && <button type="button" className="btn primary" disabled={busy || !csv.trim()} onClick={() => go("preview")}>{busy && !rows ? "Checking..." : "Preview"}</button>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}

      {rows && (
        <div className="card">
          <h2 className="sec" style={{ marginTop: 0 }}>{applied ? "Results" : "Preview"}</h2>
          <div className="tablewrap">
            <table className="tbl">
              <thead><tr><th>Line</th><th>Name</th><th>Email</th><th>Role</th><th>Group</th><th>{applied ? "Result" : "What happens"}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line}>
                    <td>{r.line}</td><td>{r.name}</td><td>{r.email}</td><td>{r.role}</td><td>{r.group}</td>
                    <td><span className={`pill ${r.action === "error" ? "err" : r.action === "unchanged" ? "" : "ok"}`}>{LABEL[r.action]}</span>{r.error && <span className="help"> {r.error}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!applied && (
            <div style={{ marginTop: 14 }}>
              {bad && <p className="err" role="alert">Fix the rows marked Problem, then preview again.</p>}
              <button type="button" className="btn primary" disabled={busy || bad || todo === 0} onClick={() => go("apply")}>{busy ? "Applying..." : `Apply (${todo} change${todo === 1 ? "" : "s"})`}</button>
            </div>
          )}
        </div>
      )}

      {applied && secrets.length > 0 && (
        <div className="card" role="status">
          <h2 className="sec" style={{ marginTop: 0 }}>{pw === "temp" ? "Temporary passwords" : "Set-password links"}</h2>
          <div className="warn">Shown once. Download or copy them now and pass each one on privately. They cannot be shown again once you leave this page.</div>
          <button type="button" className="btn primary" onClick={download}>Download as CSV</button>
          <div style={{ marginTop: 12 }}>
            {secrets.map((r) => <CopyBox key={r.line} label={`${r.name} (${r.username})`} value={(r.tempPassword ?? r.setPasswordUrl)!} />)}
          </div>
        </div>
      )}
      {applied && secrets.length === 0 && <p className="ok">Done. No new accounts needed a password.</p>}
    </div>
  );
}
