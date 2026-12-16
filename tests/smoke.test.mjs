// Smoke test of the API. Start the app first (npm run dev) then: BASE=http://localhost:3000 npm test
import test from "node:test";
import assert from "node:assert/strict";
const BASE = process.env.BASE ?? "http://localhost:3000";
const j = (p, m = "GET", b) => fetch(BASE + p, { method: m, headers: { "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined }).then(async (r) => ({ s: r.status, b: await r.json().catch(() => ({})) }));

test("task and steps lifecycle", async () => {
  const list = await j("/api/tasks");
  assert.equal(list.s, 200);
  assert.ok(list.b.categories.length >= 10);
  const cat = list.b.categories.find((c) => c.slug === "u12");
  assert.equal((await j("/api/tasks", "POST", { title: "  " })).s, 400);
  const c = await j("/api/tasks", "POST", { title: "Test task", category_id: cat.id, steps: ["one", "two"] });
  assert.equal(c.s, 201); assert.equal(c.b.steps.length, 2);
  const id = c.b.id;
  const s = await j(`/api/tasks/${id}/steps`, "POST", { title: "added later" });
  assert.equal(s.s, 201);
  assert.equal((await j(`/api/steps/${s.b.id}`, "PATCH", { done: true })).b.done, true);
  const p = await j(`/api/tasks/${id}`, "PATCH", { status: "doing", assignee: "Tester", actor: "QA" });
  assert.equal(p.b.status, "doing"); assert.equal(p.b.steps.length, 3);
  assert.ok(p.b.events.length >= 3);
  assert.equal((await j(`/api/tasks/${id}`, "PATCH", { status: "bogus" })).s, 400);
  assert.equal((await j(`/api/steps/${s.b.id}`, "DELETE")).s, 200);
  assert.equal((await j(`/api/tasks/${id}`, "DELETE")).s, 200);
  assert.equal((await j(`/api/tasks/${id}`)).s, 404);
});
