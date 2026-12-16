import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";
import { createPgLimiter } from "./auth/rate-limit";
import { toPublic } from "./types";
import type {
  Account, AccountAdminView, AccountPatch, AccountPublic, AccountStore, Category, NewAccount, SessionUser, Step, Store,
  TaskDetail, TaskInput, TaskPatch, TaskWithSteps,
} from "./types";

let pool: Pool | null = null;
function db() {
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3 });
  return pool;
}
export const pgQuery = <T = any>(sql: string, args: unknown[] = []) => db().query(sql, args).then((r) => r.rows as T[]);
const q = pgQuery;

const TASK_COLS = `id, title, notes, category_id, status, priority, to_char(due_date,'YYYY-MM-DD') as due_date, assignee, is_sample, created_by, created_at::text, updated_at::text, owner_id`;
const STEP_COLS = `id, task_id, title, done, position, created_at::text, done_at::text`;
const ACCOUNT_COLS = `id, username, email, display_name, role, group_name, password_hash, disabled, must_change_password, session_version, created_at::text, updated_at::text`;
const EDITABLE = new Set(["title", "notes", "category_id", "status", "priority", "due_date", "assignee"]);

async function attach(tasks: any[]): Promise<TaskWithSteps[]> {
  if (!tasks.length) return [];
  const ids = tasks.map((t) => t.id);
  const ownerIds = [...new Set(tasks.map((t) => t.owner_id).filter(Boolean))];
  const [steps, collabs, owners] = await Promise.all([
    q<Step>(`select ${STEP_COLS} from task_steps where task_id = any($1) order by position, created_at`, [ids]),
    q<{ task_id: string; id: string; display_name: string }>(
      `select tc.task_id, a.id, a.display_name from task_collaborators tc join accounts a on a.id = tc.account_id where tc.task_id = any($1) order by tc.added_at`, [ids]),
    ownerIds.length ? q<{ id: string; display_name: string }>(`select id, display_name from accounts where id = any($1)`, [ownerIds]) : Promise.resolve([]),
  ]);
  const ownerMap = new Map<string, AccountPublic>(owners.map((o) => [o.id, toPublic(o)]));
  return tasks.map((t) => ({
    ...t,
    owner: t.owner_id ? ownerMap.get(t.owner_id) ?? null : null,
    collaborators: collabs.filter((c) => c.task_id === t.id).map(toPublic),
    steps: steps.filter((s) => s.task_id === t.id),
  }));
}
async function detail(id: string): Promise<TaskDetail | null> {
  const [t] = await q(`select ${TASK_COLS} from tasks where id = $1`, [id]);
  if (!t) return null;
  const [w] = await attach([t]);
  const events = await q(`select id, task_id, text, at::text, actor_id from task_events where task_id = $1 order by at`, [id]);
  return { ...w, events };
}
const LBL: Record<string, string> = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };
const ev = (id: string, text: string, actor?: SessionUser) => q(`insert into task_events (task_id, text, actor_id) values ($1,$2,$3)`, [id, text, actor?.id ?? null]);
const by = (a?: SessionUser) => (a ? ` by ${a.display_name}` : "");
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const touch = (id: string) => q(`update tasks set updated_at = now() where id = $1`, [id]);
const nameOf = async (id: string) => (await q<{ display_name: string }>(`select display_name from accounts where id = $1`, [id]))[0]?.display_name ?? "someone";

async function putCollaborators(taskId: string, ids: string[], ownerId: string | null) {
  const clean = ids.filter(isUuid);
  if (!clean.length) return;
  await q(
    `insert into task_collaborators (task_id, account_id) select $1, id from accounts where id = any($2::uuid[]) and disabled = false and ($3::uuid is null or id <> $3::uuid) on conflict do nothing`,
    [taskId, clean, ownerId]);
}

const accounts: AccountStore = {
  limiter: createPgLimiter(pgQuery),
  async findByLogin(login) {
    const l = login.trim().toLowerCase(); if (!l) return null;
    return (await q<Account>(`select ${ACCOUNT_COLS} from accounts where lower(username) = $1 or lower(email) = $1 limit 1`, [l]))[0] ?? null;
  },
  async getAccount(id) { return isUuid(id) ? (await q<Account>(`select ${ACCOUNT_COLS} from accounts where id = $1`, [id]))[0] ?? null : null; },
  async listAccounts() {
    const rows = await q<Account>(`select ${ACCOUNT_COLS} from accounts order by display_name`);
    return rows.map((a): AccountAdminView => { const { password_hash, ...rest } = a; return { ...rest, has_password: !!password_hash }; });
  },
  async createAccount(i: NewAccount) {
    try {
      const [a] = await q<Account>(
        `insert into accounts (username, email, display_name, role, group_name, password_hash, must_change_password) values ($1,$2,$3,$4,$5,$6,$7) returning ${ACCOUNT_COLS}`,
        [i.username.trim(), i.email ? i.email.trim() : null, i.display_name, i.role ?? "member", i.group_name ?? "", i.password_hash ?? null, i.must_change_password ?? false]);
      return a;
    } catch (e: any) {
      if (e?.code === "23505") throw new Error(/email/i.test(e.constraint ?? "") ? "Email already in use" : "Username already in use");
      throw e;
    }
  },
  async updateAccount(id, p: AccountPatch) {
    if (!isUuid(id)) return null;
    const sets: string[] = []; const args: unknown[] = [id];
    const add = (col: string, v: unknown) => { args.push(v); sets.push(`${col} = $${args.length}`); };
    if (p.display_name !== undefined) add("display_name", p.display_name);
    if (p.role !== undefined) add("role", p.role);
    if (p.group_name !== undefined) add("group_name", p.group_name);
    if (p.email !== undefined) add("email", p.email ? p.email.trim() : null);
    if (p.disabled !== undefined) { add("disabled", p.disabled); if (p.disabled) sets.push("session_version = session_version + 1"); }
    if (!sets.length) return (await q<Account>(`select ${ACCOUNT_COLS} from accounts where id = $1`, [id]))[0] ?? null;
    try {
      return (await q<Account>(`update accounts set ${sets.join(", ")}, updated_at = now() where id = $1 returning ${ACCOUNT_COLS}`, args))[0] ?? null;
    } catch (e: any) {
      if (e?.code === "23505") throw new Error("Email already in use");
      throw e;
    }
  },
  async setPassword(id, hash, mustChange) {
    if (!isUuid(id)) return;
    await q(`update accounts set password_hash = $2, must_change_password = $3, updated_at = now() where id = $1`, [id, hash, mustChange]);
  },
  async bumpSessionVersion(id) {
    if (!isUuid(id)) return 0;
    const [r] = await q<{ session_version: number }>(`update accounts set session_version = session_version + 1, updated_at = now() where id = $1 returning session_version`, [id]);
    return r?.session_version ?? 0;
  },
  async createPasswordToken(id, ttlHours) {
    const raw = randomBytes(32).toString("base64url");
    await q(`insert into password_tokens (account_id, token_hash, expires_at) values ($1,$2, now() + make_interval(hours => $3))`, [id, sha(raw), ttlHours]);
    return raw;
  },
  async consumePasswordToken(raw) {
    const [r] = await q<{ account_id: string }>(
      `update password_tokens set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning account_id`, [sha(raw)]);
    return r?.account_id ?? null;
  },
};

export const pgStore: Store = {
  mode: "database",
  accounts,
  categories: () => q<Category>(`select id, slug, name, area, sort from categories order by sort`),
  async listTasks() { return attach(await q(`select ${TASK_COLS} from tasks order by created_at desc`)); },
  async getTask(id) { return isUuid(id) ? detail(id) : null; },
  async getStepTask(stepId) {
    if (!isUuid(stepId)) return null;
    const [s] = await q<{ task_id: string }>(`select task_id from task_steps where id = $1`, [stepId]);
    return s ? detail(s.task_id) : null;
  },
  async createTask(i: TaskInput, actor) {
    const [t] = await q(
      `insert into tasks (title, notes, category_id, status, priority, due_date, assignee, created_by, owner_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [i.title, i.notes ?? "", i.category_id ?? null, i.status ?? "todo", i.priority ?? "normal", i.due_date ?? null, i.assignee ?? "", actor.display_name, actor.id]);
    for (const [n, s] of (i.steps ?? []).entries()) await q(`insert into task_steps (task_id, title, position) values ($1,$2,$3)`, [t.id, s, n + 1]);
    await putCollaborators(t.id, i.collaborator_ids ?? [], actor.id);
    await ev(t.id, `Task created${by(actor)}`, actor);
    return (await detail(t.id))!;
  },
  async updateTask(id, p: TaskPatch, actor) {
    if (!isUuid(id)) return null;
    const cur = await detail(id); if (!cur) return null;
    const keys = (Object.keys(p) as (keyof TaskPatch)[]).filter((k) => EDITABLE.has(k));
    if (keys.length) {
      const sets = keys.map((k, n) => `${k} = $${n + 2}`).join(", ");
      await q(`update tasks set ${sets}, updated_at = now() where id = $1`, [id, ...keys.map((k) => p[k])]);
    }
    if (p.status && p.status !== cur.status) await ev(id, `Status changed to ${LBL[p.status]}${by(actor)}`, actor);
    if (p.assignee !== undefined && p.assignee !== cur.assignee) await ev(id, `Assigned to ${p.assignee || "nobody"}${by(actor)}`, actor);
    return detail(id);
  },
  async removeTask(id) { if (!isUuid(id)) return false; return ((await db().query(`delete from tasks where id = $1`, [id])).rowCount ?? 0) > 0; },
  async setOwner(taskId, accountId, actor) {
    if (!isUuid(taskId) || !isUuid(accountId)) return null;
    if (!(await q(`select 1 from accounts where id = $1`, [accountId])).length) return null;
    const r = await q(`update tasks set owner_id = $2, updated_at = now() where id = $1 returning id`, [taskId, accountId]);
    if (!r.length) return null;
    await q(`delete from task_collaborators where task_id = $1 and account_id = $2`, [taskId, accountId]);
    await ev(taskId, `Owner changed to ${await nameOf(accountId)}${by(actor)}`, actor);
    return detail(taskId);
  },
  async setCollaborators(taskId, ids, actor) {
    if (!isUuid(taskId)) return null;
    const [t] = await q<{ owner_id: string | null }>(`select owner_id from tasks where id = $1`, [taskId]); if (!t) return null;
    await q(`delete from task_collaborators where task_id = $1`, [taskId]);
    await putCollaborators(taskId, ids, t.owner_id);
    await touch(taskId); await ev(taskId, `Collaborators updated${by(actor)}`, actor);
    return detail(taskId);
  },
  async addCollaborator(taskId, accountId, actor) {
    if (!isUuid(taskId) || !isUuid(accountId)) return null;
    const [t] = await q<{ owner_id: string | null }>(`select owner_id from tasks where id = $1`, [taskId]); if (!t) return null;
    if (!(await q(`select 1 from accounts where id = $1 and disabled = false`, [accountId])).length) return null;
    if (accountId !== t.owner_id) {
      const r = await q(`insert into task_collaborators (task_id, account_id) values ($1,$2) on conflict do nothing returning task_id`, [taskId, accountId]);
      if (r.length) { await touch(taskId); await ev(taskId, `${await nameOf(accountId)} added as collaborator${by(actor)}`, actor); }
    }
    return detail(taskId);
  },
  async removeCollaborator(taskId, accountId, actor) {
    if (!isUuid(taskId) || !isUuid(accountId)) return null;
    if (!(await q(`select 1 from tasks where id = $1`, [taskId])).length) return null;
    const r = await db().query(`delete from task_collaborators where task_id = $1 and account_id = $2`, [taskId, accountId]);
    if ((r.rowCount ?? 0) > 0) { await touch(taskId); await ev(taskId, `${await nameOf(accountId)} removed as collaborator${by(actor)}`, actor); }
    return detail(taskId);
  },
  async addStep(taskId, title, actor) {
    if (!isUuid(taskId)) return null;
    const [t] = await q(`select id from tasks where id = $1`, [taskId]); if (!t) return null;
    const [s] = await q<Step>(`insert into task_steps (task_id, title, position) values ($1,$2,(select coalesce(max(position),0)+1 from task_steps where task_id=$1)) returning ${STEP_COLS}`, [taskId, title]);
    await touch(taskId); await ev(taskId, `Step added: ${title}${by(actor)}`, actor);
    return s;
  },
  async updateStep(id, p, actor) {
    if (!isUuid(id)) return null;
    const [cur] = await q<Step>(`select ${STEP_COLS} from task_steps where id = $1`, [id]); if (!cur) return null;
    const [s] = await q<Step>(
      `update task_steps set title = coalesce($2::text, title), done = coalesce($3::boolean, done), done_at = case when $3::boolean is null then done_at when $3::boolean then now() else null end where id = $1 returning ${STEP_COLS}`,
      [id, p.title ?? null, p.done ?? null]);
    if (p.done !== undefined && p.done !== cur.done) await ev(cur.task_id, `Step ${p.done ? "done" : "reopened"}: ${cur.title}${by(actor)}`, actor);
    await touch(cur.task_id);
    return s;
  },
  async reorderSteps(taskId, ids, actor) {
    if (!isUuid(taskId) || !ids.every(isUuid)) return null;
    const c = await db().connect();
    try {
      await c.query("begin");
      const cur = (await c.query(`select id from task_steps where task_id = $1 for update`, [taskId])).rows.map((r) => r.id as string);
      if (ids.length !== cur.length || new Set(ids).size !== ids.length || !ids.every((i) => cur.includes(i))) { await c.query("rollback"); return null; }
      await c.query(`update task_steps t set position = o.n - 1 from unnest($2::uuid[]) with ordinality as o(id, n) where t.id = o.id and t.task_id = $1`, [taskId, ids]);
      await c.query(`update tasks set updated_at = now() where id = $1`, [taskId]);
      await c.query(`insert into task_events (task_id, text, actor_id) values ($1,$2,$3)`, [taskId, `Reordered steps${by(actor)}`, actor?.id ?? null]);
      await c.query("commit");
    } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
    return q<Step>(`select ${STEP_COLS} from task_steps where task_id = $1 order by position, created_at`, [taskId]);
  },
  async removeStep(id) { if (!isUuid(id)) return false; return ((await db().query(`delete from task_steps where id = $1`, [id])).rowCount ?? 0) > 0; },
};
