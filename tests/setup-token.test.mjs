// Source-level check (setup cannot run live in demo mode because a demo admin always exists).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/app/api/setup/route.ts", import.meta.url), "utf8");

test("setup code is trimmed and needs 16+ characters", () => {
  assert.match(src, /ADMIN_SETUP_TOKEN \?\? ""\)\.trim\(\)/);
  assert.match(src, /want\.length < 16/);
  assert.match(src, /given\.trim\(\)/);
});

test("wrong-code message is friendly and does not leak more", () => {
  assert.match(src, /Setup code is wrong, or shorter than 16 characters in Vercel/);
  assert.doesNotMatch(src, /Setup token is wrong/);
});
