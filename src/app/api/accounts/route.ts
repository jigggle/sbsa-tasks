import { store } from "@/lib/store";
import { json, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const GET = withUser(async () => {
  const list = await store.accounts.listAccounts();
  return json(list.filter((a) => !a.disabled).map((a) => ({ id: a.id, display_name: a.display_name, initials: initialsOf(a.display_name) })));
});

function initialsOf(n: string) {
  const p = n.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "?") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
