import { NextResponse } from "next/server";
import { AuthError, getCurrentUser } from "./auth/current-user";
import { SESSION_COOKIE, clearCookieOptions, newSessionToken, sessionCookieOptions } from "./auth/session";
import { toSessionUser } from "./types";
import type { Account, AccountAdminView, SessionUser } from "./types";

export { toSessionUser };

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const unauthorized = () => json({ error: "Please sign in" }, 401);
export const forbid = (msg = "You can't change this task") => json({ error: msg }, 403);
export const notFound = () => json({ error: "Not found" }, 404);
export const badRequest = (msg: string) => json({ error: msg }, 400);

/** True when a mutating request comes from this site (Origin host matches Host). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (tests, scripts) send no Origin
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Signs a fresh session for the account and attaches the cookie to the response. */
export function startSession(res: NextResponse, a: Account | AccountAdminView) {
  res.cookies.set(SESSION_COOKIE, newSessionToken(a.id, a.session_version), sessionCookieOptions());
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", clearCookieOptions());
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

export async function readJson(req: Request): Promise<any | null> {
  return req.json().catch(() => null);
}

type Handler<C> = (req: Request, ctx: C, user: SessionUser) => Promise<Response> | Response;

/** Wraps a route: origin check on writes, requires a signed-in user, maps AuthError. */
export function withUser<C = any>(handler: Handler<C>, opts: { admin?: boolean } = {}) {
  return async (req: Request, ctx: C): Promise<Response> => {
    if (req.method !== "GET" && req.method !== "HEAD" && !sameOrigin(req)) return forbid("Bad origin");
    try {
      const user = await getCurrentUser();
      if (!user) return unauthorized();
      if (opts.admin && user.role !== "admin") return forbid("Admins only");
      return await handler(req, ctx, user);
    } catch (e) {
      if (e instanceof AuthError) return e.status === 403 ? forbid() : unauthorized();
      throw e;
    }
  };
}

export const withAdmin = <C = any>(handler: Handler<C>) => withUser<C>(handler, { admin: true });

export function taskAccess(t: { owner_id: string | null; collaborators: { id: string }[] }) {
  return { owner_id: t.owner_id, collaborator_ids: t.collaborators.map((c) => c.id) };
}

/** Account fields safe to send to an admin (never the hash). */
export function adminView(a: Account | AccountAdminView): AccountAdminView {
  const { password_hash, ...rest } = a as Account;
  return { ...rest, has_password: "has_password" in a ? !!(a as AccountAdminView).has_password : !!password_hash };
}

export const setPasswordUrl = (token: string) => `/set-password?token=${token}`;
