import { redirect } from "next/navigation";
import { SetPasswordForm } from "./SetPasswordForm";
import { getCurrentUser } from "@/lib/auth/current-user";

export const dynamic = "force-dynamic";

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const u = await getCurrentUser();
  if (!token) {
    if (!u) redirect("/login");
    return <SetPasswordForm mode="forced" name={u.display_name} forced={u.must_change_password} />;
  }
  return <SetPasswordForm mode="token" token={token} />;
}
