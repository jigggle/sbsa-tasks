import { store } from "@/lib/store";
import { can } from "@/lib/permissions";
import { badRequest, forbid, json, notFound, readJson, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const PUT = withUser<{ params: Promise<{ id: string }> }>(async (req, { params }, user) => {
  const id = (await params).id;
  const task = await store.getTask(id);
  if (!task) return notFound();
  if (!can(user, "step:edit", taskAccess(task))) return forbid();
  const b = await readJson(req);
  const ids = b?.ids;
  if (!Array.isArray(ids) || !ids.every((x: unknown) => typeof x === "string")) return badRequest("ids must be a list of step ids");
  const steps = await store.reorderSteps(id, ids, user);
  return steps ? json({ steps }) : badRequest("ids must be exactly this task's steps, each once");
});
