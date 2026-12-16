import { ImportTool } from "./ImportTool";
import { adminPageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  await adminPageUser();
  return <ImportTool />;
}
