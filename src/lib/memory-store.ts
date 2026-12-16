// Demo store: keeps everything in a JSON file (data/dev-db.json, or DEMO_DB_FILE) so it can run with no database.
// Not for production: on Vercel the disk is temporary.
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { DEMO_ACCOUNTS } from "./auth/demo";
import { hashPasswordSync } from "./auth/password";
import { memoryLimiter } from "./auth/rate-limit";
import { toPublic } from "./types";
import type {
  Account, AccountAdminView, AccountPatch, AccountStore, Category, NewAccount, SessionUser, Step, Store, Task, TaskDetail,
  TaskEvent, TaskInput, TaskPatch, TaskWithSteps,
} from "./types";

type StoredTask = Omit<Task, "owner" | "collaborators">;
interface Collab { task_id: string; account_id: string; added_at: string }
interface Token { id: string; account_id: string; token_hash: string; expires_at: string; used_at: string | null }
interface Db {
  categories: Category[]; tasks: StoredTask[]; steps: Step[]; events: TaskEvent[];
  accounts: Account[]; collaborators: Collab[]; tokens: Token[];
}

const file = () => process.env.DEMO_DB_FILE || (process.env.VERCEL ? "/tmp/dev-db.json" : path.join(process.cwd(), "data", "dev-db.json"));
const LBL: Record<string, string> = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };
const now = () => new Date().toISOString();
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const CATS: [string, string, Category["area"]][] = [
  ["u10", "U10", "high_performance"], ["u12", "U12", "high_performance"], ["u15", "U15", "high_performance"],
  ["u18", "U18", "high_performance"], ["u23", "U23", "high_performance"], ["mens", "Men's", "high_performance"],
  ["grassroots", "Grassroots", "pathway"], ["local", "Local leagues and events", "pathway"],
  ["overseas", "Overseas tournaments and camps", "pathway"], ["meetings", "Meetings (BFA, WBSC, SBSA)", "governance"],
];

function demoAccounts(): Account[] {
  return DEMO_ACCOUNTS.map((a) => ({
    id: randomUUID(), username: a.username, email: null, display_name: a.display_name, role: a.role, group_name: "",
    password_hash: hashPasswordSync(a.password), disabled: false, must_change_password: false, session_version: 0,
    created_at: now(), updated_at: now(),
  }));
}

function seed(): Db {
  const categories = CATS.map(([slug, name, area], i) => ({ id: randomUUID(), slug, name, area, sort: (i + 1) * 10 }));
  const cid = (s: string) => categories.find((c) => c.slug === s)!.id;
  const accounts = demoAccounts();
  const alex = accounts.find((a) => a.username === "demo-alex")!;
  const bea = accounts.find((a) => a.username === "demo-bea")!;
  const db: Db = { categories, tasks: [], steps: [], events: [], accounts, collaborators: [], tokens: [] };
  const add = (title: string, slug: string, status: Task["status"], priority: Task["priority"], due: string | null, assignee: string, steps: [string, boolean][]) => {
    const t: StoredTask = { id: randomUUID(), title, notes: "Example task. Delete me.", category_id: cid(slug), status, priority, due_date: due, assignee, is_sample: true, created_by: alex.display_name, created_at: now(), updated_at: now(), owner_id: alex.id };
    db.tasks.push(t);
    steps.forEach(([s, d], i) => db.steps.push({ id: randomUUID(), task_id: t.id, title: s, done: d, position: i + 1, created_at: now(), done_at: d ? now() : null }));
    return t;
  };
  const first = add("[Sample] Confirm U15 squad for the regional tournament", "u15", "doing", "high", inDays(14), "Coach A", [["Finalise trial results", true], ["Send squad list to parents", false], ["Book flights", false]]);
  db.collaborators.push({ task_id: first.id, account_id: bea.id, added_at: now() });
  add("[Sample] Prepare papers for the next BFA meeting", "meetings", "todo", "normal", inDays(30), "Staff B", []);
  add("[Sample] Run a school clinic for new players", "grassroots", "todo", "low", null, "", [["Pick a school", false], ["Plan the session", false]]);
  return db;
}

function save(d: Db) { const f = file(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 1)); }
function load(): Db {
  let d: Db;
  try { d = JSON.parse(fs.readFileSync(file(), "utf8")); } catch { d = seed(); save(d); return d; }
  // Upgrade a file written before accounts existed.
  if (!d.accounts) {
    d.accounts = demoAccounts(); d.collaborators ??= []; d.tokens ??= [];
    const alex = d.accounts.find((a) => a.username === "demo-alex")!;
    for (const t of d.tasks) t.owner_id = t.is_sample ? alex.id : null;
    save(d);
  }
  d.collaborators ??= []; d.tokens ??= [];
  return d;
}

const pub = (d: Db, id: string | null) => { const a = id ? d.accounts.find((x) => x.id === id) : null; return a ? toPublic(a) : null; };
const collabsOf = (d: Db, taskId: string) =>
  d.collaborators.filter((c) => c.task_id === taskId).map((c) => pub(d, c.account_id)).filter((x): x is NonNullable<typeof x> => !!x);
const hydrate = (d: Db, t: StoredTask): Task => ({ ...t, owner: pub(d, t.owner_id), collaborators: collabsOf(d, t.id) });
const withSteps = (d: Db, t: StoredTask): TaskWithSteps => ({ ...hydrate(d, t), steps: d.steps.filter((s) => s.task_id === t.id).sort((a, b) => a.position - b.position) });
const detail = (d: Db, t: StoredTask): TaskDetail => ({ ...withSteps(d, t), events: d.events.filter((e) => e.task_id === t.id).sort((a, b) => a.at.localeCompare(b.at)) });
const ev = (d: Db, task_id: string, text: string, actor?: SessionUser) => d.events.push({ id: randomUUID(), task_id, text, at: now(), actor_id: actor?.id ?? null });
const by = (a?: SessionUser) => (a ? ` by ${a.display_name}` : "");
const nameOf = (d: Db, id: string) => d.accounts.find((a) => a.id === id)?.display_name ?? "someone";
const validIds = (d: Db, ids: string[], ownerId: string | null) =>
  [...new Set(ids)].filter((id) => id !== ownerId && d.accounts.some((a) => a.id === id && !a.disabled));

const view = (a: Account): AccountAdminView => { const { password_hash, ...rest } = a; return { ...rest, has_password: !!password_hash }; };

const accounts: AccountStore = {
  limiter: memoryLimiter,
  async findByLogin(login) {
    const l = login.trim().toLowerCase(); if (!l) return null;
    return load().accounts.find((a) => a.username.toLowerCase() === l || (a.email && a.email.toLowerCase() === l)) ?? null;
  },
  async getAccount(id) { return load().accounts.find((a) => a.id === id) ?? null; },
  async listAccounts() { return load().accounts.map(view).sort((a, b) => a.display_name.localeCompare(b.display_name)); },
  async createAccount(i: NewAccount) {
    const d = load();
    const un = i.username.trim(), em = i.email ? i.email.trim() : null;
    if (d.accounts.some((a) => a.username.toLowerCase() === un.toLowerCase())) throw new Error("Username already in use");
    if (em && d.accounts.some((a) => a.email && a.email.toLowerCase() === em.toLowerCase())) throw new Error("Email already in use");
    const a: Account = {
      id: randomUUID(), username: un, email: em, display_name: i.display_name, role: i.role ?? "member", group_name: i.group_name ?? "",
      password_hash: i.password_hash ?? null, disabled: false, must_change_password: i.must_change_password ?? false, session_version: 0,
      created_at: now(), updated_at: now(),
    };
    d.accounts.push(a); save(d); return a;
  },
  async updateAccount(id, p: AccountPatch) {
    const d = load(); const a = d.accounts.find((x) => x.id === id); if (!a) return null;
    if (p.email !== undefined) {
      const em = p.email ? p.email.trim() : null;
      if (em && d.accounts.some((x) => x.id !== id && x.email && x.email.toLowerCase() === em.toLowerCase())) throw new Error("Email already in use");
      a.email = em;
    }
    if (p.display_name !== undefined) a.display_name = p.display_name;
    if (p.role !== undefined) a.role = p.role;
    if (p.group_name !== undefined) a.group_name = p.group_name;
    if (p.disabled !== undefined) { a.disabled = p.disabled; if (p.disabled) a.session_version++; }
    a.updated_at = now(); save(d); return a;
  },
  async setPassword(id, hash, mustChange) {
    const d = load(); const a = d.accounts.find((x) => x.id === id); if (!a) return;
    a.password_hash = hash; a.must_change_password = mustChange; a.updated_at = now(); save(d);
  },
  async bumpSessionVersion(id) {
    const d = load(); const a = d.accounts.find((x) => x.id === id); if (!a) return 0;
    a.session_version++; a.updated_at = now(); save(d); return a.session_version;
  },
  async createPasswordToken(id, ttlHours) {
    const d = load(); const raw = randomBytes(32).toString("base64url");
    d.tokens.push({ id: randomUUID(), account_id: id, token_hash: sha(raw), expires_at: new Date(Date.now() + ttlHours * 36e5).toISOString(), used_at: null });
    save(d); return raw;
  },
  async consumePasswordToken(raw) {
    const d = load(); const h = sha(raw);
    const t = d.tokens.find((x) => x.token_hash === h && !x.used_at && x.expires_at > now());
    if (!t) return null;
    t.used_at = now(); save(d); return t.account_id;
  },
};

export const memoryStore: Store = {
  mode: "demo",
  accounts,
  async categories() { return load().categories.sort((a, b) => a.sort - b.sort); },
  async listTasks() { const d = load(); return d.tasks.map((t) => withSteps(d, t)).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async getTask(id) { const d = load(); const t = d.tasks.find((x) => x.id === id); return t ? detail(d, t) : null; },
  async getStepTask(stepId) {
    const d = load(); const s = d.steps.find((x) => x.id === stepId); if (!s) return null;
    const t = d.tasks.find((x) => x.id === s.task_id); return t ? detail(d, t) : null;
  },
  async createTask(i: TaskInput, actor) {
    const d = load();
    const t: StoredTask = { id: randomUUID(), title: i.title, notes: i.notes ?? "", category_id: i.category_id ?? null, status: i.status ?? "todo", priority: i.priority ?? "normal", due_date: i.due_date ?? null, assignee: i.assignee ?? "", is_sample: false, created_by: actor.display_name, created_at: now(), updated_at: now(), owner_id: actor.id };
    d.tasks.push(t);
    (i.steps ?? []).forEach((s, n) => d.steps.push({ id: randomUUID(), task_id: t.id, title: s, done: false, position: n + 1, created_at: now(), done_at: null }));
    for (const id of validIds(d, i.collaborator_ids ?? [], actor.id)) d.collaborators.push({ task_id: t.id, account_id: id, added_at: now() });
    ev(d, t.id, `Task created${by(actor)}`, actor);
    save(d); return detail(d, t);
  },
  async updateTask(id, p: TaskPatch, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === id); if (!t) return null;
    if (p.status && p.status !== t.status) ev(d, id, `Status changed to ${LBL[p.status]}${by(actor)}`, actor);
    if (p.assignee !== undefined && p.assignee !== t.assignee) ev(d, id, `Assigned to ${p.assignee || "nobody"}${by(actor)}`, actor);
    const { title, notes, category_id, status, priority, due_date, assignee } = p;
    Object.assign(t, JSON.parse(JSON.stringify({ title, notes, category_id, status, priority, due_date, assignee })), { updated_at: now() });
    save(d); return detail(d, t);
  },
  async removeTask(id) {
    const d = load(); const n = d.tasks.length;
    d.tasks = d.tasks.filter((t) => t.id !== id); d.steps = d.steps.filter((s) => s.task_id !== id); d.events = d.events.filter((e) => e.task_id !== id);
    d.collaborators = d.collaborators.filter((c) => c.task_id !== id);
    save(d); return d.tasks.length < n;
  },
  async setOwner(taskId, accountId, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    if (!d.accounts.some((a) => a.id === accountId)) return null;
    t.owner_id = accountId; t.updated_at = now();
    d.collaborators = d.collaborators.filter((c) => !(c.task_id === taskId && c.account_id === accountId));
    ev(d, taskId, `Owner changed to ${nameOf(d, accountId)}${by(actor)}`, actor);
    save(d); return detail(d, t);
  },
  async setCollaborators(taskId, ids, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    d.collaborators = d.collaborators.filter((c) => c.task_id !== taskId);
    for (const id of validIds(d, ids, t.owner_id)) d.collaborators.push({ task_id: taskId, account_id: id, added_at: now() });
    t.updated_at = now(); ev(d, taskId, `Collaborators updated${by(actor)}`, actor);
    save(d); return detail(d, t);
  },
  async addCollaborator(taskId, accountId, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    if (!d.accounts.some((a) => a.id === accountId && !a.disabled)) return null;
    if (accountId !== t.owner_id && !d.collaborators.some((c) => c.task_id === taskId && c.account_id === accountId)) {
      d.collaborators.push({ task_id: taskId, account_id: accountId, added_at: now() });
      t.updated_at = now(); ev(d, taskId, `${nameOf(d, accountId)} added as collaborator${by(actor)}`, actor);
      save(d);
    }
    return detail(d, t);
  },
  async removeCollaborator(taskId, accountId, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    const n = d.collaborators.length;
    d.collaborators = d.collaborators.filter((c) => !(c.task_id === taskId && c.account_id === accountId));
    if (d.collaborators.length < n) { t.updated_at = now(); ev(d, taskId, `${nameOf(d, accountId)} removed as collaborator${by(actor)}`, actor); save(d); }
    return detail(d, t);
  },
  async addStep(taskId, title, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    const pos = Math.max(0, ...d.steps.filter((s) => s.task_id === taskId).map((s) => s.position)) + 1;
    const s: Step = { id: randomUUID(), task_id: taskId, title, done: false, position: pos, created_at: now(), done_at: null };
    d.steps.push(s); t.updated_at = now(); ev(d, taskId, `Step added: ${title}${by(actor)}`, actor); save(d); return s;
  },
  async updateStep(id, p, actor) {
    const d = load(); const s = d.steps.find((x) => x.id === id); if (!s) return null;
    if (p.title !== undefined) s.title = p.title;
    if (p.done !== undefined && p.done !== s.done) { s.done = p.done; s.done_at = p.done ? now() : null; ev(d, s.task_id, `Step ${p.done ? "done" : "reopened"}: ${s.title}${by(actor)}`, actor); }
    const t = d.tasks.find((x) => x.id === s.task_id); if (t) t.updated_at = now();
    save(d); return s;
  },
  async reorderSteps(taskId, ids, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    const mine = d.steps.filter((s) => s.task_id === taskId);
    if (ids.length !== mine.length || new Set(ids).size !== ids.length || !ids.every((i) => mine.some((s) => s.id === i))) return null;
    ids.forEach((i, n) => { mine.find((x) => x.id === i)!.position = n; });
    t.updated_at = now(); ev(d, taskId, `Reordered steps${by(actor)}`, actor); save(d);
    return [...mine].sort((a, b) => a.position - b.position);
  },
  async removeStep(id) {
    const d = load(); const n = d.steps.length; d.steps = d.steps.filter((s) => s.id !== id); save(d); return d.steps.length < n;
  },
};
