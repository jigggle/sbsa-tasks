import { ProfileForm } from "./ProfileForm";
import { store } from "@/lib/store";
import { pageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const me = await pageUser("/profile");
  const a = await store.accounts.getAccount(me.id);
  return <ProfileForm username={me.username} name={a?.display_name ?? me.display_name} email={a?.email ?? ""} />;
}
