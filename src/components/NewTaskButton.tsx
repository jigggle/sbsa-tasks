"use client";
// The one "+ New task" button per screen (header). Hidden on the new task screen; on a group page it pre-selects that group.
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NewTaskButton() {
  const p = usePathname() ?? "/";
  if (p.startsWith("/tasks/new")) return null;
  const slug = p.startsWith("/c/") ? p.split("/")[2] : "";
  return (
    <Link href={`/tasks/new${slug ? `?c=${slug}` : ""}`} className="btn primary add">
      <span>+ New<span className="long"> task</span></span>
    </Link>
  );
}
