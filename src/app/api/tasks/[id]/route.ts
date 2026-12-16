import { store } from "@/lib/store";
import { parsePatch } from "@/lib/validate";
import { can, capabilities } from "@/lib/permissions";
import { badRequest, forbid, json, notFound, readJson, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = withUser<Ctx>(async (_req, { params }, user) => {
  const t = await store.getTask((await params).id);
  return t ? json({ ...t, can: capabilities(user, taskAccess(t)) }) : notFound();
});

export const PATCH = withUser<Ctx>(async (req, { params }, user) => {
  const id = (await params).id;
  const cur = await store.getTask(id);
  if (!cur) return notFound();
  if (!can(user, "task:edit", taskAccess(cur))) return forbid();
  const patch = parsePatch(await readJson(req));
  if (typeof patch === "string") return badRequest(patch);
  delete (patch as Record<string, unknown>).owner_id;
  delete (patch as Record<string, unknown>).created_by;
  const t = await store.updateTask(id, patch, user);
  return t ? json(t) : notFound();
});

export const DELETE = withUser<Ctx>(async (_req, { params }, user) => {
  const id = (await params).id;
  const cur = await store.getTask(id);
  if (!cur) return notFound();
  if (!can(user, "task:delete", taskAccess(cur))) return forbid();
  return (await store.removeTask(id)) ? json({ ok: true }) : notFound();
});
