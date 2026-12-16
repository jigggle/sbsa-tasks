"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AREA_LABEL, STATUSES, type Category, type TaskWithSteps } from "@/lib/types";
import { api, fmtDate, getName, isOverdue, sortTasks } from "@/lib/ui";

type View = "open" | "done" | "all";

export function TaskList({ categories, tasks, active }: { categories: Category[]; tasks: TaskWithSteps[]; active?: string }) {
  const router = useRouter();
  const [view, setView] = useState<View>("open");
  const [q, setQ] = useState("");
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const activeCat = categories.find((c) => c.slug === active);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks) if (t.status !== "done" && t.category_id) m.set(t.category_id, (m.get(t.category_id) ?? 0) + 1);
    return m;
  }, [tasks]);
  const openTotal = tasks.filter((t) => t.status !== "done").length;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tasks
      .filter((t) => !activeCat || t.category_id === activeCat.id)
      .filter((t) => (view === "open" ? t.status !== "done" : view === "done" ? t.status === "done" : true))
      .filter((t) => !needle || `${t.title} ${t.assignee} ${t.notes}`.toLowerCase().includes(needle))
      .sort(sortTasks);
  }, [tasks, activeCat, view, q]);

  async function toggle(t: TaskWithSteps) {
    await api(`/api/tasks/${t.id}`, "PATCH", { status: t.status === "done" ? "todo" : "done", actor: getName() });
    router.refresh();
  }

  const groups = view === "open"
    ? STATUSES.filter((s) => s.v !== "done").map((s) => ({ label: s.label, items: shown.filter((t) => t.status === s.v) })).filter((g) => g.items.length)
    : [{ label: "", items: shown }];

  let lastArea = "";
  return (
    <>
      <nav className="chips" aria-label="Groups">
        <Link href="/" className={`chip ${!activeCat ? "on" : ""}`}>All<span className="n">{openTotal}</span></Link>
        {categories.map((c) => {
          const gap = lastArea && lastArea !== c.area;
          lastArea = c.area;
          return (
            <span key={c.id} style={{ display: "contents" }}>
              {gap && <span className="chip-gap" aria-hidden />}
              <Link href={`/c/${c.slug}`} className={`chip ${activeCat?.id === c.id ? "on" : ""}`} title={AREA_LABEL[c.area]}>
                {c.name}<span className="n">{counts.get(c.id) ?? 0}</span>
              </Link>
            </span>
          );
        })}
      </nav>

      <h1>{activeCat ? activeCat.name : "All tasks"}</h1>

      <div className="bar">
        <div className="seg" role="group" aria-label="Show">
          {(["open", "done", "all"] as View[]).map((v) => (
            <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)} aria-pressed={view === v}>
              {v === "open" ? "Open" : v === "done" ? "Done" : "All"}
            </button>
          ))}
        </div>
        <input className="search" type="search" placeholder="Search tasks or people" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <Link href={`/tasks/new${activeCat ? `?c=${activeCat.slug}` : ""}`} className="btn primary small">+ New task</Link>
      </div>

      {shown.length === 0 && (
        <div className="empty">
          {q ? "No tasks match your search." : view === "done" ? "Nothing finished yet." : "No open tasks here."}{" "}
          <Link href={`/tasks/new${activeCat ? `?c=${activeCat.slug}` : ""}`} style={{ color: "var(--red-dark)", fontWeight: 700 }}>Add one</Link>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.label || "all"}>
          {g.label && <h2 className="sec">{g.label} ({g.items.length})</h2>}
          <div className="list">
            {g.items.map((t) => {
              const cat = t.category_id ? catById.get(t.category_id) : undefined;
              const done = t.steps.filter((s) => s.done).length;
              return (
                <div key={t.id} className={`row ${t.status === "done" ? "done" : ""}`}>
                  <button className={`tick ${t.status === "done" ? "on" : ""}`} onClick={() => toggle(t)} aria-label={(t.status === "done" ? "Reopen task: " : "Mark task done: ") + t.title} title={t.status === "done" ? "Reopen" : "Mark done"}>
                    {t.status === "done" ? "✓" : ""}
                  </button>
                  <Link href={`/tasks/${t.id}`} className="main">
                    <div className="title">{t.title}</div>
                    <div className="meta">
                      {cat && !activeCat && <span className="pill">{cat.name}</span>}
                      {t.priority === "high" && <span className="pill red">High</span>}
                      {t.assignee && <span>{t.assignee}</span>}
                      {t.due_date && <span className={isOverdue(t) ? "late" : ""}>{isOverdue(t) ? "Overdue: " : "Due "}{fmtDate(t.due_date)}</span>}
                      {t.is_sample && <span className="pill dark">Sample</span>}
                    </div>
                  </Link>
                  {t.steps.length > 0 && <span className="progress">{done}/{t.steps.length} steps</span>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
