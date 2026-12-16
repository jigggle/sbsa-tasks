import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "sbsa_session";
export const SESSION_MAX_AGE_SEC = 14 * 24 * 3600;
export interface SessionPayload { uid: string; sv: number; exp: number } // exp: unix seconds

const DEV_SECRET = "demo-only-session-secret-not-for-production-use";
let warned = false;
export function getSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (process.env.DATABASE_URL) {
    if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
    return s;
  }
  if (s && s.length >= 32) return s;
  if (!warned) { warned = true; console.warn("[auth] Demo mode: using the built-in development session secret."); }
  return DEV_SECRET;
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (body: string) => createHmac("sha256", getSecret()).update(body).digest();

export function signSession(p: SessionPayload): string {
  const body = b64(JSON.stringify(p));
  return `${body}.${b64(mac(body))}`;
}
export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  try {
    const want = mac(body), got = Buffer.from(sig, "base64url");
    if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof p?.uid !== "string" || typeof p.sv !== "number" || typeof p.exp !== "number") return null;
    if (p.exp * 1000 < Date.now()) return null;
    return p as SessionPayload;
  } catch { return null; }
}
export function newSessionToken(uid: string, sv: number): string {
  return signSession({ uid, sv, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC });
}
export function sessionCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_MAX_AGE_SEC };
}
export const clearCookieOptions = () => ({ ...sessionCookieOptions(), maxAge: 0 });
