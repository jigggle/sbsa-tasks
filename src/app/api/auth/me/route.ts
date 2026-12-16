import { json, withUser } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export const GET = withUser(async (_req, _ctx, user) => json({ user }));
