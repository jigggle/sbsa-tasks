import { Pool } from "pg";
import type { Category, Step, Store, TaskDetail, TaskInput, TaskPatch, TaskWithSteps } from "./types";

let pool: Pool | null = null;
function db() {
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3 });
  return pool;
}
const q = <T = any>(sql: string, args: unknown[] = []) => db().query(sql, args).then((r) => r.rows as T[]);

const TASK_COLS = `id, title, notes, category_id, status, priority, to_char(due_date,'YYYY-MM-DD') as due_date, assignee, is_sample, created_by, created_at::text, updated_at::text`;
const STEP_COLS = `id, task_id, title, done, position, created_at::text, done_at::text`;
const EDITABLE = new Set(["title", "notes", "category_id", "status", "priority", "due_date", "assignee", "created_by"]);

async function attach(tasks: any[]): Promise<TaskWithSteps[]> {
  if (!tasks.length) return [];
  const steps = await q<Step>(`select ${STEP_COLS} from task_steps where task_id = any($1) order by position, created_at`, [tasks.map((t) => t.id)]);
  return tasks.map((t) => ({ ...t, steps: steps.filter((s) => s.task_id === t.id) }));
}
async function detail(id: string): Promise<TaskDetail | null> {
  const [t] = await q(`select ${TASK_COLS} from tasks where id = $1`, [id]);
  if (!t) return null;
  const [w] = await attach([t]);
  const events = await q(`select id, task_id, text, at::text from task_events where task_id = $1 order by at`, [id]);
  return { ...w, events };
}
const LBL: Record<string, string> = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };
const ev = (id: string, text: string) => q(`insert into task_events (task_id, text) values ($1,$2)`, [id, text]);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export const pgStore: Store = {
  mode: "database",
  categories: () => q<Category>(`select id, slug, name, area, sort from categories order by sort`),
  async listTasks() { return attach(await q(`select ${TASK_COLS} from tasks order by created_at desc`)); },
  async getTask(id) { return isUuid(id) ? detail(id) : null; },
  async createTask(i: TaskInput) {
    const [t] = await q(
      `insert into tasks (title, notes, category_id, status, priority, due_date, assignee, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
      [i.title, i.notes ?? "", i.category_id ?? null, i.status ?? "todo", i.priority ?? "normal", i.due_date ?? null, i.assignee ?? "", i.created_by ?? ""]);
    for (const [n, s] of (i.steps ?? []).entries()) await q(`insert into task_steps (task_id, title, position) values ($1,$2,$3)`, [t.id, s, n + 1]);
    await ev(t.id, `Task created${i.created_by ? " by " + i.created_by : ""}`);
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
    const by = actor ? ` by ${actor}` : "";
    if (p.status && p.status !== cur.status) await ev(id, `Status changed to ${LBL[p.status]}${by}`);
    if (p.assignee !== undefined && p.assignee !== cur.assignee) await ev(id, `Assigned to ${p.assignee || "nobody"}${by}`);
    return detail(id);
  },
  async removeTask(id) { if (!isUuid(id)) return false; return ((await db().query(`delete from tasks where id = $1`, [id])).rowCount ?? 0) > 0; },
  async addStep(taskId, title) {
    if (!isUuid(taskId)) return null;
    const [t] = await q(`select id from tasks where id = $1`, [taskId]); if (!t) return null;
    const [s] = await q<Step>(`insert into task_steps (task_id, title, position) values ($1,$2,(select coalesce(max(position),0)+1 from task_steps where task_id=$1)) returning ${STEP_COLS}`, [taskId, title]);
    await q(`update tasks set updated_at = now() where id = $1`, [taskId]); await ev(taskId, `Step added: ${title}`);
    return s;
  },
  async updateStep(id, p) {
    if (!isUuid(id)) return null;
    const [cur] = await q<Step>(`select ${STEP_COLS} from task_steps where id = $1`, [id]); if (!cur) return null;
    const [s] = await q<Step>(
      `update task_steps set title = coalesce($2::text, title), done = coalesce($3::boolean, done), done_at = case when $3::boolean is null then done_at when $3::boolean then now() else null end where id = $1 returning ${STEP_COLS}`,
      [id, p.title ?? null, p.done ?? null]);
    if (p.done !== undefined && p.done !== cur.done) await ev(cur.task_id, `Step ${p.done ? "done" : "reopened"}: ${cur.title}`);
    await q(`update tasks set updated_at = now() where id = $1`, [cur.task_id]);
    return s;
  },
  async removeStep(id) { if (!isUuid(id)) return false; return ((await db().query(`delete from task_steps where id = $1`, [id])).rowCount ?? 0) > 0; },
};
