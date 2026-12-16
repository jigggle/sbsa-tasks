"use client";
// The one "+ New task" entry point per screen: a floating round "+" at every width (see globals.css).
// Hidden on the new task screen; on a group page it pre-selects that group.
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NewTaskButton() {
  const p = usePathname() ?? "/";
  if (p.startsWith("/tasks/new") || p.startsWith("/login") || p.startsWith("/setup") || p.startsWith("/set-password")) return null;
  const slug = p.startsWith("/c/") ? p.split("/")[2] : "";
  const href = `/tasks/new${slug ? `?c=${slug}` : ""}`;
  return (
    <Link href={href} className="fab" aria-label="New task">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" /></svg>
      <span className="fab-tip" aria-hidden="true">New task</span>
    </Link>
  );
}
