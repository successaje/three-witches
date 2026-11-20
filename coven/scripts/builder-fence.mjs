#!/usr/bin/env node
// Builder fence. A Kiro PreToolUse hook for the sessions that build this repo
// (.kiro/hooks/builder-fence.json). It is not the cell guard: witches and Hecate
// run in cells outside the repo, where this hook doesn't load.
//
// It protects the benchmark and the isolation setup from the builder:
//   - The answer keys in apps/*/benchmark/ are for people only (product rule 7).
//     A builder that read them could tune the product to the known answers.
//     No tool may read or write them, and no shell command may name them.
//   - The benchmark texts, the generated Hex copy, the witches' engines (rule 6),
//     the guard logs, the isolation guard, the agent profiles and prompts, and
//     this fence may not be written by an agent.
//
// .kiroignore also hides the answer keys from Kiro's reads and searches. This
// hook adds the writes, the shell, and the files .kiroignore can't cover.
//
// It fences against mistakes, not against a determined adversary. A recursive
// grep from a parent folder, for example, isn't caught. So, unlike the cell
// guard, it fails open: if the event can't be read, it warns (exit 1) and lets
// the call through, rather than stopping every tool in the IDE.
//
// Exit 0 allows the call. Exit 2 blocks it and sends stderr to the agent.

import { readFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const NO_ACCESS = [/^apps\/[^/]+\/benchmark(\/|$)/];
const NO_WRITE = [
  /^apps\/tabletop\/games\/(hearts|wicks-and-wraiths)\/rulebook\.md$/,
  /^apps\/tabletop\/games\/hex(\/|$)/,
  /^apps\/promo\/stores\/demo\/(promotions\.md|catalog\.csv)$/,
  /^witches(\/|$)/,
  /^reports\/guard(\/|$)/,
  /^\.kiro\/(agents|prompts)(\/|$)/,
  /^\.kiro\/hooks\/builder-fence\.json$/,
  /^\.kiroignore$/,
  /^coven\/scripts\/(isolation|builder-fence)\.mjs$/,
  /^coven\/cell\/sandbox\.json$/,
];
// Shell commands that can change a file they name.
const SHELL_WRITES =
  />|\bsed\s+(-\w*i|--in-place)|\b(rm|mv|cp|tee|truncate|touch|dd|install|ln|chmod|unlink)\b|\bperl\s+-\w*i|\bgit\s+(checkout|restore|reset|stash|apply|am|mv|rm|clean)\b/;

// CLI V3 tool IDs are snake_case (execute_bash); the IDE has used camelCase (executeBash).
const SHELL_TOOLS = /^(execute_?bash|execute_?pwsh|execute_?cmd|shell|bash)$/i;
const WRITE_TOOLS = /(write|append|replace|edit|delete|remove|create|move|rename|mkdir|patch|insert)/i;
const PATH_KEYS = /^(path|paths|file|files|file_path|filepath|filename|target_file|dir|directory|target|target_path|source|source_path|dest|destination|old_path|new_path|uri)$/i;
const CONTENT_KEYS = /^(content|contents|text|file_?text|new_?str|old_?str|new_?string|old_?string|insert_?text|pattern|patterns|query|regex|description|explanation|summary|message|reason|diff|patch|command|cmd)$/i;
const looksLikePath = (s) => /^(\/|\.{1,2}\/|file:\/\/)/.test(s) || /^[\w@.-]+(\/[\w@.*?{}[\]-]*)+\/?$/.test(s);

const ANSWERS =
  "The benchmark answer keys in apps/*/benchmark/ are for people only (product rule 7). Reading them would let the product be tuned to known answers. Carry on without them.";
const FROZEN = (p) =>
  `${p} is part of the benchmark or the isolation setup, which the owner controls. Don't change it. If you think it needs a change, stop and say in chat what you would change and why.`;

function collectPaths(value, key, out = []) {
  if (Array.isArray(value)) value.forEach((v) => collectPaths(v, key, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) collectPaths(v, k, out);
  else if (typeof value === "string" && (PATH_KEYS.test(key) || (!CONTENT_KEYS.test(key) && looksLikePath(value)))) out.push(value);
  return out;
}

// Repo-relative, forward-slash form of a path, or null if it's outside the repo.
function inRepo(p, root) {
  const rel = relative(root, resolve(root, p.replace(/^file:\/\//, "")));
  if (rel.startsWith("..") || isAbsolute(rel)) return null;
  return rel.split(sep).join("/");
}

// Returns a reason to block, or null to allow.
export function check(event) {
  const root = resolve(event.cwd ?? process.cwd());
  const tool = String(event.tool_name ?? "");
  const input = event.tool_input ?? {};

  if (SHELL_TOOLS.test(tool)) {
    const command = String(input.command ?? input.cmd ?? "");
    if (/\bbenchmark\/|\/benchmark\b/.test(command)) return ANSWERS;
    if (SHELL_WRITES.test(command)) {
      // Treat every word that isn't a flag as a possible path, so "rm -r witches" counts too.
      const words = command.split(/[\s'"=<>|;&()]+/).filter((w) => w && !w.startsWith("-"));
      for (const w of words) {
        const rel = inRepo(w, root);
        if (rel && NO_WRITE.some((r) => r.test(rel))) return FROZEN(rel);
      }
    }
    return null;
  }

  const writes = WRITE_TOOLS.test(tool);
  for (const p of collectPaths(input, "")) {
    const rel = inRepo(p, root);
    if (rel === null) continue;
    if (NO_ACCESS.some((r) => r.test(rel))) return ANSWERS;
    if (writes && NO_WRITE.some((r) => r.test(rel))) return FROZEN(rel);
  }
  return null;
}

function main() {
  let event;
  try {
    event = JSON.parse(readFileSync(0, "utf8"));
  } catch (err) {
    process.stderr.write(`builder fence: couldn't read the hook event (${err.message}); letting the call through.\n`);
    process.exit(1);
  }
  const reason = check(event);
  if (reason) {
    process.stderr.write(`Blocked by the builder fence: ${reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
