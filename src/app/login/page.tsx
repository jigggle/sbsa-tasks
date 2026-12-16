import { redirect } from "next/navigation";
import { LoginForm } from "./LoginForm";
import { getCurrentUser } from "@/lib/auth/current-user";
import { DEMO_ACCOUNTS } from "@/lib/auth/demo";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const u = await getCurrentUser();
  if (u) redirect(u.must_change_password ? "/set-password" : safe);
  const demo = store.mode === "demo" ? DEMO_ACCOUNTS.map((a) => ({ username: a.username, password: a.password, name: a.display_name, role: a.role })) : null;
  return <LoginForm next={safe} demo={demo} />;
}
