// Needs the app running in demo mode (see helpers.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { client, as } from "./helpers.mjs";

async function setup() {
  const alex = await as("demo-alex"), cal = await as("demo-cal"), admin = await as("demo-admin");
  const calId = (await cal("/api/auth/me")).b.user.id;
  const nm = "orderer" + Date.now();
  const cr = await admin("/api/admin/accounts", "POST", { display_name: "Order Stranger", username: nm, email: nm + "@example.test", role: "member", group_name: "" });
  const stranger = client(); await stranger.login(nm, cr.b.tempPassword);
  const t = await alex("/api/tasks", "POST", { title: "Order test", steps: ["a", "b", "c"], collaborator_ids: [calId] });
  assert.equal(t.s, 201);
  const ids = t.b.steps.map((s) => s.id);
  return { alex, cal, admin, stranger, id: t.b.id, ids };
}
const url = (id) => `/api/tasks/${id}/steps/order`;

test("owner, collaborator and admin can reorder; order persists with history", async () => {
  const { alex, cal, admin, id, ids } = await setup();
  const [a, b, c] = ids;
  assert.equal((await alex(url(id), "PUT", { ids: [c, a, b] })).s, 200);
  let t = (await alex(`/api/tasks/${id}`)).b;
  assert.deepEqual(t.steps.map((s) => s.id), [c, a, b]);
  assert.ok(t.events.some((e) => /Reordered steps/.test(e.text) && e.actor_id), "history entry with actor");
  assert.equal((await cal(url(id), "PUT", { ids: [b, c, a] })).s, 200);
  assert.equal((await admin(url(id), "PUT", { ids: [a, b, c] })).s, 200);
  t = (await admin(`/api/tasks/${id}`)).b;
  assert.deepEqual(t.steps.map((s) => s.id), [a, b, c]);
});

test("stranger 403, anonymous 401, bad ids 400", async () => {
  const { alex, stranger, id, ids } = await setup();
  assert.equal((await stranger(url(id), "PUT", { ids: [...ids].reverse() })).s, 403);
  assert.equal((await client()(url(id), "PUT", { ids })).s, 401);
  for (const bad of [[], ids.slice(1), [...ids, ids[0]], [ids[0], ids[0], ids[1]], [ids[0], ids[1], "nope"], "x", null]) {
    assert.equal((await alex(url(id), "PUT", { ids: bad })).s, 400, JSON.stringify(bad));
  }
  assert.deepEqual((await alex(`/api/tasks/${id}`)).b.steps.map((s) => s.id), ids, "unchanged after rejects");
});
