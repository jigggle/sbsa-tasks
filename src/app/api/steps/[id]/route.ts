import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const b = await req.json().catch(() => null);
  const patch: { title?: string; done?: boolean } = {};
  if (typeof b?.title === "string") { const t = b.title.trim().slice(0, 200); if (!t) return NextResponse.json({ error: "Title is required" }, { status: 400 }); patch.title = t; }
  if (typeof b?.done === "boolean") patch.done = b.done;
  const s = await store.updateStep((await params).id, patch);
  return s ? NextResponse.json(s) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const ok = await store.removeStep((await params).id);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
