import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/auth/password";
import { getCurrentUser } from "@/lib/auth/current-user";
import { badRequest, clientIp, forbid, json, readJson, sameOrigin, startSession, unauthorized } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

// Change password while signed in ({current,next}) or from an emailed/handed-out link ({token,next}).
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbid("Bad origin");
  const b = await readJson(req);
  const next = typeof b?.next === "string" ? b.next : "";
  const weak = validatePasswordStrength(next);
  if (weak) return badRequest(weak);

  let accountId: string | null = null;
  if (typeof b?.token === "string" && b.token) {
    const lim = store.accounts.limiter;
    const key = `ip:${clientIp(req)}`;
    const s = await lim.check(key);
    if (s.locked) return json({ error: "Too many attempts. Try again later.", retryAfterSec: s.retryAfterSec }, 429);
    accountId = await store.accounts.consumePasswordToken(b.token);
    if (!accountId) { await lim.fail(key); return badRequest("This link is not valid or has expired"); }
  } else {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const acc = await store.accounts.getAccount(user.id);
    const current = typeof b?.current === "string" ? b.current.slice(0, 500) : "";
    // Failed current-password attempts use the same limiter as login (per username and per IP).
    const lim = store.accounts.limiter;
    const keys = [`u:${user.username.toLowerCase()}`, `ip:${clientIp(req)}`];
    for (const k of keys) {
      const s = await lim.check(k);
      if (s.locked) return NextResponse.json({ error: "Too many attempts. Try again later.", retryAfterSec: s.retryAfterSec }, { status: 429, headers: { "Retry-After": String(s.retryAfterSec) } });
    }
    if (!acc || !(await verifyPassword(current, acc.password_hash))) {
      for (const k of keys) await lim.fail(k);
      return json({ error: "Current password is wrong" }, 403);
    }
    await lim.reset(keys[0]);
    accountId = acc.id;
  }
  await store.accounts.setPassword(accountId, await hashPassword(next), false);
  await store.accounts.bumpSessionVersion(accountId);
  const acc = await store.accounts.getAccount(accountId);
  if (!acc || acc.disabled) return unauthorized();
  const res = NextResponse.json({ ok: true });
  startSession(res, acc);
  return res;
}
