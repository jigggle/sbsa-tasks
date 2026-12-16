// Demo-mode accounts only. These fixed passwords are used when there is no DATABASE_URL and are never created in database mode.
import type { Role } from "../types";

export const DEMO_ACCOUNTS: { username: string; display_name: string; role: Role; password: string }[] = [
  { username: "demo-admin", display_name: "Demo Admin", role: "admin", password: "demo-admin-pass" },
  { username: "demo-alex", display_name: "Alex Demo", role: "member", password: "demo-alex-pass" },
  { username: "demo-bea", display_name: "Bea Demo", role: "member", password: "demo-bea-pass" },
  { username: "demo-cal", display_name: "Cal Demo", role: "member", password: "demo-cal-pass" },
];
