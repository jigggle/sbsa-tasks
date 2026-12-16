import type { LoginLimiter } from "../types";

export const WINDOW_SEC = 15 * 60;
export const LOCK_SEC = 15 * 60;
export const maxFails = (key: string) => (key.startsWith("ip:") ? 20 : 5);
export const userKey = (login: string) => `u:${login.trim().toLowerCase()}`;
export const ipKey = (forwardedFor: string | null | undefined) => `ip:${(forwardedFor ?? "").split(",")[0].trim() || "unknown"}`;

interface Rec { fails: number; windowStart: number; lockedUntil: number }
const g = globalThis as any;

export function createMemoryLimiter(): LoginLimiter {
  const m = new Map<string, Rec>();
  return {
    async check(key) {
      const r = m.get(key), t = Date.now();
      if (r && r.lockedUntil > t) return { locked: true, retryAfterSec: Math.ceil((r.lockedUntil - t) / 1000) };
      return { locked: false, retryAfterSec: 0 };
    },
    async fail(key) {
      const t = Date.now();
      let r = m.get(key);
      if (!r || t - r.windowStart > WINDOW_SEC * 1000) r = { fails: 0, windowStart: t, lockedUntil: 0 };
      r.fails++;
      if (r.fails >= maxFails(key)) r.lockedUntil = t + LOCK_SEC * 1000;
      m.set(key, r);
    },
    async reset(key) { m.delete(key); },
  };
}
// One shared instance per process, even if the module is loaded twice.
export const memoryLimiter: LoginLimiter = (g.__sbsaLimiter ??= createMemoryLimiter());

type Q = (sql: string, args?: unknown[]) => Promise<any[]>;
export function createPgLimiter(q: Q): LoginLimiter {
  return {
    async check(key) {
      const [r] = await q(`select greatest(0, ceil(extract(epoch from (locked_until - now()))))::int as s from login_attempts where key = $1 and locked_until > now()`, [key]);
      return r ? { locked: true, retryAfterSec: r.s } : { locked: false, retryAfterSec: 0 };
    },
    async fail(key) {
      const [r] = await q(
        `insert into login_attempts (key, fails, window_start) values ($1, 1, now())
         on conflict (key) do update set
           fails = case when login_attempts.window_start < now() - make_interval(secs => $2) then 1 else login_attempts.fails + 1 end,
           window_start = case when login_attempts.window_start < now() - make_interval(secs => $2) then now() else login_attempts.window_start end
         returning fails`, [key, WINDOW_SEC]);
      if (r && r.fails >= maxFails(key)) await q(`update login_attempts set locked_until = now() + make_interval(secs => $2) where key = $1`, [key, LOCK_SEC]);
    },
    async reset(key) { await q(`update login_attempts set fails = 0, locked_until = null where key = $1`, [key]); },
  };
}
