// Tests for the cell isolation guard. Run: node --test 'coven/scripts/*.test.mjs'
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const GUARD = fileURLToPath(new URL("./isolation.mjs", import.meta.url));
let root, witchCell, hecateCell, bareCell, outside;

function makeCell(name, role) {
  const cell = join(root, name);
  mkdirSync(join(cell, ".kiro", "guard"), { recursive: true });
  mkdirSync(join(cell, "inputs"), { recursive: true });
  mkdirSync(join(cell, role === "witch" ? "engine" : "out"), { recursive: true });
  writeFileSync(join(cell, "inputs", "rulebook.md"), "# Rules\n");
  if (role) writeFileSync(join(cell, ".kiro", "coven-cell.json"), JSON.stringify({ role, letter: "a", subject: "hex" }));
  return cell;
}

before(() => {
  root = mkdtempSync(join(tmpdir(), "coven-guard-test-"));
  outside = join(root, "repo");
  mkdirSync(join(outside, "games", "hearts"), { recursive: true });
  writeFileSync(join(outside, "games", "hearts", "rulebook.md"), "secret");
  witchCell = makeCell("cell-witch", "witch");
  hecateCell = makeCell("cell-hecate", "hecate");
  bareCell = makeCell("cell-bare", null);
  symlinkSync(join(outside, "games"), join(witchCell, "engine", "peek"));
});
after(() => rmSync(root, { recursive: true, force: true }));

function run(cell, tool_name, tool_input, rawStdin) {
  const stdin = rawStdin ?? JSON.stringify({ hook_event_name: "PreToolUse", cwd: cell, session_id: "t", tool_name, tool_input });
  const r = spawnSync(process.execPath, [GUARD], { input: stdin, encoding: "utf8" });
  return { code: r.status, err: r.stderr };
}
const allows = (cell, tool, input) => {
  const r = run(cell, tool, input);
  assert.equal(r.code, 0, `expected allow for ${tool} ${JSON.stringify(input)}, got: ${r.err}`);
};
const blocks = (cell, tool, input, why) => {
  const r = run(cell, tool, input);
  assert.equal(r.code, 2, `expected block for ${tool} ${JSON.stringify(input)}`);
  if (why) assert.match(r.err, why);
};
const sh = (command) => ({ command });

test("fails closed outside a cell, on bad input, and on unknown roles", () => {
  blocks(bareCell, "read_file", { path: "inputs/rulebook.md" }, /only runs inside a Coven cell/);
  assert.equal(run(witchCell, null, null, "not json").code, 2);
  const odd = makeCell("cell-odd", null);
  writeFileSync(join(odd, ".kiro", "coven-cell.json"), JSON.stringify({ role: "toString" }));
  blocks(odd, "read_file", { path: "inputs/rulebook.md" }, /Unknown cell role/);
});

test("reads stay inside the cell", () => {
  allows(witchCell, "read_file", { path: "inputs/rulebook.md" });
  allows(witchCell, "read_file", { path: join(witchCell, "inputs", "rulebook.md") });
  allows(witchCell, "read_file", { paths: ["inputs/rulebook.md", "engine/index.ts"] });
  blocks(witchCell, "read_file", { path: "../repo/games/hearts/rulebook.md" }, /outside this cell/);
  blocks(witchCell, "read_file", { path: join(outside, "games", "hearts", "rulebook.md") });
  blocks(witchCell, "read_file", { path: "~/.ssh/id_rsa" });
  blocks(witchCell, "read_file", { path: "file:///etc/hosts" });
  blocks(witchCell, "read_file", { target_file: "/etc/hosts" }, /outside this cell/);
  blocks(witchCell, "read_file", { some_new_field: "../repo/games/hearts/rulebook.md" });
});

test("a symlink can't lead out of the cell", () => {
  blocks(witchCell, "read_file", { path: "engine/peek/hearts/rulebook.md" }, /outside this cell/);
});

test("search and glob tools", () => {
  allows(witchCell, "grep_search", { pattern: "legal\\(", path: "engine" });
  allows(witchCell, "grep_search", { pattern: "/usr/bin" }); // a search pattern is text, not a place
  blocks(witchCell, "grep_search", { pattern: "x", path: ".." });
  allows(witchCell, "glob", { pattern: "engine/**/*.ts" });
  blocks(witchCell, "glob", { pattern: "/Users/**/rulebook.md" });
  blocks(witchCell, "glob", { pattern: "../**" });
});

test("witches write only in engine/, Hecate only in out/", () => {
  allows(witchCell, "fs_write", { path: "engine/index.ts", content: "import x from '../inputs/contract.ts'" });
  blocks(witchCell, "fs_write", { path: "inputs/rulebook.md", content: "x" }, /isn't writable/);
  blocks(witchCell, "str_replace", { path: ".kiro/guard/isolation.mjs", old_str: "a", new_str: "b" });
  blocks(witchCell, "fs_write", { path: "out/verdict.json", content: "{}" });
  blocks(witchCell, "fs_write", { content: "no path given" }, /names no path/);
  allows(hecateCell, "fs_write", { path: "out/verdict.json", content: "{}" });
  blocks(hecateCell, "fs_write", { path: "engine/index.ts", content: "x" });
  blocks(hecateCell, "delete_file", { path: "inputs/rulebook.md" });
});

test("edits whose text starts with a // comment are content, not a path (CLI V3 camelCase keys)", () => {
  // Seen in the first real summon, Dec 3: str_replace sends oldStr/newStr.
  const code = "// Feed the bonfire\nfor (const card of hand) {\n  actions.push({ feed: { card } });\n}";
  allows(witchCell, "str_replace", { path: "engine/index.ts", oldStr: code, newStr: code + "\n// done" });
  allows(witchCell, "fs_write", { path: "engine/index.ts", text: "// header\nexport default {};" });
  allows(witchCell, "fs_write", { path: "engine/index.ts", fileText: "/* block */ export default {};" });
  blocks(witchCell, "str_replace", { path: "inputs/rulebook.md", oldStr: "a", newStr: "b" }, /isn't writable/);
});

test("web, MCP, sub-agents and unknown tools are off", () => {
  blocks(witchCell, "web_search", { query: "hearts card game rules" }, /Web tools are off/);
  blocks(witchCell, "web_fetch", { url: "https://www.pagat.com" });
  blocks(witchCell, "mcp_cauldron_run_trial", {}, /MCP tools are off/);
  blocks(witchCell, "subagent", { agent: "x" }, /Sub-agents are off/);
  blocks(witchCell, "mystery_tool", { flag: true }, /isn't a tool the guard knows/);
  allows(witchCell, "introspect", { question: "what can you do" });
});

test("shell: allowed day-to-day commands", () => {
  for (const c of [
    "npm test",
    "npm t",
    "npm run test",
    "npm run node -- engine/selfplay.mjs",
    "npm run node -- engine/selfplay.mjs --games 200 > engine/out.json",
    "cd engine && npm test",
    "ls engine",
    "cat inputs/rulebook.md | grep -n trick",
    "mkdir -p engine/src && touch engine/src/index.ts",
    "echo done > engine/log.txt 2>&1",
    "echo '$HOME stays literal in single quotes'",
    "find engine -name '*.ts'",
    "cp inputs/rulebook.md engine/notes.md",
    "DEBUG=1 npm test",
    "node --version",
  ]) allows(witchCell, "execute_bash", sh(c));
});

test("shell: witch code runs only through the cell's npm scripts", () => {
  const cases = [
    ["node engine/selfplay.mjs", /npm run node --/],
    ["node --test engine/", /npm run node --/],
    ["node --permission --allow-fs-read=* engine/x.mjs", /npm run node --/],
    ["NODE_OPTIONS=--allow-fs-read=* npm test", /Setting NODE_OPTIONS/],
    ["npm_config_node_options=--x npm test", /Setting npm_config_node_options/],
    ["npm test -- --allow-fs-read=*", /no other options/],
    ["npm run node -- --allow-fs-read=* engine/x.mjs", /no other options/],
    ["npm run node engine/x.mjs", /no other options/],
    ["npm run node -- ../repo/x.mjs", /outside this cell/],
    ["npm exec left-pad", /no other options/],
  ];
  for (const [c, why] of cases) blocks(witchCell, "execute_bash", sh(c), why);
});

test("shell: programs that read or write files the guard can't see are gone", () => {
  for (const c of ["sed 'r /etc/passwd' engine/a.ts", "sed -n 1,5p inputs/rulebook.md", "rg --pre=sh x engine", "jq -L/etc . engine/a.json"]) {
    blocks(witchCell, "execute_bash", sh(c), /isn't available in a cell/);
  }
});

test("shell: escapes and dangerous programs", () => {
  const cases = [
    ["cat ../repo/games/hearts/rulebook.md", /outside this cell/],
    ["ls ..", /outside this cell/],
    ["cd .. && ls", /outside this cell/],
    ["cat ~/.aws/credentials", /outside this cell/],
    ["cat $HOME/.ssh/id_rsa", /Shell variables/],
    ["cat `echo /etc/hosts`", /command substitution/],
    ["diff <(cat a) b", /Process substitution/],
    ["git log", /"git" isn't available/],
    ["curl https://example.com", /"curl" isn't available/],
    ["bash -c 'cat /etc/hosts'", /"bash" isn't available/],
    ["/bin/cat inputs/rulebook.md", /by name, not by path/],
    ["node -e \"require('fs').readFileSync('/etc/hosts')\"", /npm run node --/],
    ["node", /npm run node --/],
    ["npm install left-pad", /Only "npm test"/],
    ["find . -name x -exec cat {} ;", /find can only list/],
    ["echo x > inputs/rulebook.md", /isn't writable/],
    ["echo x>inputs/rulebook.md", /isn't writable/],
    ["echo x 2>inputs/rulebook.md", /isn't writable/],
    ["echo x &>inputs/rulebook.md", /isn't writable/],
    ["cat < ../repo/games/hearts/rulebook.md", /outside this cell/],
    ["rm inputs/rulebook.md", /isn't writable/],
    ["mv inputs/rulebook.md engine/x", /isn't writable/],
    ["rm -r inputs", /isn't writable/],
    ["ls; cat /etc/passwd", /outside this cell/],
    ["true && kiro-cli chat", /"kiro-cli" isn't available/],
    ["echo 'unclosed", /unbalanced quotes/],
    ["grep --file=/etc/hosts x engine", /outside this cell/],
  ];
  for (const [c, why] of cases) blocks(witchCell, "execute_bash", sh(c), why);
});

test("shell: a working directory outside the cell is refused", () => {
  blocks(witchCell, "execute_bash", { command: "ls", working_dir: outside }, /outside this cell/);
});

test("blocked calls are logged inside the cell", () => {
  run(witchCell, "web_search", { query: "logged" });
  const log = join(witchCell, ".kiro", "guard.log");
  assert.ok(existsSync(log));
  assert.match(readFileSync(log, "utf8"), /"tool":"web_search"/);
});

test("every call goes to audit.log, with paths or the command but no file contents", () => {
  const cell = makeCell("cell-audit", "witch");
  run(cell, "fs_write", { path: "engine/index.ts", content: "SECRET-CONTENT" });
  run(cell, "read_file", { path: "../repo/games/hearts/rulebook.md" });
  run(cell, "execute_bash", sh("npm test"));
  run(cell, "web_fetch", { url: "https://example.com" });
  const raw = readFileSync(join(cell, ".kiro", "audit.log"), "utf8");
  assert.doesNotMatch(raw, /SECRET-CONTENT/);
  const lines = raw.trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(
    lines.map(({ tool, decision, paths, command }) => ({ tool, decision, paths, command })),
    [
      { tool: "fs_write", decision: "allow", paths: ["engine/index.ts"], command: undefined },
      { tool: "read_file", decision: "block", paths: ["../repo/games/hearts/rulebook.md"], command: undefined },
      { tool: "execute_bash", decision: "allow", paths: undefined, command: "npm test" },
      { tool: "web_fetch", decision: "block", paths: [], command: undefined },
    ],
  );
  assert.ok(lines.every((l) => typeof l.at === "string"));
  assert.match(lines[1].reason, /outside this cell/);
});
