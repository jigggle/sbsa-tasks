// Account admin CLI. Usage (see README): npm run accounts -- <command>
//   import <file.csv> [--apply] [--links] [--out private/x.csv]   preview unless --apply
//   create-admin --username u --email e [--link]
//   reset <login> [--link]      disable <login>
// Reads DATABASE_URL from .env.local. Secrets print once and are never logged elsewhere.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

function arg(args: string[], name: string) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function askHidden(q: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const w = (rl as any)._writeToOutput;
    process.stdout.write(q);
    (rl as any)._writeToOutput = (s: string) => { if (s.includes("\n") || s.includes("\r")) w.call(rl, s); };
    rl.question("", (a) => { rl.close(); process.stdout.write("\n"); resolve(a); });
  });
}

async function main() {
  loadEnv();
  const [cmd, ...rest] = process.argv.slice(2);
  const { store } = await import("../src/lib/store");
  const { generatePassword, hashPassword, validatePasswordStrength } = await import("../src/lib/auth/password");
  const { applyImport, parseCsv, planImport } = await import("../src/lib/accounts-import");
  const acc = store.accounts;
  console.log(process.env.DATABASE_URL ? "Using the database." : "No DATABASE_URL: using the local demo file.");

  if (cmd === "import") {
    const file = rest.find((a) => !a.startsWith("--") && a !== arg(rest, "--out"));
    if (!file) throw new Error("Give a CSV file path");
    const plan = planImport(parseCsv(readFileSync(file, "utf8")), await acc.listAccounts());
    const apply = rest.includes("--apply");
    const rows = apply
      ? (plan.some((r) => r.action === "error") ? (() => { throw new Error("Fix the error rows first (run without --apply to see them)"); })() : await applyImport(plan, acc, rest.includes("--links") ? "link" : "temp", "/set-password?token="))
      : plan;
    for (const r of rows) console.log(`line ${r.line}\t${r.action}\t${r.email}${r.error ? "\t" + r.error : ""}`);
    if (!apply) { console.log("Preview only. Nothing was saved. Add --apply to save."); return; }
    const out = arg(rest, "--out");
    const secrets = rows.filter((r) => r.tempPassword || r.setPasswordUrl);
    if (out && secrets.length) {
      mkdirSync(dirname(out), { recursive: true });
      const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
      writeFileSync(out, "name,email,username,one_time_secret\n" + secrets.map((r) => [r.name, r.email, r.username ?? "", r.tempPassword ?? r.setPasswordUrl ?? ""].map(q).join(",")).join("\n") + "\n");
      console.log(`One-time secrets written to ${out}. Keep it private and delete it after handing them out.`);
    } else {
      for (const r of secrets) console.log(`${r.email}\t${r.tempPassword ?? r.setPasswordUrl}`);
    }
    return;
  }

  if (cmd === "create-admin") {
    const username = (arg(rest, "--username") ?? "").toLowerCase();
    const email = arg(rest, "--email") ?? null;
    if (!username) throw new Error("--username is required");
    if (await acc.findByLogin(username)) throw new Error("That username already exists");
    let hash: string | null = null;
    if (!rest.includes("--link")) {
      const pw = await askHidden("Password (hidden, 10+ characters): ");
      const weak = validatePasswordStrength(pw);
      if (weak) throw new Error(weak);
      hash = await hashPassword(pw);
    }
    const a = await acc.createAccount({ username, email, display_name: username, role: "admin", group_name: "", password_hash: hash, must_change_password: false });
    console.log("Admin created.");
    if (!hash) console.log("Set-password link: /set-password?token=" + (await acc.createPasswordToken(a.id, 72)));
    return;
  }

  if (cmd === "reset" || cmd === "disable") {
    const login = rest[0];
    const a = login ? await acc.findByLogin(login) : null;
    if (!a) throw new Error("No such account");
    if (cmd === "disable") {
      await acc.updateAccount(a.id, { disabled: true });
      await acc.bumpSessionVersion(a.id);
      console.log("Disabled.");
    } else if (rest.includes("--link")) {
      await acc.setPassword(a.id, await hashPassword(generatePassword()), true);
      await acc.bumpSessionVersion(a.id);
      console.log("Set-password link: /set-password?token=" + (await acc.createPasswordToken(a.id, 72)));
    } else {
      const pw = generatePassword();
      await acc.setPassword(a.id, await hashPassword(pw), true);
      await acc.bumpSessionVersion(a.id);
      console.log("One-time password (shown once): " + pw);
    }
    return;
  }

  console.log("Commands: import <file.csv> [--apply] [--links] [--out file] | create-admin --username u [--email e] [--link] | reset <login> [--link] | disable <login>");
}

main().then(() => process.exit(0), (e) => { console.error("Error:", e instanceof Error ? e.message : e); process.exit(1); });
