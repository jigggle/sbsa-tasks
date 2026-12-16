import { AccountsAdmin } from "./AccountsAdmin";
import { store } from "@/lib/store";
import { adminPageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const me = await adminPageUser();
  const accounts = await store.accounts.listAccounts();
  return <AccountsAdmin accounts={accounts} meId={me.id} />;
}
