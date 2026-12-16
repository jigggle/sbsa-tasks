import { NextResponse, type NextRequest } from "next/server";
import { verifySession } from "./lib/auth/session";

const OPEN = ["/login", "/setup", "/set-password", "/api/auth/", "/api/setup", "/_next/", "/favicon", "/icon.svg"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (OPEN.some((p) => pathname.startsWith(p)) || /\.[a-z0-9]+$/i.test(pathname)) {
    return NextResponse.next();
  }
  const token = req.cookies.get("sbsa_session")?.value;
  if (token && verifySession(token)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
