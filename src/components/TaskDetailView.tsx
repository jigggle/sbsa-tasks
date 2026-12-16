"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AREA_LABEL, PRIORITIES, STATUSES, type Area, type Category, type TaskDetail } from "@/lib/types";
import { api, getName, setName } from "@/lib/ui";

export function TaskDetailView({ task, categories }: { task: TaskDetail; categories: Category[] }) {
  const router = useRouter();
  const [f, setF] = useState({ title: task.title, notes: task.notes, assignee: task.assignee, due: task.due_date ?? "", cat: task.category_id ?? "", priority: task.priority });
  const [draft, setDraft] = useState("");
  const [me, setMe] = useState("");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => setMe(getName()), []);
  useEffect(() => setF({ title: task.title, notes: task.notes, assignee: task.assignee, due: task.due_date ?? "", cat: task.category_id ?? "", priority: task.priority }), [task]);

  async function run(fn: () => Promise<unknown>, msg = "") {
    setErr("");
    try { await fn(); setSaved(msg); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  const patch = (p: Record<string, unknown>, msg = "Saved") => run(() => api(`/api/tasks/${task.id}`, "PATCH", { ...p, actor: me || getName() }), msg);
  const addStep = async () => {
    const t = draft.trim(); if (!t) return;
    setDraft("");
    await run(() => api(`/api/tasks/${task.id}/steps`, "POST", { title: t }), "Step added");
  };
  const done = task.steps.filter((s) => s.done).length;
  const pct = task.steps.length ? Math.round((done / task.steps.length) * 100) : 0;
  const areas = (["high_performance", "pathway", "governance"] as Area[]).map((a) => ({ a, items: categories.filter((c) => c.area === a) }));
  const cat = categories.find((c) => c.id === task.category_id);

  return (
    <div>
      <Link href={cat ? `/c/${cat.slug}` : "/"} className="back">&larr; {cat ? cat.name : "All tasks"}</Link>
      <div className="card">
        {task.is_sample && <p style={{ margin: "0 0 8px" }}><span className="pill dark">Sample task</span> <span className="help">Example only. Delete it when you are ready.</span></p>}
        <div className="field">
          <label className="f" htmlFor="t">Task</label>
          <input id="t" className="in" style={{ fontWeight: 700, fontSize: 18 }} value={f.title} maxLength={200}
            onChange={(e) => setF({ ...f, title: e.target.value })}
            onBlur={() => { if (!f.title.trim()) setF({ ...f, title: task.title }); else if (f.title.trim() !== task.title) patch({ title: f.title }); }} />
        </div>
        <div className="field">
          <span className="f">Status</span>
          <div className="statusrow" role="group" aria-label="Status">
            {STATUSES.map((s) => (
              <button key={s.v} type="button" className={task.status === s.v ? "on" : ""} aria-pressed={task.status === s.v} onClick={() => task.status !== s.v && patch({ status: s.v }, "Status updated")}>{s.label}</button>
            ))}
          </div>
        </div>
        <div className="grid2">
          <div className="field">
            <label className="f" htmlFor="cat">Group</label>
            <select id="cat" className="in" value={f.cat} onChange={(e) => { setF({ ...f, cat: e.target.value }); patch({ category_id: e.target.value || null }); }}>
              <option value="">No group</option>
              {areas.map(({ a, items }) => (
                <optgroup key={a} label={AREA_LABEL[a]}>{items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="f" htmlFor="who">Who is doing it?</label>
            <input id="who" className="in" value={f.assignee} maxLength={100} onChange={(e) => setF({ ...f, assignee: e.target.value })}
              onBlur={() => f.assignee.trim() !== task.assignee && patch({ assignee: f.assignee })} />
          </div>
          <div className="field">
            <label className="f" htmlFor="due">Due date</label>
            <input id="due" type="date" className="in" value={f.due} onChange={(e) => { setF({ ...f, due: e.target.value }); patch({ due_date: e.target.value || null }); }} />
          </div>
          <div className="field">
            <label className="f" htmlFor="pri">Priority</label>
            <select id="pri" className="in" value={f.priority} onChange={(e) => { setF({ ...f, priority: e.target.value as typeof f.priority }); patch({ priority: e.target.value }); }}>
              {PRIORITIES.map((p) => <option key={p.v} value={p.v}>{p.label}</option>)}
            </select>
          </div>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="f" htmlFor="notes">Notes</label>
          <textarea id="notes" className="in" value={f.notes} maxLength={5000} onChange={(e) => setF({ ...f, notes: e.target.value })}
            onBlur={() => f.notes.trim() !== task.notes && patch({ notes: f.notes })} />
        </div>
      </div>

      <div className="card">
        <h2 className="sec" style={{ marginTop: 0 }}>Steps {task.steps.length > 0 && `(${done} of ${task.steps.length} done)`}</h2>
        {task.steps.length > 0 && <div className="bartrack" aria-hidden><i style={{ width: `${pct}%` }} /></div>}
        {task.steps.length === 0 && <p className="help" style={{ marginTop: 0 }}>No steps yet. Add the first one below. You can add more any time something new comes up.</p>}
        <ul className="steps">
          {task.steps.map((s) => (
            <li key={s.id} className={`step ${s.done ? "done" : ""}`}>
              <button className={`tick ${s.done ? "on" : ""}`} aria-label={(s.done ? "Mark step not done: " : "Mark step done: ") + s.title} onClick={() => run(() => api(`/api/steps/${s.id}`, "PATCH", { done: !s.done }))}>{s.done ? "✓" : ""}</button>
              <span className="t">{s.title}</span>
              <button className="x" aria-label={`Remove step: ${s.title}`} onClick={() => run(() => api(`/api/steps/${s.id}`, "DELETE"))}>×</button>
            </li>
          ))}
        </ul>
        <div className="inline">
          <input className="in" value={draft} placeholder="Add a step, then press Enter" aria-label="New step" maxLength={200}
            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addStep(); } }} />
          <button className="btn primary" onClick={addStep}>Add</button>
        </div>
      </div>

      <div className="card">
        <label className="f" htmlFor="me">Your name <span className="help">(shown in the history when you make changes)</span></label>
        <input id="me" className="in" value={me} maxLength={100} onChange={(e) => setMe(e.target.value)} onBlur={() => setName(me)} autoComplete="off" />
      </div>

      <div className="card">
        <h2 className="sec" style={{ marginTop: 0 }}>History</h2>
        <ul className="log">
          {[...task.events].reverse().map((e) => <li key={e.id}>{new Date(e.at).toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Singapore" })}: {e.text}</li>)}
          {task.events.length === 0 && <li>No changes yet.</li>}
        </ul>
      </div>

      <div role="status" aria-live="polite" className="help" style={{ minHeight: 20 }}>{saved}</div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn danger" onClick={() => { if (confirm("Remove this task and its steps? This cannot be undone.")) run(async () => { await api(`/api/tasks/${task.id}`, "DELETE"); router.push(cat ? `/c/${cat.slug}` : "/"); }); }}>Remove task</button>
    </div>
  );
}
