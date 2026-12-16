// Demo store: keeps everything in a JSON file (data/dev-db.json) so it can run with no database.
// Not for production: on Vercel the disk is temporary.
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Category, Step, Store, Task, TaskDetail, TaskEvent, TaskInput, TaskPatch, TaskWithSteps } from "./types";

interface Db { categories: Category[]; tasks: Task[]; steps: Step[]; events: TaskEvent[] }
const FILE = process.env.VERCEL ? "/tmp/dev-db.json" : path.join(process.cwd(), "data", "dev-db.json");
const LBL: Record<string, string> = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };
const now = () => new Date().toISOString();
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const CATS: [string, string, Category["area"]][] = [
  ["u10", "U10", "high_performance"], ["u12", "U12", "high_performance"], ["u15", "U15", "high_performance"],
  ["u18", "U18", "high_performance"], ["u23", "U23", "high_performance"], ["mens", "Men's", "high_performance"],
  ["grassroots", "Grassroots", "pathway"], ["local", "Local leagues and events", "pathway"],
  ["overseas", "Overseas tournaments and camps", "pathway"], ["meetings", "Meetings (BFA, WBSC, SBSA)", "governance"],
];

function seed(): Db {
  const categories = CATS.map(([slug, name, area], i) => ({ id: randomUUID(), slug, name, area, sort: (i + 1) * 10 }));
  const cid = (s: string) => categories.find((c) => c.slug === s)!.id;
  const db: Db = { categories, tasks: [], steps: [], events: [] };
  const add = (title: string, slug: string, status: Task["status"], priority: Task["priority"], due: string | null, assignee: string, steps: [string, boolean][]) => {
    const t: Task = { id: randomUUID(), title, notes: "Example task. Delete me.", category_id: cid(slug), status, priority, due_date: due, assignee, is_sample: true, created_by: "", created_at: now(), updated_at: now() };
    db.tasks.push(t);
    steps.forEach(([s, d], i) => db.steps.push({ id: randomUUID(), task_id: t.id, title: s, done: d, position: i + 1, created_at: now(), done_at: d ? now() : null }));
  };
  add("[Sample] Confirm U15 squad for the regional tournament", "u15", "doing", "high", inDays(14), "Coach A", [["Finalise trial results", true], ["Send squad list to parents", false], ["Book flights", false]]);
  add("[Sample] Prepare papers for the next BFA meeting", "meetings", "todo", "normal", inDays(30), "Staff B", []);
  add("[Sample] Run a school clinic for new players", "grassroots", "todo", "low", null, "", [["Pick a school", false], ["Plan the session", false]]);
  return db;
}

function save(d: Db) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 1)); }
function load(): Db {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { const d = seed(); save(d); return d; }
}

const withSteps = (d: Db, t: Task): TaskWithSteps => ({ ...t, steps: d.steps.filter((s) => s.task_id === t.id).sort((a, b) => a.position - b.position) });
const detail = (d: Db, t: Task): TaskDetail => ({ ...withSteps(d, t), events: d.events.filter((e) => e.task_id === t.id).sort((a, b) => a.at.localeCompare(b.at)) });
const ev = (d: Db, task_id: string, text: string) => d.events.push({ id: randomUUID(), task_id, text, at: now() });

export const memoryStore: Store = {
  mode: "demo",
  async categories() { return load().categories.sort((a, b) => a.sort - b.sort); },
  async listTasks() { const d = load(); return d.tasks.map((t) => withSteps(d, t)).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async getTask(id) { const d = load(); const t = d.tasks.find((x) => x.id === id); return t ? detail(d, t) : null; },
  async createTask(i: TaskInput) {
    const d = load();
    const t: Task = { id: randomUUID(), title: i.title, notes: i.notes ?? "", category_id: i.category_id ?? null, status: i.status ?? "todo", priority: i.priority ?? "normal", due_date: i.due_date ?? null, assignee: i.assignee ?? "", is_sample: false, created_by: i.created_by ?? "", created_at: now(), updated_at: now() };
    d.tasks.push(t);
    (i.steps ?? []).forEach((s, n) => d.steps.push({ id: randomUUID(), task_id: t.id, title: s, done: false, position: n + 1, created_at: now(), done_at: null }));
    ev(d, t.id, `Task created${t.created_by ? " by " + t.created_by : ""}`);
    save(d); return detail(d, t);
  },
  async updateTask(id, p: TaskPatch, actor) {
    const d = load(); const t = d.tasks.find((x) => x.id === id); if (!t) return null;
    const by = actor ? ` by ${actor}` : "";
    if (p.status && p.status !== t.status) ev(d, id, `Status changed to ${LBL[p.status]}${by}`);
    if (p.assignee !== undefined && p.assignee !== t.assignee) ev(d, id, `Assigned to ${p.assignee || "nobody"}${by}`);
    Object.assign(t, p, { updated_at: now() }); save(d); return detail(d, t);
  },
  async removeTask(id) {
    const d = load(); const n = d.tasks.length;
    d.tasks = d.tasks.filter((t) => t.id !== id); d.steps = d.steps.filter((s) => s.task_id !== id); d.events = d.events.filter((e) => e.task_id !== id);
    save(d); return d.tasks.length < n;
  },
  async addStep(taskId, title) {
    const d = load(); const t = d.tasks.find((x) => x.id === taskId); if (!t) return null;
    const pos = Math.max(0, ...d.steps.filter((s) => s.task_id === taskId).map((s) => s.position)) + 1;
    const s: Step = { id: randomUUID(), task_id: taskId, title, done: false, position: pos, created_at: now(), done_at: null };
    d.steps.push(s); t.updated_at = now(); ev(d, taskId, `Step added: ${title}`); save(d); return s;
  },
  async updateStep(id, p) {
    const d = load(); const s = d.steps.find((x) => x.id === id); if (!s) return null;
    if (p.title !== undefined) s.title = p.title;
    if (p.done !== undefined && p.done !== s.done) { s.done = p.done; s.done_at = p.done ? now() : null; ev(d, s.task_id, `Step ${p.done ? "done" : "reopened"}: ${s.title}`); }
    const t = d.tasks.find((x) => x.id === s.task_id); if (t) t.updated_at = now();
    save(d); return s;
  },
  async removeStep(id) {
    const d = load(); const n = d.steps.length; d.steps = d.steps.filter((s) => s.id !== id); save(d); return d.steps.length < n;
  },
};
