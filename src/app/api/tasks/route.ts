import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseInput } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ mode: store.mode, categories: await store.categories(), tasks: await store.listTasks() });
}

export async function POST(req: Request) {
  const input = parseInput(await req.json().catch(() => null));
  if (typeof input === "string") return NextResponse.json({ error: input }, { status: 400 });
  return NextResponse.json(await store.createTask(input), { status: 201 });
}
