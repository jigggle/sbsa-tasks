import { NextResponse } from "next/server";
import { clearSessionCookie, forbid, sameOrigin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbid("Bad origin");
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
