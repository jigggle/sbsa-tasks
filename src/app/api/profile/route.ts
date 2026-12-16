import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { badRequest, json, readJson, startSession, toSessionUser, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const view = (a: { email: string | null; username: string; display_name: string }) => ({ username: a.username, display_name: a.display_name, email: a.email });

export const GET = withUser(async (_req, _ctx, user) => {
  const a = await store.accounts.getAccount(user.id);
  return a ? json({ profile: view(a) }) : json({ error: "Not found" }, 404);
});

// Edits only the signed-in user's own display name and email. Any id/role/username/disabled in the body is ignored.
export const PATCH = withUser(async (req, _ctx, user) => {
  const b = await readJson(req);
  if (!b || typeof b !== "object") return badRequest("Invalid request");
  const patch: { display_name?: string; email?: string | null } = {};
  if (b.display_name !== undefined) {
    const n = typeof b.display_name === "string" ? b.display_name.trim() : "";
    if (!n) return badRequest("Name is required");
    if (n.length > 100) return badRequest("Name is too long (100 characters at most)");
    patch.display_name = n;
  }
  if (b.email !== undefined) {
    const e = b.email === null ? "" : typeof b.email === "string" ? b.email.trim() : null;
    if (e === null) return badRequest("Email looks wrong");
    if (e && (e.length > 254 || !EMAIL.test(e))) return badRequest("Email looks wrong");
    patch.email = e || null;
  }
  let acc;
  try {
    acc = await store.accounts.updateAccount(user.id, patch);
  } catch (e) {
    if (/email already/i.test((e as Error).message)) return json({ error: "That email is already used" }, 409);
    throw e;
  }
  if (!acc) return json({ error: "Not found" }, 404);
  return NextResponse.json({ user: toSessionUser(acc), profile: view(acc) });
});
