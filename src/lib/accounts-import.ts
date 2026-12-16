// Staff CSV import. Relative imports only so tsx (scripts/accounts.ts) can run it.
import { generatePassword, hashPassword } from "./auth/password";
import type { AccountAdminView as Account, AccountStore } from "./types";

export interface ImportRow {
  line: number;
  name: string;
  email: string;
  role: "admin" | "member";
  group: string;
  action: "create" | "update" | "unchanged" | "error";
  error?: string;
  username?: string;
  existingId?: string;
  tempPassword?: string;
  setPasswordUrl?: string;
}

/** Parses CSV text: quotes, escaped quotes, BOM, CRLF. Returns rows of cells. */
export function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

function baseUsername(email: string) {
  return email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "") || "user";
}

/** Pure planning step: never writes. Matches existing accounts by lowercased email. */
export function planImport(rows: string[][], existing: Account[]): ImportRow[] {
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (n: string) => header.indexOf(n);
  const [iName, iEmail, iRole, iGroup] = [idx("name"), idx("email"), idx("role"), idx("group")];
  if (iName < 0 || iEmail < 0 || iRole < 0) {
    return [{ line: 1, name: "", email: "", role: "member", group: "", action: "error", error: "Header must be name,email,role[,group]" }];
  }
  const byEmail = new Map<string, Account>();
  const usernames = new Set<string>();
  for (const a of existing) {
    if (a.email) byEmail.set(a.email.toLowerCase(), a);
    usernames.add(a.username.toLowerCase());
  }
  const seen = new Set<string>();
  const out: ImportRow[] = [];
  for (let r = 1; r < rows.length; r++) {
    const c = rows[r];
    const name = (c[iName] ?? "").trim().slice(0, 100);
    const email = (c[iEmail] ?? "").trim();
    const roleRaw = (c[iRole] ?? "").trim().toLowerCase();
    const group = iGroup >= 0 ? (c[iGroup] ?? "").trim().slice(0, 100) : "";
    const row: ImportRow = { line: r + 1, name, email, role: roleRaw === "admin" ? "admin" : "member", group, action: "create" };
    const fail = (e: string) => { row.action = "error"; row.error = e; out.push(row); };
    if (!name) { fail("Name is required"); continue; }
    if (!EMAIL.test(email)) { fail("Email looks wrong"); continue; }
    if (roleRaw !== "admin" && roleRaw !== "member") { fail("Role must be admin or member"); continue; }
    const key = email.toLowerCase();
    if (seen.has(key)) { fail("Email appears twice in this file"); continue; }
    seen.add(key);
    const ex = byEmail.get(key);
    if (ex) {
      row.existingId = ex.id;
      row.action = ex.display_name === name && ex.role === row.role && ex.group_name === group ? "unchanged" : "update";
    } else {
      let u = baseUsername(email), n = 1;
      while (usernames.has(u)) u = `${baseUsername(email)}${++n}`;
      usernames.add(u);
      row.username = u;
    }
    out.push(row);
  }
  return out;
}

/** Applies a plan. Creates new accounts with a one-time secret; never touches existing passwords. */
export async function applyImport(
  plan: ImportRow[],
  store: AccountStore,
  passwords: "temp" | "link",
  linkBase = "/set-password?token=",
): Promise<ImportRow[]> {
  const out: ImportRow[] = [];
  for (const row of plan) {
    const r = { ...row };
    try {
      if (r.action === "update" && r.existingId) {
        await store.updateAccount(r.existingId, { display_name: r.name, role: r.role, group_name: r.group });
      } else if (r.action === "create" && r.username) {
        if (passwords === "temp") {
          const pw = generatePassword();
          await store.createAccount({
            username: r.username, email: r.email, display_name: r.name, role: r.role, group_name: r.group,
            password_hash: await hashPassword(pw), must_change_password: true,
          });
          r.tempPassword = pw;
        } else {
          const acc = await store.createAccount({
            username: r.username, email: r.email, display_name: r.name, role: r.role, group_name: r.group,
            password_hash: null, must_change_password: true,
          });
          r.setPasswordUrl = linkBase + (await store.createPasswordToken(acc.id, 72));
        }
      }
    } catch (e) {
      r.action = "error";
      r.error = "Could not save this row";
    }
    out.push(r);
  }
  return out;
}
