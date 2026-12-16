import { store } from "@/lib/store";
import { parseInput } from "@/lib/validate";
import { can, capabilities } from "@/lib/permissions";
import { badRequest, forbid, json, readJson, taskAccess, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const GET = withUser(async (_req, _ctx, user) => {
  const tasks = (await store.listTasks()).map((t) => ({ ...t, can: capabilities(user, taskAccess(t)) }));
  return json({ mode: store.mode, categories: await store.categories(), tasks });
});

export const POST = withUser(async (req, _ctx, user) => {
  if (!can(user, "task:create")) return forbid();
  const input = parseInput(await readJson(req));
  if (typeof input === "string") return badRequest(input);
  return json(await store.createTask(input, user), 201);
});
