// Page-level guards: sign-in required, and anyone who must change their password is sent to do it first.
import { redirect } from "next/navigation";
import { requireAdminPage, requirePageUser } from "./auth/current-user";
import type { SessionUser } from "./types";

export async function pageUser(next?: string): Promise<SessionUser> {
  const u = await requirePageUser(next);
  if (u.must_change_password) redirect("/set-password");
  return u;
}

export async function adminPageUser(): Promise<SessionUser> {
  const u = await requireAdminPage();
  if (u.must_change_password) redirect("/set-password");
  return u;
}
