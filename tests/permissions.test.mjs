// Unit tests for src/lib/permissions.ts (run with tsx: npx tsx --test tests/*.test.mjs)
import test from "node:test";
import assert from "node:assert/strict";
import { can, capabilities } from "../src/lib/permissions.ts";

const mk = (id, role = "member") => ({ id, username: id, display_name: id, role, initials: "XX", must_change_password: false });
const admin = mk("a1", "admin");
const owner = mk("o1");
const collab = mk("c1");
const other = mk("x1");
const task = { owner_id: "o1", collaborator_ids: ["c1"] };
const orphan = { owner_id: null, collaborator_ids: [] };
const ACTIONS = ["task:view", "task:create", "task:edit", "task:delete", "task:collaborators", "step:add", "step:edit", "step:delete", "admin:accounts"];

// expected[action] = [anonymous, other member, collaborator, owner, admin]
const expected = {
  "task:view": [false, true, true, true, true],
  "task:create": [false, true, true, true, true],
  "task:edit": [false, false, true, true, true],
  "task:delete": [false, false, false, true, true],
  "task:collaborators": [false, false, false, true, true],
  "step:add": [false, false, true, true, true],
  "step:edit": [false, false, true, true, true],
  "step:delete": [false, false, true, true, true],
  "admin:accounts": [false, false, false, false, true],
};

test("permission matrix on a task with owner and collaborator", () => {
  const who = [null, other, collab, owner, admin];
  const names = ["anonymous", "other member", "collaborator", "owner", "admin"];
  for (const a of ACTIONS) {
    who.forEach((u, i) => {
      const t = a === "admin:accounts" || a === "task:create" ? undefined : task;
      assert.equal(can(u, a, t), expected[a][i], `${a} as ${names[i]}`);
    });
  }
});

test("task with no owner is admin-only for edit and delete", () => {
  for (const a of ["task:edit", "task:delete", "task:collaborators", "step:add", "step:edit", "step:delete"]) {
    for (const u of [other, collab, owner]) assert.equal(can(u, a, orphan), false, `${a} as ${u.id}`);
    assert.equal(can(admin, a, orphan), true, `${a} as admin`);
    assert.equal(can(null, a, orphan), false);
  }
  assert.equal(can(other, "task:view", orphan), true);
});

test("anonymous can do nothing", () => {
  for (const a of ACTIONS) assert.equal(can(null, a, task), false, a);
});

test("capabilities", () => {
  assert.deepEqual(capabilities(owner, task), { edit: true, delete: true, manageCollaborators: true });
  assert.deepEqual(capabilities(collab, task), { edit: true, delete: false, manageCollaborators: false });
  assert.deepEqual(capabilities(other, task), { edit: false, delete: false, manageCollaborators: false });
  assert.deepEqual(capabilities(admin, orphan), { edit: true, delete: true, manageCollaborators: true });
  assert.deepEqual(capabilities(owner, orphan), { edit: false, delete: false, manageCollaborators: false });
});
