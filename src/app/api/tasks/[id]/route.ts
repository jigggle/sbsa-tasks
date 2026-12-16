import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parsePatch } from "@/lib/validate";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const t = await store.getTask((await params).id);
  return t ? NextResponse.json(t) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const body = await req.json().catch(() => null);
  const patch = parsePatch(body);
  if (typeof patch === "string") return NextResponse.json({ error: patch }, { status: 400 });
  const actor = typeof body?.actor === "string" ? body.actor.trim().slice(0, 100) : undefined;
  const t = await store.updateTask((await params).id, patch, actor);
  return t ? NextResponse.json(t) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const ok = await store.removeTask((await params).id);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
