import { randomBytes, randomInt, scrypt, scryptSync, timingSafeEqual } from "node:crypto";

const N = 16384, R = 8, P = 1, KEYLEN = 64;
const MAXMEM = 64 * 1024 * 1024;
const derive = (pw: string, salt: Buffer, n = N, r = R, p = P) =>
  new Promise<Buffer>((res, rej) => scrypt(pw, salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (e, k) => (e ? rej(e) : res(k))));
const fmt = (salt: Buffer, key: Buffer) => `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return fmt(salt, await derive(pw, salt));
}
export function hashPasswordSync(pw: string): string {
  const salt = randomBytes(16);
  return fmt(salt, scryptSync(pw, salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM }));
}

let dummy: string | null = null;
// With no stored hash, still does the same work so timing does not reveal unknown accounts.
export async function verifyPassword(pw: string, stored: string | null | undefined): Promise<boolean> {
  const usable = !!stored && stored.startsWith("scrypt$");
  let h: string;
  if (usable) h = stored as string;
  else { dummy ??= await hashPassword("not-a-real-password"); h = dummy; }
  const [, n, r, p, salt, hash] = h.split("$");
  try {
    const want = Buffer.from(hash, "base64");
    const got = await derive(pw, Buffer.from(salt, "base64"), Number(n), Number(r), Number(p));
    return got.length === want.length && timingSafeEqual(got, want) && usable;
  } catch { return false; }
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no look-alike characters
export function generatePassword(): string {
  let s = "";
  for (let i = 0; i < 14; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

export function validatePasswordStrength(pw: unknown): string | null {
  if (typeof pw !== "string") return "Password is required";
  if (pw.length < 10) return "Use at least 10 characters";
  if (pw.length > 200) return "Password is too long";
  return null;
}
