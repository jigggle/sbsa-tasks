import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { store } from "@/lib/store";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { badRequest, clientIp, forbid, json, readJson, sameOrigin, startSession } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

function tokenOk(given: unknown): boolean {
  const want = (process.env.ADMIN_SETUP_TOKEN ?? "").trim();
  if (want.length < 16 || typeof given !== "string") return false;
  const a = Buffer.from(given.trim()), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function adminExists() {
  return (await store.accounts.listAccounts()).some((a) => a.role === "admin" && !a.disabled);
}

// Tells the page whether setup can run (no secrets revealed).
export async function GET() {
  return json({ available: !!process.env.ADMIN_SETUP_TOKEN && !(await adminExists()) });
}

// Creates the first admin. Only works while no admin exists and the token matches.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbid("Bad origin");
  if (!process.env.ADMIN_SETUP_TOKEN || (await adminExists())) return json({ error: "Setup is not available" }, 404);

  const lim = store.accounts.limiter;
  const key = `setup:${clientIp(req)}`;
  const s = await lim.check(key);
  if (s.locked) return json({ error: "Too many attempts. Try again later.", retryAfterSec: s.retryAfterSec }, 429);

  const b = await readJson(req);
  if (!tokenOk(b?.token)) { await lim.fail(key); return json({ error: "Setup code is wrong, or shorter than 16 characters in Vercel" }, 403); }

  const username = typeof b?.username === "string" ? b.username.trim().toLowerCase() : "";
  const display_name = typeof b?.display_name === "string" ? b.display_name.trim().slice(0, 100) : "";
  const email = typeof b?.email === "string" && b.email.trim() ? b.email.trim().slice(0, 200) : null;
  const password = typeof b?.password === "string" ? b.password : "";
  if (!/^[a-z0-9._-]{3,50}$/.test(username)) return badRequest("Username: 3 to 50 letters, numbers, . _ -");
  if (!display_name) return badRequest("Name is required");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest("Email looks wrong");
  const weak = validatePasswordStrength(password);
  if (weak) return badRequest(weak);

  const acc = await store.accounts.createAccount({
    username, email, display_name, role: "admin", group_name: "",
    password_hash: await hashPassword(password), must_change_password: false,
  });
  await lim.reset(key);
  const res = NextResponse.json({ ok: true }, { status: 201 });
  startSession(res, acc);
  return res;
}
