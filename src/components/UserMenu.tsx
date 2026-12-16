"use client";
import Link from "next/link";
import { useState } from "react";
import type { SessionUser } from "@/lib/types";
import { api } from "@/lib/ui";
import { Avatar } from "./Avatar";

export function UserMenu({ user }: { user: SessionUser }) {
  const [busy, setBusy] = useState(false);
  async function out() {
    setBusy(true);
    try { await api("/api/auth/logout", "POST"); } catch {}
    window.location.assign("/login");
  }
  return (
    <div className="userbar">
      <span className="who"><Avatar person={user} size="sm" label={false} /><span className="nm">{user.display_name}</span></span>
      {user.role === "admin" && !user.must_change_password && <Link href="/admin/accounts" className="btn small">Admin</Link>}
      <button type="button" className="btn small" onClick={out} disabled={busy}>Sign out</button>
    </div>
  );
}
