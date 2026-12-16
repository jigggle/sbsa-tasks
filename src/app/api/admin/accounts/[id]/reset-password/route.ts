import { store } from "@/lib/store";
import { generatePassword, hashPassword } from "@/lib/auth/password";
import { json, notFound, readJson, setPasswordUrl, withAdmin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const POST = withAdmin<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const id = (await params).id;
  const acc = await store.accounts.getAccount(id);
  if (!acc) return notFound();
  const b = await readJson(req);
  await store.accounts.bumpSessionVersion(id);
  if (b?.mode === "link") {
    await store.accounts.setPassword(id, await hashPassword(generatePassword()), true);
    return json({ setPasswordUrl: setPasswordUrl(await store.accounts.createPasswordToken(id, 72)) });
  }
  const tempPassword = generatePassword();
  await store.accounts.setPassword(id, await hashPassword(tempPassword), true);
  return json({ tempPassword });
});
