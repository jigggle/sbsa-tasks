// Needs the app running in demo mode (see helpers.mjs). Reserves demo-bea for login-rate-limit test.
import test from "node:test";
import assert from "node:assert/strict";
import { client, as } from "./helpers.mjs";

test("anonymous is rejected everywhere", async () => {
  const c = client();
  for (const [p, m] of [["/api/tasks", "GET"], ["/api/tasks/x", "GET"], ["/api/accounts", "GET"], ["/api/auth/me", "GET"], ["/api/admin/accounts", "GET"]]) {
    assert.equal((await c(p, m)).s, 401, `${m} ${p}`);
  }
  for (const [p, m, b] of [["/api/tasks", "POST", { title: "x" }], ["/api/tasks/x", "PATCH", { title: "y" }], ["/api/tasks/x", "DELETE"], ["/api/tasks/x/steps", "POST", { title: "s" }], ["/api/steps/x", "PATCH", { done: true }], ["/api/steps/x", "DELETE"], ["/api/tasks/x/collaborators", "POST", { account_id: "x" }]]) {
    assert.equal((await c(p, m, b)).s, 401, `${m} ${p}`);
  }
});

test("roles on a task owned by alex", async () => {
  const alex = await as("demo-alex"), cal = await as("demo-cal"), admin = await as("demo-admin");
  const people = (await alex("/api/accounts")).b;
  const list = Array.isArray(people) ? people : people.accounts;
  const calId = list.find((a) => a.display_name && /cal/i.test(a.display_name))?.id ?? (await cal("/api/auth/me")).b.user.id;
  const me = (await alex("/api/auth/me")).b.user;

  // create a stranger via admin
  const nm = "stranger" + Date.now();
  const cr = await admin("/api/admin/accounts", "POST", { display_name: "Test Stranger", username: nm, email: nm + "@example.test", role: "member", group_name: "" });
  assert.ok(cr.s === 200 || cr.s === 201, "admin create " + cr.s);
  const pw = cr.b.tempPassword;
  assert.ok(pw, "temp password returned once");
  const stranger = client(); await stranger.login(nm, pw);

  const t = await alex("/api/tasks", "POST", { title: "Perm test", steps: ["one"], collaborator_ids: [calId] });
  assert.equal(t.s, 201);
  const id = t.b.id;
  assert.equal(t.b.owner_id ?? t.b.owner?.id, me.id);

  // view: everyone signed in
  for (const c of [alex, cal, stranger, admin]) assert.equal((await c(`/api/tasks/${id}`)).s, 200);

  // stranger blocked from everything write
  const stepId = (await alex(`/api/tasks/${id}`)).b.steps[0].id;
  assert.equal((await stranger(`/api/tasks/${id}`, "PATCH", { title: "hack" })).s, 403);
  assert.equal((await stranger(`/api/tasks/${id}`, "DELETE")).s, 403);
  assert.equal((await stranger(`/api/tasks/${id}/steps`, "POST", { title: "z" })).s, 403);
  assert.equal((await stranger(`/api/steps/${stepId}`, "PATCH", { done: true })).s, 403);
  assert.equal((await stranger(`/api/steps/${stepId}`, "DELETE")).s, 403);
  assert.equal((await stranger(`/api/tasks/${id}/collaborators`, "POST", { account_id: me.id })).s, 403);

  // collaborator: edit and steps ok, delete and collaborator management 403
  assert.equal((await cal(`/api/tasks/${id}`, "PATCH", { status: "doing" })).s, 200);
  const ns = await cal(`/api/tasks/${id}/steps`, "POST", { title: "from collab" });
  assert.equal(ns.s, 201);
  assert.equal((await cal(`/api/steps/${ns.b.id}`, "PATCH", { done: true })).s, 200);
  assert.equal((await cal(`/api/steps/${ns.b.id}`, "DELETE")).s, 200);
  assert.equal((await cal(`/api/tasks/${id}`, "DELETE")).s, 403);
  assert.equal((await cal(`/api/tasks/${id}/collaborators`, "POST", { account_id: me.id })).s, 403);
  const gone = await cal(`/api/tasks/${id}/collaborators/${me.id}`, "DELETE");
  assert.equal(gone.s, 403, "collaborator cannot remove others");

  // client cannot spoof owner via PATCH
  await cal(`/api/tasks/${id}`, "PATCH", { owner_id: calId, created_by: "Spoof", actor: "Spoof" });
  const after = (await alex(`/api/tasks/${id}`)).b;
  assert.equal(after.owner_id ?? after.owner?.id, me.id);

  // owner manages collaborators; collaborator may remove self
  assert.ok([200, 201].includes((await alex(`/api/tasks/${id}/collaborators`, "POST", { account_id: (await stranger("/api/auth/me")).b.user.id })).s));
  const sid = (await stranger("/api/auth/me")).b.user.id;
  assert.equal((await stranger(`/api/tasks/${id}/collaborators/${sid}`, "DELETE")).s, 200, "self removal");
  assert.equal((await alex(`/api/tasks/${id}/collaborators/${calId}`, "DELETE")).s, 200);
  assert.equal((await cal(`/api/tasks/${id}`, "PATCH", { title: "nope" })).s, 403);

  // admin owner change, then admin delete
  assert.equal((await alex("/api/admin/tasks/" + id + "/owner", "POST", { account_id: calId })).s, 403);
  assert.equal((await admin(`/api/admin/tasks/${id}/owner`, "POST", { account_id: calId })).s, 200);
  assert.equal((await alex(`/api/tasks/${id}`, "DELETE")).s, 403);
  assert.equal((await admin(`/api/tasks/${id}`, "DELETE")).s, 200);
});

test("admin routes need admin", async () => {
  const alex = await as("demo-alex");
  assert.equal((await alex("/api/admin/accounts")).s, 403);
  assert.equal((await alex("/api/admin/import", "POST", { csv: "name,email,role\n", mode: "preview", passwords: "temp" })).s, 403);
});

test("cross-origin writes are refused", async () => {
  const alex = await as("demo-alex");
  const r = await alex("/api/tasks", "POST", { title: "csrf" }, { origin: "http://evil.example" });
  assert.equal(r.s, 403);
});
