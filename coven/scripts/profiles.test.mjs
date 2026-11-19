// Checks that the three witches are configured identically apart from who they are,
// and that every cell agent carries the isolation guard. Run: node --test 'coven/scripts/*.test.mjs'
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const AGENTS = join(REPO, ".kiro", "agents");
const load = (name) => JSON.parse(readFileSync(join(AGENTS, `${name}.json`), "utf8"));
const witches = ["a", "b", "c"].map((w) => load(`witch-${w}`));
const hecate = load("hecate");

// Removes the fields that are allowed to differ between witches.
function comparable(profile) {
  const p = structuredClone(profile);
  delete p.name;
  delete p.description;
  delete p.model;
  for (const r of p.permissions.rules) {
    if (r.capability === "fs_read" && r.effect === "deny") r.match = r.match.filter((m) => !m.includes("coven-cell-"));
  }
  return p;
}

test("the three witches differ only in name, model and which sibling cells they're denied", () => {
  const [a, b, c] = witches.map(comparable);
  assert.deepEqual(b, a);
  assert.deepEqual(c, a);
});

test("each witch uses a different model, and each is denied every other cell", () => {
  assert.equal(new Set(witches.map((w) => w.model)).size, 3);
  for (const [i, w] of witches.entries()) {
    const self = "abc"[i];
    const denied = w.permissions.rules.find((r) => r.capability === "fs_read" && r.effect === "deny").match;
    for (const other of ["a", "b", "c", "h"].filter((x) => x !== self)) {
      assert.ok(denied.includes(`**/coven-cell-${other}-*/**`), `witch-${self} must be denied cell ${other}`);
    }
    assert.ok(!denied.includes(`**/coven-cell-${self}-*/**`), `witch-${self} must not be denied its own cell`);
  }
});

test("every cell agent runs the isolation guard before each tool call", () => {
  for (const p of [...witches, hecate]) {
    const hook = p.hooks?.find((h) => h.trigger === "PreToolUse");
    assert.ok(hook, `${p.name} has no PreToolUse hook`);
    assert.equal(hook.matcher, undefined, `${p.name}'s guard must match every tool`);
    assert.equal(hook.action.command, "node .kiro/guard/isolation.mjs");
  }
});

test("no cell agent can reach the web, MCP, sub-agents or powers", () => {
  for (const p of [...witches, hecate]) {
    for (const cap of ["web_fetch", "web_search", "mcp", "subagent", "power", "sandbox_network"]) {
      assert.ok(
        p.permissions.rules.some((r) => r.capability === cap && r.effect === "deny" && r.match.includes("*")),
        `${p.name} must deny ${cap}`,
      );
    }
    assert.equal(p.includeMcpJson, false);
    assert.equal(p.includePowers, false);
    assert.ok(!p.tools.includes("web") && !p.tools.includes("*"), `${p.name} must not list web tools`);
  }
});

test("Hecate never gets a shell, and no agent can write its own inputs or config", () => {
  assert.ok(!hecate.tools.includes("shell"));
  for (const p of [...witches, hecate]) {
    const writeDeny = p.permissions.rules.find((r) => r.capability === "fs_write" && r.effect === "deny").match;
    assert.ok(writeDeny.includes("inputs/**") && writeDeny.includes(".kiro/**"), `${p.name} must not write inputs/ or .kiro/`);
  }
});

test("prompt files exist where the profiles point", () => {
  for (const p of [...witches, hecate]) {
    const target = resolve(AGENTS, p.prompt.replace(/^file:\/\//, ""));
    assert.ok(existsSync(target), `${p.name}'s prompt ${target} is missing`);
  }
});
