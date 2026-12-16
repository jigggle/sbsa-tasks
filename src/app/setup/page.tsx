import { redirect } from "next/navigation";
import { SetupForm } from "./SetupForm";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const hasAdmin = (await store.accounts.listAccounts()).some((a) => a.role === "admin" && !a.disabled);
  if (hasAdmin) redirect("/login");
  return <SetupForm available={!!process.env.ADMIN_SETUP_TOKEN} />;
}
