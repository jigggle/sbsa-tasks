import type { Priority, Status, TaskInput, TaskPatch } from "./types";

const STATUS = ["todo", "doing", "blocked", "done"];
const PRIORITY = ["low", "normal", "high"];
const clean = (s: unknown, max: number) => (typeof s === "string" ? s.trim().slice(0, max) : undefined);

export function parsePatch(b: any): TaskPatch | string {
  if (!b || typeof b !== "object") return "Invalid body";
  const p: TaskPatch = {};
  if ("title" in b) { const t = clean(b.title, 200); if (!t) return "Title is required"; p.title = t; }
  if ("notes" in b) p.notes = clean(b.notes, 5000) ?? "";
  if ("assignee" in b) p.assignee = clean(b.assignee, 100) ?? "";
  if ("created_by" in b) p.created_by = clean(b.created_by, 100) ?? "";
  if ("category_id" in b) p.category_id = b.category_id ? String(b.category_id) : null;
  if ("status" in b) { if (!STATUS.includes(b.status)) return "Bad status"; p.status = b.status as Status; }
  if ("priority" in b) { if (!PRIORITY.includes(b.priority)) return "Bad priority"; p.priority = b.priority as Priority; }
  if ("due_date" in b) {
    if (!b.due_date) p.due_date = null;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(b.due_date)) p.due_date = b.due_date;
    else return "Bad date";
  }
  return p;
}

export function parseInput(b: any): TaskInput | string {
  const p = parsePatch(b);
  if (typeof p === "string") return p;
  if (!p.title) return "Title is required";
  const steps = Array.isArray(b.steps) ? (b.steps.map((s: unknown) => clean(s, 200)).filter(Boolean).slice(0, 50) as string[]) : [];
  return { ...p, title: p.title, steps };
}
