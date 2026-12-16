import { store } from "@/lib/store";
import { adminView, badRequest, json, notFound, readJson, withAdmin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const PATCH = withAdmin<{ params: Promise<{ id: string }> }>(async (req, { params }, user) => {
  const id = (await params).id;
  const acc = await store.accounts.getAccount(id);
  if (!acc) return notFound();
  const b = await readJson(req);
  const patch: { display_name?: string; role?: "admin" | "member"; group_name?: string; disabled?: boolean } = {};
  if (typeof b?.display_name === "string") { const n = b.display_name.trim().slice(0, 100); if (!n) return badRequest("Name is required"); patch.display_name = n; }
  if (b?.role === "admin" || b?.role === "member") patch.role = b.role;
  if (typeof b?.group_name === "string") patch.group_name = b.group_name.trim().slice(0, 100);
  if (typeof b?.disabled === "boolean") patch.disabled = b.disabled;

  const losesAdmin = acc.role === "admin" && !acc.disabled && (patch.role === "member" || patch.disabled === true);
  if (losesAdmin) {
    const admins = (await store.accounts.listAccounts()).filter((a) => a.role === "admin" && !a.disabled && a.id !== id);
    if (!admins.length) return badRequest("There must be at least one active admin");
  }
  const updated = await store.accounts.updateAccount(id, patch);
  if (!updated) return notFound();
  if (patch.disabled === true || (patch.role && patch.role !== acc.role)) await store.accounts.bumpSessionVersion(id);
  return json(adminView(updated));
});
