"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AREA_LABEL, PRIORITIES, type Area, type Category } from "@/lib/types";
import { api, getName, setName } from "@/lib/ui";

export function TaskForm({ categories, defaultSlug }: { categories: Category[]; defaultSlug?: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState(categories.find((c) => c.slug === defaultSlug)?.id ?? "");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState("normal");
  const [notes, setNotes] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [me, setMe] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setMe(getName()), []);

  const addStep = () => { const s = draft.trim(); if (s) { setSteps([...steps, s]); setDraft(""); } };
  const areas = (["high_performance", "pathway", "governance"] as Area[]).map((a) => ({ a, items: categories.filter((c) => c.area === a) }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setErr("Please give the task a title."); return; }
    setBusy(true); setErr("");
    try {
      setName(me);
      const all = draft.trim() ? [...steps, draft.trim()] : steps;
      const t = await api("/api/tasks", "POST", { title, category_id: cat || null, assignee, due_date: due || null, priority, notes, steps: all, created_by: me });
      router.push(`/tasks/${t.id}`); router.refresh();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault(); }}>
      <Link href="/" className="back">&larr; All tasks</Link>
      <h1>New task</h1>
      <div className="card">
        <div className="field">
          <label className="f" htmlFor="title">What needs doing?</label>
          <input id="title" className="in" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Book venue for U12 trials" autoFocus maxLength={200} />
        </div>
        <div className="grid2">
          <div className="field">
            <label className="f" htmlFor="cat">Group</label>
            <select id="cat" className="in" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">No group</option>
              {areas.map(({ a, items }) => (
                <optgroup key={a} label={AREA_LABEL[a]}>{items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="f" htmlFor="who">Who is doing it? <span className="help">(optional)</span></label>
            <input id="who" className="in" value={assignee} onChange={(e) => setAssignee(e.target.value)} maxLength={100} />
          </div>
          <div className="field">
            <label className="f" htmlFor="due">Due date <span className="help">(optional)</span></label>
            <input id="due" type="date" className="in" value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div className="field">
            <label className="f" htmlFor="pri">Priority</label>
            <select id="pri" className="in" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {PRIORITIES.map((p) => <option key={p.v} value={p.v}>{p.label}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="f" htmlFor="notes">Notes <span className="help">(optional)</span></label>
          <textarea id="notes" className="in" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
        </div>
      </div>

      <div className="card">
        <label className="f" htmlFor="step">Steps <span className="help">(optional. You can add more later.)</span></label>
        {steps.length > 0 && (
          <ul className="steps">
            {steps.map((s, i) => (
              <li key={i} className="step"><span className="t">{i + 1}. {s}</span><button type="button" className="x" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>×</button></li>
            ))}
          </ul>
        )}
        <div className="inline">
          <input id="step" className="in" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a step, then press Enter" maxLength={200}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addStep(); } }} />
          <button type="button" className="btn" onClick={addStep}>Add</button>
        </div>
      </div>

      <div className="card">
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="f" htmlFor="me">Your name <span className="help">(so the team knows who added it. Remembered on this device.)</span></label>
          <input id="me" className="in" value={me} onChange={(e) => setMe(e.target.value)} maxLength={100} autoComplete="off" />
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      <div className="inline">
        <button className="btn primary" disabled={busy} type="submit">{busy ? "Saving..." : "Create task"}</button>
        <Link href="/" className="btn">Cancel</Link>
      </div>
    </form>
  );
}
