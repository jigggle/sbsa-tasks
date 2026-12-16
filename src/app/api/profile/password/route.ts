// Alias of /api/auth/password for the profile page: {current, next}. Same limiter, session_version bump and fresh cookie.
import { POST as post } from "../../auth/password/route";

export const dynamic = "force-dynamic";
export const POST = post;
