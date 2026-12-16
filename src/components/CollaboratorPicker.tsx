"use client";
import { useEffect, useId, useMemo, useState } from "react";
import type { AccountPublic } from "@/lib/types";
import { api } from "@/lib/ui";
import { Avatar } from "./Avatar";

// Search-and-select people. Chips for the chosen ones. Controlled: parent decides what add/remove do (local state or API).
export function CollaboratorPicker({
  value, onAdd, onRemove, excludeIds = [], disabled = false, label = "Add people", canRemove,
}: {
  value: AccountPublic[]; onAdd: (a: AccountPublic) => void | Promise<void>; onRemove: (a: AccountPublic) => void | Promise<void>;
  excludeIds?: string[]; disabled?: boolean; label?: string; canRemove?: (a: AccountPublic) => boolean;
}) {
  const [all, setAll] = useState<AccountPublic[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const id = useId();

  useEffect(() => {
    if (disabled || all) return;
    api("/api/accounts", "GET").then(setAll).catch((e) => setErr((e as Error).message));
  }, [disabled, all]);

  const options = useMemo(() => {
    const taken = new Set([...value.map((v) => v.id), ...excludeIds]);
    const n = q.trim().toLowerCase();
    return (all ?? []).filter((a) => !taken.has(a.id) && (!n || a.display_name.toLowerCase().includes(n))).slice(0, 8);
  }, [all, value, excludeIds, q]);

  return (
    <div className="picker">
      {value.length > 0 && (
        <ul className="chipset" aria-label="People on this task">
          {value.map((p) => (
            <li key={p.id} className="pchip">
              <Avatar person={p} size="sm" label={false} />
              <span>{p.display_name}</span>
              {!disabled && (!canRemove || canRemove(p)) && (
                <button type="button" className="x" aria-label={`Remove ${p.display_name}`} onClick={() => onRemove(p)}>×</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <div className="pfind">
          <label className="f" htmlFor={id}>{label}</label>
          <input id={id} className="in" type="search" autoComplete="off" placeholder="Start typing a name" value={q}
            onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)} aria-controls={`${id}-l`} aria-expanded={open} />
          {open && (
            <ul id={`${id}-l`} className="popts" aria-label="Matching people">
              {options.length === 0 && <li className="help pnone">{all ? "No one else to add" : "Loading..."}</li>}
              {options.map((a) => (
                <li key={a.id}>
                  <button type="button" className="popt" onMouseDown={(e) => e.preventDefault()} onClick={() => { onAdd(a); setQ(""); }}>
                    <Avatar person={a} size="sm" label={false} /> {a.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
