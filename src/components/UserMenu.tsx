"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { SessionUser } from "@/lib/types";
import { api } from "@/lib/ui";
import { Avatar } from "./Avatar";

export function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const full = !user.must_change_password;

  const items = () => Array.from(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  function key(e: React.KeyboardEvent) {
    const list = items(); const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  }
  function btnKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); }
  }
  async function out() {
    setBusy(true);
    try { await api("/api/auth/logout", "POST"); } catch {}
    window.location.assign("/login");
  }
  return (
    <div className="userbar">
      <button ref={btn} type="button" className="who usermenu-btn" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
        aria-label={`Account menu for ${user.display_name}`} onClick={() => setOpen(!open)} onKeyDown={btnKey}>
        <Avatar person={user} size="sm" label={false} /><span className="nm">{user.display_name}</span>
      </button>
      {open && (
        <div ref={box} id={menuId} className="usermenu" role="menu" aria-label="Account" onKeyDown={key}>
          {full && user.role === "admin" && <Link role="menuitem" tabIndex={-1} href="/admin/accounts" className="mi" onClick={() => close(false)}>Admin settings</Link>}
          {full && <Link role="menuitem" tabIndex={-1} href="/profile" className="mi" onClick={() => close(false)}>Edit profile</Link>}
          <button role="menuitem" tabIndex={-1} type="button" className="mi" onClick={out} disabled={busy}>Sign out</button>
        </div>
      )}
    </div>
  );
}
