import type { TaskWithSteps } from "./types";

export const todayStr = () => new Date().toISOString().slice(0, 10);

export function fmtDate(d: string | null) {
  if (!d) return "";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function isOverdue(t: { due_date: string | null; status: string }) {
  return !!t.due_date && t.status !== "done" && t.due_date < todayStr();
}

const PRI = { high: 0, normal: 1, low: 2 } as const;
export function sortTasks(a: TaskWithSteps, b: TaskWithSteps) {
  if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date < b.due_date ? -1 : 1;
  if (!!a.due_date !== !!b.due_date) return a.due_date ? -1 : 1;
  if (PRI[a.priority] !== PRI[b.priority]) return PRI[a.priority] - PRI[b.priority];
  return b.created_at.localeCompare(a.created_at);
}

export const getName = () => (typeof window === "undefined" ? "" : localStorage.getItem("sbsa-name") ?? "");
export const setName = (n: string) => { try { localStorage.setItem("sbsa-name", n.trim().slice(0, 100)); } catch {} };

export async function api(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Something went wrong");
  return j;
}
