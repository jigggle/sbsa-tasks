// CSV import through the admin API (demo mode) plus a parseCsv unit check.
import test from "node:test";
import assert from "node:assert/strict";
import { client } from "./helpers.mjs";
import { parseCsv } from "../src/lib/accounts-import.ts";

const run = Date.now();
const e = (n) => `imp${n}.${run}@example.test`;
const csv = [
  "name,email,role,group",
  `"Ng, Sam",${e(1)},member,U12`,
  `Pat Lee,${e(2)},admin,Coaches`,
].join("\r\n") + "\r\n";

const admin = async () => { const c = client({ "x-forwarded-for": "10.8.0.1" }); await c.login("demo-admin"); return c; };
const imp = (c, text, mode, passwords = "temp") => c("/api/admin/import", "POST", { csv: text, mode, passwords });

test("parseCsv handles quotes, BOM, CRLF", () => {
  const rows = parseCsv("﻿name,email\r\n\"Ng, Sam\",a@x.test\r\n\"He said \"\"hi\"\"\",b@x.test\r\n");
  const flat = JSON.stringify(rows);
  assert.ok(flat.includes("Ng, Sam"));
  assert.ok(flat.includes('He said \\"hi\\"'));
  assert.ok(!flat.includes("﻿"));
  assert.equal(rows.length, 3);
});

test("bad role and duplicate email are errors; quoted comma kept", async () => {
  const c = await admin();
  const text = `name,email,role\n"Ng, Kim",${e(10)},boss\nA B,${e(11)},member\nC D,${e(11)},member\n`;
  const r = await imp(c, text, "preview");
  assert.equal(r.s, 200);
  const rows = r.b.rows;
  assert.equal(rows[0].action, "error"); assert.ok(rows[0].error);
  assert.equal(rows[0].name, "Ng, Kim");
  assert.ok(rows.slice(1).some((x) => x.action === "error"), "duplicate email flagged");
});

test("preview writes nothing and makes no secrets", async () => {
  const c = await admin();
  const before = (await c("/api/admin/accounts")).b;
  const n0 = (Array.isArray(before) ? before : before.accounts).length;
  const r = await imp(c, csv, "preview");
  assert.equal(r.s, 200);
  assert.ok(r.b.rows.every((x) => x.action === "create"));
  assert.ok(r.b.rows.every((x) => !x.tempPassword && !x.setPasswordUrl));
  const after = (await c("/api/admin/accounts")).b;
  assert.equal((Array.isArray(after) ? after : after.accounts).length, n0);
});

test("apply creates; second apply is all unchanged and issues no passwords; existing password kept", async () => {
  const c = await admin();
  const r = await imp(c, csv, "apply", "temp");
  assert.equal(r.s, 200);
  assert.ok(r.b.rows.every((x) => x.action === "create" && x.tempPassword));
  const first = r.b.rows[0];
  const login = first.username ?? e(1);
  // user can sign in with temp pw (login by email)
  const u = client({ "x-forwarded-for": "10.8.0.2" });
  assert.equal((await u("/api/auth/login", "POST", { login: e(1), password: first.tempPassword })).s, 200);
  const again = await imp(c, csv, "apply", "temp");
  assert.equal(again.s, 200);
  assert.ok(again.b.rows.every((x) => x.action === "unchanged"), JSON.stringify(again.b.rows.map((x) => x.action)));
  assert.ok(again.b.rows.every((x) => !x.tempPassword));
  const u2 = client({ "x-forwarded-for": "10.8.0.3" });
  assert.equal((await u2("/api/auth/login", "POST", { login: e(1), password: first.tempPassword })).s, 200, "password not reset by re-import");
  // changed group updates, still no password change
  const changed = csv.replace("U12", "U14");
  const up = await imp(c, changed, "apply", "temp");
  assert.equal(up.b.rows[0].action, "update"); assert.ok(!up.b.rows[0].tempPassword);
  const u3 = client({ "x-forwarded-for": "10.8.0.4" });
  assert.equal((await u3("/api/auth/login", "POST", { login: e(1), password: first.tempPassword })).s, 200);
  void login;
});
