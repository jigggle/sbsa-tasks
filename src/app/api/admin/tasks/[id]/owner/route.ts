import { store } from "@/lib/store";
import { badRequest, json, notFound, readJson, withAdmin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const POST = withAdmin<{ params: Promise<{ id: string }> }>(async (req, { params }, user) => {
  const id = (await params).id;
  const b = await readJson(req);
  const target = typeof b?.account_id === "string" ? await store.accounts.getAccount(b.account_id) : null;
  if (!target || target.disabled) return badRequest("Pick a person");
  const t = await store.setOwner(id, target.id, user);
  return t ? json(t) : notFound();
});
