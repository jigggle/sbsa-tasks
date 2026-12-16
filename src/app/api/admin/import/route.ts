import { store } from "@/lib/store";
import { applyImport, parseCsv, planImport } from "@/lib/accounts-import";
import { badRequest, json, readJson, setPasswordUrl, withAdmin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const POST = withAdmin(async (req) => {
  const b = await readJson(req);
  if (typeof b?.csv !== "string" || !b.csv.trim()) return badRequest("Paste or upload a CSV");
  if (b.csv.length > 500_000) return badRequest("File is too large");
  const plan = planImport(parseCsv(b.csv), await store.accounts.listAccounts());
  if (b.mode !== "apply") return json({ rows: plan.map(strip) });
  if (plan.some((r) => r.action === "error")) return badRequest("Fix the rows with errors first");
  const done = await applyImport(plan, store.accounts, b.passwords === "link" ? "link" : "temp", setPasswordUrl(""));
  return json({ rows: done.map(strip) });
});

const strip = ({ existingId, ...r }: ReturnType<typeof planImport>[number]) => r;
