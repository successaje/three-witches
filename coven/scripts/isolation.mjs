#!/usr/bin/env node
// Isolation guard for witch and Hecate cells. Runs as a Kiro PreToolUse hook.
//
// A cell is a throwaway Kiro workspace that holds only what one agent may see
// (see coven/cell/README.md). The summon script creates it, writes
// .kiro/coven-cell.json, copies this file to .kiro/guard/isolation.mjs, and
// starts kiro-cli with the cell as its working directory. Kiro runs command
// hooks in the workspace root and sends the event as JSON on stdin.
//
// Exit 0 allows the tool call. Exit 2 blocks it and returns stderr to the agent.
// Kiro treats any other exit code as a warning and lets the call run, so every
// failure path here exits 2: the guard fails closed.
//
// This guard covers Kiro's tools. Code that a witch's own scripts run under
// node is contained by Kiro's command sandbox, not by this file.

import { readFileSync, realpathSync, existsSync, appendFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { homedir } from "node:os";

const WRITABLE = { witch: ["engine"], hecate: ["out"] };

// Shell programs a cell may run. Anything else is blocked.
// Not here on purpose: sed (its r and w commands read and write any file, and the
// guard can't see inside a sed script), rg (--pre runs a program on each file)
// and jq (-L and import read files the guard can't see). The file tools do
// their jobs.
const PROGRAMS = new Set([
  "node", "npm", "ls", "cat", "head", "tail", "wc", "grep", "find",
  "sort", "uniq", "diff", "cut", "tr", "mkdir", "touch", "cp", "mv", "rm",
  "echo", "printf", "pwd", "true", "false", "test", "[", "cd",
]);
const WRITE_PROGRAMS = new Set(["mkdir", "touch", "rm"]);
const NO_PATH_PROGRAMS = new Set(["echo", "printf", "pwd", "true", "false"]);
const FIND_ACTION_FLAGS = new Set(["-exec", "-execdir", "-ok", "-okdir", "-delete", "-fprint", "-fprintf", "-fls"]);
// Kiro's sandbox blocks the network but not file reads (Day 1, Nov 23). So code a
// witch writes runs only through the cell's npm scripts, which start node with its
// permission model: read the cell, write engine/, nothing else.
const RUN_SCRIPT = 'Run tests with "npm test" and any other script with "npm run node -- engine/<file>". Plain node isn\'t allowed in a cell, because the npm scripts are what keep your code inside it.';
// Environment variables that would change how node or npm run.
const RUNTIME_ENV = /^(NODE_|NPM_)/i;

const HARMLESS_TOOLS = /^(introspect|tool_search|todo_list|todo|thinking|think)$/;
const SHELL_TOOLS = /^(execute_bash|execute_pwsh|execute_cmd|shell|bash)$/;
const WRITE_TOOLS = /(write|append|replace|edit|delete|remove|create|move|rename|mkdir|patch|insert)/i;
const GLOB_TOOLS = /glob|file_search/i;
const PATH_KEYS = /^(path|paths|file|files|file_path|filepath|filename|target_file|dir|directory|cwd|working_dir|working_directory|target|target_path|source|source_path|dest|destination|old_path|new_path|glob|include|root|uri)$/i;
// Keys whose strings are code, prose or search text, never a location.
// CLI V3's str_replace sends oldStr/newStr (camelCase), so both spellings count.
const CONTENT_KEYS = /^(content|contents|text|file_?text|new_?str|old_?str|new_?string|old_?string|insert_?text|pattern|patterns|query|regex|description|explanation|summary|message|reason|diff|patch|command|cmd)$/i;
const looksLikePath = (s) =>
  /^(\/|~|\.{1,2}(\/|$)|file:\/\/)/.test(s) || /^[\w@.-]+(\/[\w@.*?{}[\]-]*)+\/?$/.test(s);

class Blocked extends Error {}
const block = (msg) => {
  throw new Blocked(msg);
};

// Resolves symlinks for the part of the path that exists, so a link inside the
// cell can't point the agent outside it.
function realish(p) {
  let head = p;
  const tail = [];
  while (!existsSync(head)) {
    const parent = dirname(head);
    if (parent === head) break;
    tail.unshift(relative(parent, head));
    head = parent;
  }
  let real = head;
  try {
    real = realpathSync(head);
  } catch {}
  return tail.length ? join(real, ...tail) : real;
}

const inside = (child, parent) => {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};

function makePolicy(cell, role) {
  const writable = WRITABLE[role].map((d) => join(cell, d));
  const at = (p, base) => {
    if (typeof p !== "string" || p.length === 0) block("A tool call named an empty path.");
    let raw = p.replace(/^file:\/\//, "");
    if (raw === "~" || raw.startsWith("~/")) raw = join(homedir(), raw.slice(1));
    const literal = raw.split(/[*?[{]/)[0]; // for globs, check the fixed prefix
    return realish(resolve(base ?? cell, literal || "."));
  };
  return {
    read(p, base) {
      const abs = at(p, base);
      if (!inside(abs, cell)) block(`"${p}" is outside this cell. Only files in the cell are available.`);
      return abs;
    },
    write(p, base) {
      const abs = at(p, base);
      if (!writable.some((w) => inside(abs, w))) {
        block(`"${p}" isn't writable. Write only inside ${WRITABLE[role].map((d) => d + "/").join(", ")}.`);
      }
      return abs;
    },
  };
}

function collectPaths(value, key, globTool, out = []) {
  if (Array.isArray(value)) value.forEach((v) => collectPaths(v, key, globTool, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) collectPaths(v, k, globTool, out);
  } else if (typeof value === "string") {
    if (PATH_KEYS.test(key) || (globTool && /^patterns?$/i.test(key))) out.push(value);
    else if (!CONTENT_KEYS.test(key) && looksLikePath(value)) out.push(value);
  }
  return out;
}

// Splits a command into pipeline segments and words. Redirect operators become
// their own words ("2>", ">>", "<", "2>&1"). Rejects anything that makes the
// shell run code or expand text the guard can't see: $, backticks, <( ), >( ).
function tokenize(command) {
  const segments = [[]];
  let tok = null;
  let quote = null;
  const push = () => {
    if (tok !== null) segments.at(-1).push(tok);
    tok = null;
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      else tok += c;
      continue;
    }
    if (c === "\\") {
      tok = (tok ?? "") + (command[i + 1] ?? "");
      i++;
      continue;
    }
    if (c === "$" || c === "`") block("Shell variables and command substitution aren't allowed in a cell.");
    if (quote === '"') {
      if (c === '"') quote = null;
      else tok += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      tok = tok ?? "";
      continue;
    }
    if (c === ">" || c === "<") {
      if (command[i + 1] === "(") block("Process substitution isn't allowed in a cell.");
      let op = c;
      if (tok !== null && /^(\d+|&)$/.test(tok)) {
        op = tok + c;
        tok = null;
      } else push();
      if (c === ">" && command[i + 1] === ">") op += command[++i];
      if (command[i + 1] === "&" && /\d/.test(command[i + 2] ?? "")) {
        op += command[i + 1] + command[i + 2];
        i += 2;
      }
      segments.at(-1).push(op);
      continue;
    }
    if (c === "&" && command[i + 1] === ">") {
      push();
      tok = "&";
      continue;
    }
    if (c === ";" || c === "|" || c === "&" || c === "\n") {
      push();
      if (segments.at(-1).length) segments.push([]);
      continue;
    }
    if (/\s/.test(c)) {
      push();
      continue;
    }
    tok = (tok ?? "") + c;
  }
  if (quote) block("The command has unbalanced quotes.");
  push();
  return segments.filter((s) => s.length);
}

function checkShell(input, policy, cell) {
  const command = input.command ?? input.cmd;
  if (typeof command !== "string") block("The shell call has no command.");
  const startDir = input.cwd ?? input.working_dir ?? input.working_directory;
  let cwd = startDir ? policy.read(startDir) : cell;
  for (const words of tokenize(command)) {
    const args = [];
    for (let i = 0; i < words.length; i++) {
      const m = words[i].match(/^(\d*|&)(>>?|<)(&\d)?$/);
      if (!m) {
        args.push(words[i]);
        continue;
      }
      if (m[3]) continue; // 2>&1 and friends only copy a file descriptor
      const target = words[++i];
      if (target === undefined) block("A redirect has no target.");
      if (target === "/dev/null") continue;
      if (m[2] === "<") policy.read(target, cwd);
      else policy.write(target, cwd);
    }
    while (args.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(args[0])) {
      const name = args.shift().split("=")[0];
      if (RUNTIME_ENV.test(name)) block(`Setting ${name} isn't allowed in a cell. ${RUN_SCRIPT}`);
    }
    if (!args.length) continue;
    const [prog, ...rest] = args;
    if (prog.includes("/")) block(`Run programs by name, not by path: "${prog}".`);
    if (!PROGRAMS.has(prog)) block(`"${prog}" isn't available in a cell. Allowed: ${[...PROGRAMS].join(", ")}.`);
    if (NO_PATH_PROGRAMS.has(prog)) continue;
    if (prog === "cd") {
      cwd = policy.read(rest[0] ?? cell, cwd);
      continue;
    }
    if (prog === "node") {
      if (rest.length === 1 && /^(--version|-v|--help|-h)$/.test(rest[0])) continue;
      block(RUN_SCRIPT);
    }
    if (prog === "npm") {
      checkNpm(rest, policy, cwd);
      continue;
    }
    if (prog === "find" && rest.some((a) => FIND_ACTION_FLAGS.has(a))) block("find can only list files in a cell.");
    for (const a of rest.filter((x) => /^--?[^=]+=/.test(x))) {
      const v = a.slice(a.indexOf("=") + 1);
      if (looksLikePath(v)) policy.read(v, cwd);
    }
    const operands = rest.filter((a) => !a.startsWith("-"));
    operands.forEach((a, idx) => {
      const isLast = idx === operands.length - 1;
      const writes =
        WRITE_PROGRAMS.has(prog) ||
        ((prog === "cp" || prog === "mv") && isLast) ||
        (prog === "mv" && !isLast); // moving a file also removes it from where it was
      if (writes) policy.write(a, cwd);
      else policy.read(a, cwd);
    });
  }
}

// npm runs only the cell's own package.json scripts, which the agent can't edit,
// and takes no options, so nothing can widen node's permissions. The one
// argument allowed is the file for "npm run node -- <file>"; anything after the
// file reaches the script, not node.
function checkNpm(rest, policy, cwd) {
  const [sub, ...more] = rest;
  if ((sub === "test" || sub === "t") && more.length === 0) return;
  if (sub === "run" && more.length === 1 && more[0] !== "node") return;
  if (sub === "run" && more[0] === "node" && more[1] === "--" && more[2] && !more[2].startsWith("-")) {
    policy.read(more[2], cwd);
    return;
  }
  block(`Only "npm test", "npm run <script>" and "npm run node -- <file>" are allowed in a cell, with no other options. ${RUN_SCRIPT}`);
}

// What the audit log records about a call: the command, or the paths it names.
// Never file contents, which can be large and are the agent's own work.
function summarize(tool, input) {
  if (!input || typeof input !== "object") return {};
  if (SHELL_TOOLS.test(tool)) {
    const command = input.command ?? input.cmd;
    return typeof command === "string" ? { command: command.slice(0, 1000) } : {};
  }
  return { paths: collectPaths(input, "", GLOB_TOOLS.test(tool)).map((p) => p.slice(0, 300)) };
}

function decide(event, cell, role) {
  const policy = makePolicy(cell, role);
  const tool = String(event.tool_name ?? "");
  const input = event.tool_input ?? {};
  if (!tool) block("The hook event has no tool_name.");
  if (/web|fetch|http|browse/i.test(tool)) block("Web tools are off in a cell. Work from the rulebook alone.");
  if (/^mcp_/i.test(tool) || tool.startsWith("@")) block("MCP tools are off in a cell.");
  if (/subagent|delegate|^agent/i.test(tool)) block("Sub-agents are off in a cell.");
  if (HARMLESS_TOOLS.test(tool)) return;
  if (SHELL_TOOLS.test(tool)) return checkShell(input, policy, cell);
  const paths = collectPaths(input, "", GLOB_TOOLS.test(tool));
  const writes = WRITE_TOOLS.test(tool);
  if (paths.length === 0) {
    if (writes) block(`${tool} names no path, so the guard can't check it.`);
    if (/grep|search|find|glob|list|read/i.test(tool)) return; // these default to the cell root
    block(`${tool} isn't a tool the guard knows, and it names no path.`);
  }
  for (const p of paths) (writes ? policy.write : policy.read)(p);
}

// guard.log holds blocked calls in full. audit.log holds one line for every
// call the guard saw, allowed or blocked, so a run can be checked afterwards.
function log(cell, file, entry) {
  try {
    appendFileSync(join(cell, ".kiro", file), JSON.stringify(entry) + "\n");
  } catch {}
}

function main() {
  let cell = null;
  let event = {};
  let tool = null;
  try {
    event = JSON.parse(readFileSync(0, "utf8"));
    tool = event?.tool_name ?? null;
    cell = realish(resolve(event.cwd ?? process.cwd()));
    const markerPath = join(cell, ".kiro", "coven-cell.json");
    if (!existsSync(markerPath)) {
      block("This agent only runs inside a Coven cell. Start it with the summon script, not directly.");
    }
    const marker = JSON.parse(readFileSync(markerPath, "utf8"));
    if (!Object.hasOwn(WRITABLE, marker.role)) block(`Unknown cell role "${marker.role}".`);
    decide(event, cell, marker.role);
    log(cell, "audit.log", { at: new Date().toISOString(), tool, decision: "allow", ...summarize(String(tool), event.tool_input) });
    process.exit(0);
  } catch (err) {
    const reason = err instanceof Blocked ? err.message : `guard error (${err?.message ?? err}), blocking to be safe`;
    if (cell) {
      const at = new Date().toISOString();
      log(cell, "guard.log", { at, tool, input: event?.tool_input ?? null, reason });
      log(cell, "audit.log", { at, tool, decision: "block", reason, ...summarize(String(tool), event?.tool_input) });
    }
    process.stderr.write(`Blocked by the Coven isolation guard: ${reason}\n`);
    process.exit(2);
  }
}

main();
