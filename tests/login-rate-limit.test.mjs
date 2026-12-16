// Needs the app in demo mode. Uses demo-bea only here, so other tests are unaffected.
import test from "node:test";
import assert from "node:assert/strict";
import { client, demoPassword } from "./helpers.mjs";

test("5 wrong passwords lock the login, even for the right password", async () => {
  const c = client({ "x-forwarded-for": "10.9.0.1" });
  const good = demoPassword("demo-bea");
  for (let i = 0; i < 5; i++) assert.equal((await c("/api/auth/login", "POST", { login: "demo-bea", password: "wrong-" + i })).s, 401);
  const locked = await c("/api/auth/login", "POST", { login: "demo-bea", password: good });
  assert.equal(locked.s, 429);
  assert.ok(locked.b.retryAfterSec > 0);
  // case-insensitive key
  assert.equal((await c("/api/auth/login", "POST", { login: "DEMO-BEA", password: good })).s, 429);
});

test("IP key is separate from the username key", async () => {
  const ip = "10.9.1." + (Date.now() % 250);
  const c = client({ "x-forwarded-for": ip });
  // 20 fails across different logins from one IP -> that IP locked
  let last;
  for (let i = 0; i < 22; i++) last = await c("/api/auth/login", "POST", { login: "nobody" + i, password: "x" });
  assert.equal(last.s, 429);
  // a different IP is unaffected
  const other = client({ "x-forwarded-for": "10.9.2.2" });
  assert.equal((await other("/api/auth/login", "POST", { login: "nobody-else", password: "x" })).s, 401);
});

test("unknown and wrong-password give the same response", async () => {
  const c = client({ "x-forwarded-for": "10.9.3.3" });
  const a = await c("/api/auth/login", "POST", { login: "no-such-user", password: "whatever12" });
  const b = await c("/api/auth/login", "POST", { login: "demo-admin", password: "whatever12" });
  assert.equal(a.s, 401); assert.equal(b.s, 401);
  assert.deepEqual(a.b, b.b);
});

test("disabled account gets 401 and existing session dies", async () => {
  const admin = client({ "x-forwarded-for": "10.9.4.4" }); await admin.login("demo-admin");
  const nm = "tmp" + Date.now();
  const cr = await admin("/api/admin/accounts", "POST", { display_name: "Temp User", username: nm, email: nm + "@example.test", role: "member" });
  assert.ok(cr.s === 200 || cr.s === 201);
  const u = client({ "x-forwarded-for": "10.9.4.5" }); await u.login(nm, cr.b.tempPassword);
  assert.equal((await u("/api/auth/me")).s, 200);
  const id = cr.b.account?.id ?? cr.b.id;
  assert.equal((await admin(`/api/admin/accounts/${id}`, "PATCH", { disabled: true })).s, 200);
  assert.equal((await u("/api/auth/me")).s, 401, "old session rejected");
  const again = client({ "x-forwarded-for": "10.9.4.6" });
  assert.equal((await again("/api/auth/login", "POST", { login: nm, password: cr.b.tempPassword })).s, 401);
});

test("tampered cookie is rejected", async () => {
  const c = client({ "x-forwarded-for": "10.9.5.5" }); await c.login("demo-admin");
  const good = c.getCookie();
  assert.equal((await c("/api/auth/me")).s, 200);
  const [name, val] = good.split("=");
  const [payload, sig] = val.split(".");
  const flip = (s) => (s.startsWith("A") ? "B" : "A") + s.slice(1);
  const t1 = client(); t1.setCookie(`${name}=${payload}.${flip(sig)}`);
  assert.equal((await t1("/api/auth/me")).s, 401);
  const obj = JSON.parse(Buffer.from(payload, "base64url").toString());
  obj.uid = "00000000-0000-0000-0000-000000000000";
  const t2 = client(); t2.setCookie(`${name}=${Buffer.from(JSON.stringify(obj)).toString("base64url")}.${sig}`);
  assert.equal((await t2("/api/auth/me")).s, 401);
  const t3 = client(); t3.setCookie(`${name}=garbage`);
  assert.equal((await t3("/api/auth/me")).s, 401);
});
