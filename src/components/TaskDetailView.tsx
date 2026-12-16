"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AREA_LABEL, PRIORITIES, STATUSES, type AccountPublic, type Area, type Category, type TaskDetail } from "@/lib/types";
import { api } from "@/lib/ui";
import { Avatar } from "./Avatar";
import { Check } from "./Check";
import { CollaboratorPicker } from "./CollaboratorPicker";

const FS: React.CSSProperties = { border: 0, padding: 0, margin: 0, minWidth: 0 };
type Can = { edit: boolean; delete: boolean; manageCollaborators: boolean };

export function TaskDetailView({ task, categories, can, me }: { task: TaskDetail; categories: Category[]; can: Can; me: { id: string; role: "admin" | "member" } }) {
  const router = useRouter();
  const [f, setF] = useState({ title: task.title, notes: task.notes, assignee: task.assignee, due: task.due_date ?? "", cat: task.category_id ?? "", priority: task.priority });
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [accounts, setAccounts] = useState<AccountPublic[]>([]);

  useEffect(() => { if (me.role === "admin") api("/api/accounts", "GET").then(setAccounts).catch(() => {}); }, [me.role]);
  useEffect(() => setF({ title: task.title, notes: task.notes, assignee: task.assignee, due: task.due_date ?? "", cat: task.category_id ?? "", priority: task.priority }), [task]);

  async function run(fn: () => Promise<unknown>, msg = "") {
    setErr("");
    try { await fn(); setSaved(msg); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  const patch = (p: Record<string, unknown>, msg = "Saved") => run(() => api(`/api/tasks/${task.id}`, "PATCH", p), msg);
  const addStep = async () => {
    const t = draft.trim(); if (!t) return;
    setDraft("");
    await run(() => api(`/api/tasks/${task.id}/steps`, "POST", { title: t }), "Step added");
  };
  // Local step order so drags and arrow moves feel instant; re-synced from the server data whenever it changes.
  const [steps, setSteps] = useState(task.steps);
  const [dragId, setDragId] = useState("");
  const [announce, setAnnounce] = useState("");
  const stepsRef = useRef(steps); stepsRef.current = steps;
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ id: string; start: typeof task.steps } | null>(null);
  useEffect(() => { if (!drag.current) setSteps(task.steps); }, [task.steps]);

  async function commitOrder(next: typeof task.steps, before: typeof task.steps) {
    if (next.map((s) => s.id).join() === before.map((s) => s.id).join()) return;
    setErr("");
    try {
      await api(`/api/tasks/${task.id}/steps/order`, "PUT", { ids: next.map((s) => s.id) });
      router.refresh();
    } catch {
      setSteps(before);
      setErr("Could not save the new order, so it was put back. Please try again.");
      setAnnounce("Could not save the new order. The steps were put back.");
    }
  }
  function move(id: string, dir: -1 | 1) {
    const i = steps.findIndex((s) => s.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= steps.length) return;
    const next = steps.slice(); [next[i], next[j]] = [next[j], next[i]];
    setSteps(next);
    setAnnounce(`Moved "${steps[i].title}" to position ${j + 1} of ${steps.length}`);
    commitOrder(next, steps);
  }
  function dragStart(e: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, start: steps }; setDragId(id);
  }
  function dragMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current; const ul = listRef.current; if (!d || !ul) return;
    const rows = Array.from(ul.children) as HTMLElement[];
    let target = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    if (target < 0) target = rows.length - 1;
    setSteps((cur) => {
      const from = cur.findIndex((s) => s.id === d.id);
      if (from < 0 || from === target) return cur;
      const next = cur.slice(); const [m] = next.splice(from, 1); next.splice(target, 0, m); return next;
    });
  }
  function dragEnd(e: React.PointerEvent<HTMLButtonElement>, cancel = false) {
    const d = drag.current; if (!d) return;
    drag.current = null; setDragId("");
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    if (cancel) { setSteps(d.start); return; }
    const cur = stepsRef.current, pos = cur.findIndex((s) => s.id === d.id);
    if (pos >= 0 && cur.map((s) => s.id).join() !== d.start.map((s) => s.id).join()) {
      setAnnounce(`Moved "${cur[pos].title}" to position ${pos + 1} of ${cur.length}`);
      commitOrder(cur, d.start);
    }
  }
  const done = task.steps.filter((s) => s.done).length;
  const pct = task.steps.length ? Math.round((done / task.steps.length) * 100) : 0;
  const allDone = task.steps.length > 0 && done === task.steps.length;
  // Celebration: only when the last step is ticked here, not when the page opens already complete.
  const [just, setJust] = useState("");
  const [cheer, setCheer] = useState(0);
  const wasAll = useRef<boolean | null>(null);
  useEffect(() => {
    if (wasAll.current === false && allDone) { setCheer((c) => c + 1); setSaved("All steps done"); }
    wasAll.current = allDone;
  }, [allDone]);
  const areas = (["high_performance", "pathway", "governance"] as Area[]).map((a) => ({ a, items: categories.filter((c) => c.area === a) }));
  const cat = categories.find((c) => c.id === task.category_id);

  return (
    <div>
      <Link href={cat ? `/c/${cat.slug}` : "/"} className="back">&larr; {cat ? cat.name : "All tasks"}</Link>
      {!can.edit && <p className="warn" role="note">You can view this task but not change it. Ask the owner to share it with you.</p>}
      <div className="card">
        {task.is_sample && <p style={{ margin: "0 0 8px" }}><span className="pill dark">Sample task</span> <span className="help">Example only. Delete it when you are ready.</span></p>}
        <fieldset disabled={!can.edit} style={FS}>
          <div className="field">
            <label className="f" htmlFor="t">Task</label>
            <input id="t" className="in vt-hero" style={{ fontWeight: 700, fontSize: 18 }} value={f.title} maxLength={200}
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
        </fieldset>
      </div>

      <div className="card">
        <h2 className="sec" style={{ marginTop: 0 }}>Steps {task.steps.length > 0 && `(${done} of ${task.steps.length} done)`}</h2>
        {task.steps.length > 0 && (
          <div className="barwrap" aria-hidden>
            <div className={`bartrack ${allDone ? "full" : ""}`}><i style={{ width: `${pct}%` }} /></div>
            {cheer > 0 && allDone && <span className="burst" key={cheer}>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</span>}
          </div>
        )}
        {task.steps.length === 0 && <p className="help" style={{ marginTop: 0 }}>No steps yet.{can.edit ? " Add the first one below. You can add more any time something new comes up." : ""}</p>}
        <fieldset disabled={!can.edit} style={FS}>
          <ul className="steps" ref={listRef}>
            {steps.map((s, i) => (
              <li key={s.id} className={`step ${s.done ? "done" : ""} ${dragId === s.id ? "dragging" : ""}`}>
                <button className={`tick ${s.done ? "on" : ""} ${just === s.id ? "pop" : ""}`} aria-label={(s.done ? "Mark step not done: " : "Mark step done: ") + s.title} onClick={() => { setJust(s.done ? "" : s.id); run(() => api(`/api/steps/${s.id}`, "PATCH", { done: !s.done })); }}><Check /></button>
                <span className="t">{s.title}</span>
                {can.edit && steps.length > 1 && (
                  <span className="reorder">
                    <button type="button" className="mv" aria-label={`Move step up: ${s.title}`} disabled={i === 0} onClick={() => move(s.id, -1)}>{"▲"}</button>
                    <button type="button" className="mv" aria-label={`Move step down: ${s.title}`} disabled={i === steps.length - 1} onClick={() => move(s.id, 1)}>{"▼"}</button>
                    <button type="button" className="grip" aria-label={`Drag to reorder: ${s.title}`} title="Drag to reorder"
                      onPointerDown={(e) => dragStart(e, s.id)} onPointerMove={dragMove} onPointerUp={(e) => dragEnd(e)} onPointerCancel={(e) => dragEnd(e, true)}>{"⋮⋮"}</button>
                  </span>
                )}
                <button className="x" aria-label={`Remove step: ${s.title}`} onClick={() => run(() => api(`/api/steps/${s.id}`, "DELETE"))}>×</button>
              </li>
            ))}
          </ul>
          <div className="inline">
            <input className="in" value={draft} placeholder="Add a step, then press Enter" aria-label="New step" maxLength={200}
              onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addStep(); } }} />
            <button className="btn primary" onClick={addStep}>Add</button>
          </div>
        </fieldset>
      </div>

      <div className="card">
        <h2 className="sec" style={{ marginTop: 0 }}>People</h2>
        {task.owner ? (
          <p className="peoplerow"><Avatar person={task.owner} size="md" label={false} /> <span>{task.owner.display_name} <span className="help">(owner)</span></span></p>
        ) : (
          <p className="warn" style={{ marginTop: 0 }}>Created before accounts: admins only. {me.role === "admin" ? "Pick an owner below." : "Ask an admin to assign an owner."}</p>
        )}
        <CollaboratorPicker
          value={task.collaborators}
          disabled={!can.manageCollaborators}
          label="Share with"
          excludeIds={task.owner_id ? [task.owner_id] : []}
          canRemove={(a) => can.manageCollaborators || a.id === me.id}
          onAdd={(a) => run(() => api(`/api/tasks/${task.id}/collaborators`, "POST", { account_id: a.id }), `Shared with ${a.display_name}`)}
          onRemove={(a) => run(() => api(`/api/tasks/${task.id}/collaborators/${a.id}`, "DELETE"), `${a.display_name} removed`)}
        />
        {!can.manageCollaborators && task.collaborators.length === 0 && <p className="help" style={{ marginBottom: 0 }}>Not shared with anyone. Only the owner or an admin can share it.</p>}
        {!can.manageCollaborators && task.collaborators.some((c) => c.id === me.id) && <p className="help" style={{ marginBottom: 0 }}>You can leave this task by removing yourself above.</p>}
        {me.role === "admin" && (
          <div className="field" style={{ marginTop: 14, marginBottom: 0 }}>
            <label className="f" htmlFor="owner">{task.owner ? "Change owner" : "Assign owner"}</label>
            <div className="inline">
              <select id="owner" className="in" value={newOwner} onChange={(e) => setNewOwner(e.target.value)}>
                <option value="">Choose a person</option>
                {accounts.filter((a) => a.id !== task.owner_id).map((a) => <option key={a.id} value={a.id}>{a.display_name}</option>)}
              </select>
              <button type="button" className="btn" disabled={!newOwner} onClick={() => run(async () => { await api(`/api/admin/tasks/${task.id}/owner`, "POST", { account_id: newOwner }); setNewOwner(""); }, "Owner changed")}>Save</button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="sec" style={{ marginTop: 0 }}>History</h2>
        <ul className="log">
          {[...task.events].reverse().map((e) => <li key={e.id}>{new Date(e.at).toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Singapore" })}: {e.text}</li>)}
          {task.events.length === 0 && <li>No changes yet.</li>}
        </ul>
      </div>

      <div role="status" aria-live="polite" className="help" style={{ minHeight: 20 }}>{saved}</div>
      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
      {err && <p className="err" role="alert">{err}</p>}
      {can.delete && (
        <button className="btn danger" onClick={() => { if (confirm("Remove this task and its steps? This cannot be undone.")) run(async () => { await api(`/api/tasks/${task.id}`, "DELETE"); router.push(cat ? `/c/${cat.slug}` : "/"); }); }}>Remove task</button>
      )}
    </div>
  );
}
