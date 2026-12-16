import { store } from "@/lib/store";
import { can } from "@/lib/permissions";
import { badRequest, forbid, json, notFound, readJson, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

async function parentAccess(stepId: string) {
  const t = await store.getStepTask(stepId);
  return t ? taskAccess(t) : null;
}

export const PATCH = withUser<Ctx>(async (req, { params }, user) => {
  const id = (await params).id;
  const access = await parentAccess(id);
  if (!access) return notFound();
  if (!can(user, "step:edit", access)) return forbid();
  const b = await readJson(req);
  const patch: { title?: string; done?: boolean } = {};
  if (typeof b?.title === "string") { const t = b.title.trim().slice(0, 200); if (!t) return badRequest("Title is required"); patch.title = t; }
  if (typeof b?.done === "boolean") patch.done = b.done;
  const s = await store.updateStep(id, patch, user);
  return s ? json(s) : notFound();
});

export const DELETE = withUser<Ctx>(async (_req, { params }, user) => {
  const id = (await params).id;
  const access = await parentAccess(id);
  if (!access) return notFound();
  if (!can(user, "step:delete", access)) return forbid();
  return (await store.removeStep(id)) ? json({ ok: true }) : notFound();
});
