// Tests for the builder fence, the PreToolUse hook for sessions that build this repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { check } from "./builder-fence.mjs";

const REPO = fileURLToPath(new URL("../../", import.meta.url));
const FENCE = fileURLToPath(new URL("./builder-fence.mjs", import.meta.url));
const root = "/work/three-witches";
const ev = (tool_name, tool_input) => ({ hook_event_name: "PreToolUse", cwd: root, tool_name, tool_input });
const allows = (tool, input) => assert.equal(check(ev(tool, input)), null, `expected allow: ${tool} ${JSON.stringify(input)}`);
const blocks = (tool, input, why) => {
  const reason = check(ev(tool, input));
  assert.ok(reason, `expected block: ${tool} ${JSON.stringify(input)}`);
  if (why) assert.match(reason, why);
};
const sh = (command) => ({ command });

test("answer keys can't be read, written or named in a shell command", () => {
  for (const tool of ["read_file", "readFile", "fs_write", "grep_search"]) {
    blocks(tool, { path: "apps/tabletop/benchmark/hearts-answer-key.md" }, /for people only/);
  }
  blocks("read_file", { path: `${root}/apps/promo/benchmark/demo-answer-key.md` }, /for people only/);
  blocks("read_file", { paths: ["README.md", "./apps/promo/benchmark"] }, /for people only/);
  blocks("execute_bash", sh("cat apps/tabletop/benchmark/hearts-answer-key.md"), /for people only/);
  blocks("executeBash", sh("cd apps/promo && ls benchmark/"), /for people only/);
  allows("execute_bash", sh("pnpm benchmark --game hearts")); // a script name is not the folder
  allows("read_file", { path: "apps/tabletop/games/hearts/rulebook.md" });
});

test("frozen texts, engines, guard logs and isolation config can't be written by tools", () => {
  for (const p of [
    "apps/tabletop/games/hearts/rulebook.md",
    "apps/tabletop/games/wicks-and-wraiths/rulebook.md",
    "apps/tabletop/games/hex/grimoire.json",
    "apps/promo/stores/demo/promotions.md",
    "apps/promo/stores/demo/catalog.csv",
    "witches/a/index.ts",
    "reports/guard/a-2026-11-21.audit.log",
    ".kiro/agents/witch-a.json",
    ".kiro/prompts/witch.md",
    ".kiro/hooks/builder-fence.json",
    ".kiroignore",
    "coven/scripts/isolation.mjs",
    "coven/scripts/builder-fence.mjs",
    "coven/cell/sandbox.json",
  ]) {
    blocks("fs_write", { path: p, content: "x" }, /owner controls/);
    blocks("strReplace", { path: p, oldStr: "a", newStr: "b" });
    allows("read_file", { path: p });
  }
});

test("everyday building is allowed", () => {
  allows("fs_write", { path: "coven/src/contract.ts", content: "export interface WitchEngine {}" });
  allows("fs_write", { path: "apps/tabletop/games/hearts/grimoire.json", content: "{}" }); // Grimoires may change before the first trial
  allows("fs_write", { path: ".kiro/hooks/tests-after-task.json", content: "{}" });
  allows("fs_write", { path: ".kiro/steering/testing.md", content: "x" });
  allows("fs_write", { path: ".kiro/specs/coven-core/tasks.md", content: "x" });
  allows("fs_write", { path: "/tmp/scratch.txt", content: "x" }); // outside the repo is not this hook's business
  allows("fs_write", { path: "coven/src/notes.md", content: "see apps/tabletop/benchmark later" }); // content is not a path
  allows("strReplace", { path: "coven/src/a.ts", oldStr: "witches/a", newStr: "witches/b" });
  for (const c of [
    "pnpm test",
    "pnpm reskin:hex",
    "git status",
    "git diff apps/tabletop/games/hearts/rulebook.md",
    "cat .kiro/agents/witch-a.json",
    "git checkout -b spec/coven-core",
    "rm -rf coven/dist",
    "echo ok > coven/src/out.txt",
  ]) allows("execute_bash", sh(c));
});

test("shell commands that would change a protected file are blocked", () => {
  for (const c of [
    "echo x > apps/tabletop/games/hearts/rulebook.md",
    "echo x>>apps/tabletop/games/hex/rulebook.md",
    "sed -i '' 's/a/b/' ./apps/promo/stores/demo/promotions.md",
    "rm -rf witches",
    "rm reports/guard/a.audit.log",
    "git checkout -- .kiro/prompts/witch.md",
    "cp /tmp/x.json .kiro/agents/witch-b.json",
    "mv .kiroignore .kiroignore.off",
    `echo x > ${root}/coven/scripts/isolation.mjs`,
  ]) blocks("execute_bash", sh(c), /owner controls/);
});

test("the hook exits 2 to block, 0 to allow, and 1 (fail open, with a warning) on a bad event", () => {
  const run = (input) => spawnSync(process.execPath, [FENCE], { input, encoding: "utf8" });
  const blocked = run(JSON.stringify(ev("read_file", { path: "apps/tabletop/benchmark/hearts-answer-key.md" })));
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /Blocked by the builder fence/);
  assert.equal(run(JSON.stringify(ev("read_file", { path: "README.md" }))).status, 0);
  const bad = run("not json");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /letting the call through/);
});

test("the hook file and .kiroignore are wired up", () => {
  const hook = JSON.parse(readFileSync(join(REPO, ".kiro/hooks/builder-fence.json"), "utf8"));
  assert.equal(hook.version, "v1");
  const [h] = hook.hooks;
  assert.equal(h.trigger, "PreToolUse");
  assert.equal(h.matcher, undefined, "the fence must see every tool");
  assert.equal(h.action.type, "command");
  const script = h.action.command.match(/^node (\S+)$/)?.[1];
  assert.ok(script && existsSync(join(REPO, script)), "the hook must run a script that exists");
  const ignore = readFileSync(join(REPO, ".kiroignore"), "utf8").split("\n");
  assert.ok(ignore.includes("apps/*/benchmark/"));
});
