// Shared helpers for API tests. Needs a running app in demo mode: BASE=http://localhost:3055 (DEMO_DB_FILE pointing at a temp file).
export const BASE = process.env.BASE ?? "http://localhost:3000";

// Demo passwords come from the demo seed (src/lib/auth/demo.ts, demo mode only).
import { DEMO_ACCOUNTS } from "../src/lib/auth/demo.ts";
export function demoPassword(username) {
  const a = DEMO_ACCOUNTS.find((x) => x.username === username);
  if (!a) throw new Error("no demo account " + username);
  return a.password;
}

// A client keeps its own cookie jar. headers lets a test set x-forwarded-for etc.
export function client(extraHeaders = {}) {
  let cookie = "";
  const api = async (path, method = "GET", body, hdrs = {}) => {
    const headers = { "content-type": "application/json", origin: BASE, ...extraHeaders, ...hdrs };
    if (cookie) headers.cookie = cookie;
    const r = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), redirect: "manual" });
    const sc = r.headers.getSetCookie?.() ?? [];
    for (const c of sc) { const kv = c.split(";")[0]; if (kv.startsWith("sbsa_session=")) cookie = kv.endsWith("=") ? "" : kv; }
    const text = await r.text();
    let b = {}; try { b = JSON.parse(text); } catch {}
    return { s: r.status, b, headers: r.headers, setCookie: sc };
  };
  api.login = async (username, password = demoPassword(username)) => {
    const r = await api("/api/auth/login", "POST", { login: username, password });
    if (r.s !== 200) throw new Error(`login ${username} failed ${r.s}`);
    return r;
  };
  api.setCookie = (v) => { cookie = v; };
  api.getCookie = () => cookie;
  return api;
}
export async function as(username) { const c = client(); await c.login(username); return c; }
