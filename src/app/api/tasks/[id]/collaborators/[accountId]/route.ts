import { store } from "@/lib/store";
import { can } from "@/lib/permissions";
import { forbid, json, notFound, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const DELETE = withUser<{ params: Promise<{ id: string; accountId: string }> }>(async (_req, { params }, user) => {
  const { id, accountId } = await params;
  const task = await store.getTask(id);
  if (!task) return notFound();
  const access = taskAccess(task);
  const removingSelf = accountId === user.id && access.collaborator_ids.includes(user.id);
  if (!removingSelf && !can(user, "task:collaborators", access)) return forbid();
  await store.removeCollaborator(id, accountId, user);
  return json({ ok: true });
});
