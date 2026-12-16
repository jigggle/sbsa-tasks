import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountStore } from "../store";
import { toSessionUser } from "../types";
import type { SessionUser } from "../types";
import { SESSION_COOKIE, verifySession } from "./session";

export type { SessionUser };

export class AuthError extends Error {
  status: number;
  constructor(status = 401, message = "Please sign in") { super(message); this.status = status; }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const p = verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!p) return null;
  const a = await accountStore.getAccount(p.uid);
  if (!a || a.disabled || a.session_version !== p.sv) return null;
  return toSessionUser(a);
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) throw new AuthError(401, "Please sign in");
  return u;
}

export async function requirePageUser(next?: string): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return u;
}

export async function requireAdminPage(): Promise<SessionUser> {
  const u = await requirePageUser("/admin/accounts");
  if (u.role !== "admin") redirect("/");
  return u;
}
