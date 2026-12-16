import { store } from "@/lib/store";
import { can } from "@/lib/permissions";
import { badRequest, forbid, json, notFound, readJson, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, { params }, user) => {
  const id = (await params).id;
  const task = await store.getTask(id);
  if (!task) return notFound();
  if (!can(user, "task:collaborators", taskAccess(task))) return forbid();
  const b = await readJson(req);
  if (typeof b?.account_id !== "string" || !UUID.test(b.account_id)) return badRequest("Pick a person");
  const target = await store.accounts.getAccount(b.account_id);
  if (!target || target.disabled) return badRequest("Pick a person");
  await store.addCollaborator(id, b.account_id, user);
  return json(await store.getTask(id), 201);
});
