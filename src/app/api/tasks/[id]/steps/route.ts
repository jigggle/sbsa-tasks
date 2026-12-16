import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const b = await req.json().catch(() => null);
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 200) : "";
  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  const s = await store.addStep((await params).id, title);
  return s ? NextResponse.json(s, { status: 201 }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
