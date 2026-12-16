import { store } from "@/lib/store";
import { generatePassword, hashPassword } from "@/lib/auth/password";
import { adminView, badRequest, json, readJson, setPasswordUrl, withAdmin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GET = withAdmin(async () => json(await store.accounts.listAccounts()));

export const POST = withAdmin(async (req) => {
  const b = await readJson(req);
  const display_name = typeof b?.display_name === "string" ? b.display_name.trim().slice(0, 100) : "";
  const username = typeof b?.username === "string" ? b.username.trim().toLowerCase().slice(0, 50) : "";
  const email = typeof b?.email === "string" && b.email.trim() ? b.email.trim().slice(0, 200) : null;
  const role = b?.role === "admin" ? "admin" : "member";
  const group_name = typeof b?.group_name === "string" ? b.group_name.trim().slice(0, 100) : "";
  const mode = b?.mode === "link" ? "link" : "temp";
  if (!display_name) return badRequest("Name is required");
  if (!/^[a-z0-9._-]{3,50}$/.test(username)) return badRequest("Username: 3 to 50 letters, numbers, . _ -");
  if (email && !EMAIL.test(email)) return badRequest("Email looks wrong");
  if (await store.accounts.findByLogin(username)) return badRequest("That username is taken");
  if (email && (await store.accounts.findByLogin(email))) return badRequest("That email is already used");

  let tempPassword: string | undefined;
  const acc = await store.accounts.createAccount({
    username, email, display_name, role, group_name,
    password_hash: mode === "temp" ? await hashPassword((tempPassword = generatePassword())) : null,
    must_change_password: true,
  });
  const out: Record<string, unknown> = { account: adminView(acc) };
  if (tempPassword) out.tempPassword = tempPassword;
  else out.setPasswordUrl = setPasswordUrl(await store.accounts.createPasswordToken(acc.id, 72));
  return json(out, 201);
});
