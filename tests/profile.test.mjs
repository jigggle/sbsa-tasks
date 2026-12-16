// Needs the app in demo mode (BASE, DEMO_DB_FILE temp). The wrong-password lockout uses a throwaway account with its own
// x-forwarded-for; like login-rate-limit.test.mjs the limiter lives in server memory, so RESTART the server between runs.
import test from "node:test";
import assert from "node:assert/strict";
import { client, demoPassword } from "./helpers.mjs";

const uniq = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const noSecrets = (r) => { const t = JSON.stringify(r.b); assert.ok(!/password_hash|scrypt\$|token/i.test(t), "no hash or token in response"); };

test("anonymous gets 401", async () => {
  const c = client({ "x-forwarded-for": "10.20.0.1" });
  assert.equal((await c("/api/profile", "PATCH", { display_name: "X" })).s, 401);
  assert.equal((await c("/api/profile/password", "POST", { current: "a", next: "bbbbbbbbbbbb" })).s, 401);
});

test("member edits own name and email; role and id are ignored", async () => {
  const c = client({ "x-forwarded-for": "10.20.0.2" }); await c.login("demo-alex");
  const me = (await c("/api/auth/me")).b.user;
  const em = `alex-${uniq()}@example.test`;
  const r = await c("/api/profile", "PATCH", { display_name: "Alex Renamed", email: em, role: "admin", id: "x", username: "hacker", disabled: true });
  assert.equal(r.s, 200); noSecrets(r);
  assert.equal(r.b.user.display_name, "Alex Renamed");
  assert.equal(r.b.profile.email, em);
  const after = (await c("/api/auth/me")).b.user;
  assert.equal(after.id, me.id); assert.equal(after.role, "member"); assert.equal(after.username, "demo-alex");
  assert.equal((await c("/api/profile", "PATCH", { display_name: "" })).s, 400);
  assert.equal((await c("/api/profile", "PATCH", { display_name: "x".repeat(101) })).s, 400);
  assert.equal((await c("/api/profile", "PATCH", { display_name: "Alex Demo", email: "" })).s, 200);
});

test("invalid email 400, duplicate email 409", async () => {
  const a = client({ "x-forwarded-for": "10.20.0.3" }); await a.login("demo-alex");
  const b = client({ "x-forwarded-for": "10.20.0.4" }); await b.login("demo-cal");
  assert.equal((await a("/api/profile", "PATCH", { email: "not-an-email" })).s, 400);
  const em = `shared-${uniq()}@example.test`;
  assert.equal((await a("/api/profile", "PATCH", { email: em })).s, 200);
  const dup = await b("/api/profile", "PATCH", { email: em.toUpperCase() });
  assert.equal(dup.s, 409);
  assert.equal(dup.b.error, "That email is already used");
  assert.equal((await a("/api/profile", "PATCH", { email: "" })).s, 200);
});

test("cannot edit another account through the profile API", async () => {
  const a = client({ "x-forwarded-for": "10.20.0.5" }); await a.login("demo-alex");
  const adm = client({ "x-forwarded-for": "10.20.0.6" }); await adm.login("demo-admin");
  const accounts = (await adm("/api/admin/accounts")).b;
  const bea = accounts.find((x) => x.username === "demo-bea");
  const r = await a("/api/profile", "PATCH", { id: bea.id, account_id: bea.id, display_name: "Hijacked", role: "admin" });
  assert.ok([200, 403].includes(r.s));
  const after = (await adm("/api/admin/accounts")).b;
  const bea2 = after.find((x) => x.username === "demo-bea");
  assert.equal(bea2.display_name, bea.display_name);
  assert.equal(bea2.role, "member");
  assert.equal((await a("/api/auth/me")).b.user.role, "member");
});

test("password change keeps this session, kills others, old password stops working", async () => {
  // A throwaway account, so changing its password cannot disturb tests that sign in as demo users in parallel.
  const adm = client({ "x-forwarded-for": "10.20.1.9" }); await adm.login("demo-admin");
  const user = "prof" + uniq();
  const cr = await adm("/api/admin/accounts", "POST", { display_name: "Temp Pw", username: user, email: user + "@example.test", role: "member" });
  assert.ok(cr.s === 200 || cr.s === 201);
  const ip = "10.20.1.1";
  const c = client({ "x-forwarded-for": ip }); await c.login(user, cr.b.tempPassword);
  const other = client({ "x-forwarded-for": "10.20.1.2" }); await other.login(user, cr.b.tempPassword);
  const old = cr.b.tempPassword, fresh = "brand-new-pass-" + uniq();
  assert.equal((await c("/api/profile/password", "POST", { current: old, next: "short" })).s, 400);
  const r = await c("/api/profile/password", "POST", { current: old, next: fresh });
  assert.equal(r.s, 200); noSecrets(r);
  assert.equal((await c("/api/auth/me")).s, 200, "this session stays signed in");
  assert.equal((await other("/api/auth/me")).s, 401, "other session signed out");
  const fail = client({ "x-forwarded-for": "10.20.1.3" });
  assert.equal((await fail("/api/auth/login", "POST", { login: user, password: old })).s, 401);
  assert.equal((await fail("/api/auth/login", "POST", { login: user, password: fresh })).s, 200);
  // restore so other tests that use the demo password still work
  assert.equal((await c("/api/profile/password", "POST", { current: fresh, next: old + "-xx" })).s, 200);
  const back = await c("/api/profile/password", "POST", { current: old + "-xx", next: old });
  assert.equal(back.s, 200);
});

test("wrong current password: 403, then 429 after repeated failures", async () => {
  // A throwaway account, so locking it cannot affect other tests that sign in as demo users.
  const adm = client({ "x-forwarded-for": "10.20.2.8" }); await adm.login("demo-admin");
  const nm = "prof" + uniq();
  const cr = await adm("/api/admin/accounts", "POST", { display_name: "Temp Prof", username: nm, email: nm + "@example.test", role: "member" });
  assert.ok(cr.s === 200 || cr.s === 201);
  const c = client({ "x-forwarded-for": "10.20.2.9" }); await c.login(nm, cr.b.tempPassword);
  let last;
  for (let i = 0; i < 5; i++) {
    last = await c("/api/profile/password", "POST", { current: "wrong-" + i, next: "a-fine-new-password" });
    assert.equal(last.s, 403);
  }
  last = await c("/api/profile/password", "POST", { current: cr.b.tempPassword, next: "a-fine-new-password" });
  assert.equal(last.s, 429);
  assert.ok(last.b.retryAfterSec > 0);
});
