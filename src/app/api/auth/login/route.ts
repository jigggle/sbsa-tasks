import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { verifyPassword } from "@/lib/auth/password";
import { badRequest, clientIp, forbid, readJson, sameOrigin, startSession, toSessionUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
const BAD = "Wrong username or password";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbid("Bad origin");
  const b = await readJson(req);
  const login = typeof b?.login === "string" ? b.login.trim().toLowerCase().slice(0, 200) : "";
  const password = typeof b?.password === "string" ? b.password.slice(0, 500) : "";
  if (!login || !password) return badRequest("Enter your username and password");

  const lim = store.accounts.limiter;
  const keys = [`u:${login}`, `ip:${clientIp(req)}`];
  for (const k of keys) {
    const s = await lim.check(k);
    if (s.locked) {
      return NextResponse.json({ error: "Too many attempts. Try again later.", retryAfterSec: s.retryAfterSec }, { status: 429, headers: { "Retry-After": String(s.retryAfterSec) } });
    }
  }
  const acc = await store.accounts.findByLogin(login);
  const ok = await verifyPassword(password, acc?.password_hash ?? null);
  if (!acc || !ok || acc.disabled) {
    for (const k of keys) await lim.fail(k);
    return NextResponse.json({ error: BAD }, { status: 401 });
  }
  await lim.reset(keys[0]);
  const res = NextResponse.json({ user: toSessionUser(acc) });
  startSession(res, acc);
  return res;
}
