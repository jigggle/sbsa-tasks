import { store } from "@/lib/store";
import { can } from "@/lib/permissions";
import { badRequest, forbid, json, notFound, readJson, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, { params }, user) => {
  const id = (await params).id;
  const task = await store.getTask(id);
  if (!task) return notFound();
  if (!can(user, "step:add", taskAccess(task))) return forbid();
  const b = await readJson(req);
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 200) : "";
  if (!title) return badRequest("Title is required");
  const s = await store.addStep(id, title, user);
  return s ? json(s, 201) : notFound();
});
