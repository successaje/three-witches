// summon/index.ts — the summon script for witch and Hecate cells.
//
// Implements the steps in coven/cell/README.md exactly.
// Used by apps/tabletop and apps/promo.

import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

// ---------------------------------------------------------------------------
// Subject lock
//
// Cells for one subject may run in parallel; cells for two subjects must not.

export class SubjectLockError extends Error {
  activeSubject: string;
  requested: string;
  
  constructor(activeSubject: string, requested: string) {
    super(
      `Cannot create a cell for "${requested}": cells for "${activeSubject}" already exist. ` +
        `Wait for those cells to finish or delete them before starting a different subject.`,
    );
    this.activeSubject = activeSubject;
    this.requested = requested;
  }
}

/** Find all active Coven cells under the system temp directory. */
function activeCells(): Array<{ path: string; subject: string }> {
  const tmp = tmpdir();
  const cells: Array<{ path: string; subject: string }> = [];
  try {
    for (const name of readdirSync(tmp)) {
      if (!/^coven-cell-[a-ch]-/.test(name)) continue;
      const cell = join(tmp, name);
      const markerPath = join(cell, ".kiro", "coven-cell.json");
      if (!existsSync(markerPath)) continue;
      try {
        const marker = JSON.parse(readFileSync(markerPath, "utf8"));
        if (marker.subject) cells.push({ path: cell, subject: marker.subject });
      } catch {}
    }
  } catch {}
  return cells;
}

/**
 * Assert that no cell for a different subject exists.
 * Throws SubjectLockError if one is found.
 */
export function assertSubjectLock(requestedSubject: string): void {
  const active = activeCells();
  for (const cell of active) {
    if (cell.subject !== requestedSubject) {
      throw new SubjectLockError(cell.subject, requestedSubject);
    }
  }
}

// ---------------------------------------------------------------------------
// Cell creation

export type WitchLetter = "a" | "b" | "c";
export type CellRole = "witch" | "hecate";

export interface WitchCellOptions {
  role: "witch";
  letter: WitchLetter;
  subject: string;
  /** Absolute path to the subject folder (e.g. apps/tabletop/games/hearts). */
  subjectPath: string;
  /** If true, copy the witch's previous engine back into the cell. */
  reSummon?: boolean;
}

export interface HecateCellOptions {
  role: "hecate";
  subject: string;
  subjectPath: string;
  /** cluster.json and answers.json to place in cluster/. */
  clusterJson: unknown;
  answersJson: unknown;
}

export type CellOptions = WitchCellOptions | HecateCellOptions;

export async function createCell(opts: CellOptions): Promise<string> {
  assertSubjectLock(opts.subject);

  const prefix = opts.role === "witch"
    ? `coven-cell-${(opts as WitchCellOptions).letter}-`
    : "coven-cell-h-";
  const cell = mkdtempSync(join(tmpdir(), prefix));

  // Core directories
  mkdirSync(join(cell, ".kiro", "agents"), { recursive: true });
  mkdirSync(join(cell, ".kiro", "prompts"), { recursive: true });
  mkdirSync(join(cell, ".kiro", "guard"), { recursive: true });
  mkdirSync(join(cell, ".kiro", "settings"), { recursive: true });
  mkdirSync(join(cell, "inputs"), { recursive: true });

  // Role-specific writable folder
  if (opts.role === "witch") {
    mkdirSync(join(cell, "engine"), { recursive: true });
  } else {
    mkdirSync(join(cell, "cluster"), { recursive: true });
    mkdirSync(join(cell, "out"), { recursive: true });
  }

  // Agent profile
  const agentName = opts.role === "witch"
    ? `witch-${(opts as WitchCellOptions).letter}`
    : "hecate";
  cpSync(
    join(REPO, ".kiro", "agents", `${agentName}.json`),
    join(cell, ".kiro", "agents", `${agentName}.json`),
  );

  // Prompt
  const promptName = opts.role === "witch" ? "witch.md" : "hecate.md";
  cpSync(
    join(REPO, ".kiro", "prompts", promptName),
    join(cell, ".kiro", "prompts", promptName),
  );

  // Isolation guard
  cpSync(
    join(REPO, "coven", "scripts", "isolation.mjs"),
    join(cell, ".kiro", "guard", "isolation.mjs"),
  );

  // Sandbox settings
  cpSync(
    join(REPO, "coven", "cell", "sandbox.json"),
    join(cell, ".kiro", "settings", "sandbox.json"),
  );

  // Inputs
  const { subjectPath } = opts;
  cpSync(join(subjectPath, "rulebook.md"), join(cell, "inputs", "rulebook.md"), { errorOnExist: false });
  // Promo: promotions.md + catalog.csv instead of rulebook.md
  if (existsSync(join(subjectPath, "promotions.md"))) {
    cpSync(join(subjectPath, "promotions.md"), join(cell, "inputs", "promotions.md"), { errorOnExist: false });
  }
  if (existsSync(join(subjectPath, "catalog.csv"))) {
    cpSync(join(subjectPath, "catalog.csv"), join(cell, "inputs", "catalog.csv"), { errorOnExist: false });
  }
  cpSync(join(subjectPath, "grimoire.json"), join(cell, "inputs", "grimoire.json"));
  // The contract — aliased to coven/src/contract.ts at build time
  cpSync(
    join(REPO, "coven", "src", "contract.ts"),
    join(cell, "inputs", "contract.ts"),
  );

  // Witch-only files
  if (opts.role === "witch") {
    // package.json (witch cell template)
    cpSync(join(REPO, "coven", "cell", "package.json"), join(cell, "package.json"));

    // Re-summon: copy the witch's existing engine back into the cell
    if ((opts as WitchCellOptions).reSummon) {
      const engineSrc = join(subjectPath, "witches", (opts as WitchCellOptions).letter);
      if (existsSync(engineSrc)) {
        cpSync(engineSrc, join(cell, "engine"), { recursive: true });
      }
    }
  }

  // Hecate-only files
  if (opts.role === "hecate") {
    const hecateOpts = opts as HecateCellOptions;
    writeFileSync(
      join(cell, "cluster", "cluster.json"),
      JSON.stringify(hecateOpts.clusterJson, null, 2),
    );
    writeFileSync(
      join(cell, "cluster", "answers.json"),
      JSON.stringify(hecateOpts.answersJson, null, 2),
    );
    // scenario-schema.json for Hecate
    const scenarioSchemaPath = join(REPO, "coven", "src", "scenario-schema.ts");
    // Export as JSON schema for Hecate's use
    const { ScenarioJsonSchema } = await importScenarioSchema();
    writeFileSync(
      join(cell, "inputs", "scenario-schema.json"),
      JSON.stringify(ScenarioJsonSchema, null, 2),
    );
  }

  // The cell marker — written last so the guard won't activate until the cell is ready
  writeFileSync(
    join(cell, ".kiro", "coven-cell.json"),
    JSON.stringify({
      role: opts.role,
      letter: opts.role === "witch" ? (opts as WitchCellOptions).letter : "h",
      subject: opts.subject,
      createdAt: new Date().toISOString(),
    }),
  );

  return cell;
}

async function importScenarioSchema() {
  const { ScenarioJsonSchema } = await import("../scenario-schema.ts");
  return { ScenarioJsonSchema };
}

// ---------------------------------------------------------------------------
// Run kiro-cli in a cell

export interface KiroRunOptions {
  cell: string;
  agentName: string;
  message: string;
  timeoutMs?: number;
}

export interface KiroRunResult {
  code: number | null;
  out: string;
  timedOut: boolean;
}

export function runKiroInCell(opts: KiroRunOptions): Promise<KiroRunResult> {
  const { cell, agentName, message, timeoutMs = 600_000 } = opts;
  return new Promise((resolve) => {
    let out = "";
    let timedOut = false;
    let settled = false;

    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, out, timedOut });
    };

    // Remove NODE_TEST_CONTEXT so the witch's npm test isn't skipped
    const { NODE_TEST_CONTEXT: _, ...env } = process.env as Record<string, string>;

    const child = spawn(
      "kiro-cli",
      [
        "chat",
        "--v3",
        "--no-interactive",
        "--sandbox",
        "--trust-all-tools",
        "--trust-workspace",
        "--agent",
        agentName,
        message,
      ],
      { cwd: cell, env: env as NodeJS.ProcessEnv, stdio: ["ignore", "pipe", "pipe"] },
    );

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);

    child.stdout?.on("data", (d: Buffer) => (out += d.toString()));
    child.stderr?.on("data", (d: Buffer) => (out += d.toString()));
    child.on("error", (err: Error) => { out += String(err); finish(null); });
    child.on("close", (code: number | null) => finish(code));
  });
}

/**
 * Disable inherited steering in a cell before running the agent.
 * As documented in coven/cell/README.md step 4.
 */
export function disableInheritedResources(cell: string): Promise<KiroRunResult> {
  return new Promise((resolve) => {
    let out = "";
    const child = spawn(
      "kiro-cli",
      ["settings", "--workspace", "chat.disableInheritingDefaultResources", "true"],
      { cwd: cell, stdio: ["ignore", "pipe", "pipe"] },
    );
    child.stdout?.on("data", (d: Buffer) => (out += d.toString()));
    child.stderr?.on("data", (d: Buffer) => (out += d.toString()));
    child.on("close", (code) => resolve({ code: code ?? null, out, timedOut: false }));
    child.on("error", (err: Error) => { out += String(err); resolve({ code: null, out, timedOut: false }); });
  });
}

// ---------------------------------------------------------------------------
// Copy-back engine and logs, then delete the cell

export interface CopyBackOptions {
  cell: string;
  letter: WitchLetter;
  subjectPath: string;
  reportsGuardPath: string;
}

export function copyBackAndDeleteCell(opts: CopyBackOptions): void {
  const { cell, letter, subjectPath, reportsGuardPath } = opts;

  // Copy engine/ → witches/<letter>/
  const engineSrc = join(cell, "engine");
  const engineDst = join(subjectPath, "witches", letter);
  if (existsSync(engineSrc)) {
    mkdirSync(engineDst, { recursive: true });
    cpSync(engineSrc, engineDst, { recursive: true });
  }

  // Copy guard and audit logs → reports/guard/
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (const logName of ["guard.log", "audit.log"]) {
    const src = join(cell, ".kiro", logName);
    if (existsSync(src)) {
      mkdirSync(reportsGuardPath, { recursive: true });
      const ext = logName.replace("log", "").replace(".", "");
      cpSync(src, join(reportsGuardPath, `${letter}-${timestamp}.${ext}.log`));
    }
  }

  // Delete the cell
  rmSync(cell, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// Messages (must stay exact — see coven/cell/README.md)

export const SUMMON_MESSAGES = {
  firstSummon:
    "Build your engine for the rulebook in inputs/. Follow your instructions: " +
    "write engine/READING.md first, then the engine and tests, and finish when npm test passes.",

  rulebook(diff: string): string {
    return (
      "The rulebook changed. Here is the diff. Update engine/READING.md first, " +
      "then the engine and tests, and finish when npm test passes.\n\n" +
      diff
    );
  },

  citation(params: {
    player: number;
    allowed: boolean;
    action: unknown;
    observation: unknown;
  }): string {
    const { player, allowed, action, observation } = params;
    const verb = allowed ? "allowed" : "refused";
    return (
      `At the state below it was ${player}'s turn and your engine ${verb} this action: ` +
      `${JSON.stringify(action)}. Quote the rulebook sentence, with its clause ID, that decides this. ` +
      `If no sentence decides it, say it was your choice and why. Answer only; don't change any files.\n` +
      JSON.stringify(observation, null, 2)
    );
  },

  fixRequest(params: { sentence: string; clause: string; request: string }): string {
    const { sentence, clause, request } = params;
    return (
      `Your engine contradicts this rule: "${sentence}" {#${clause}}. ` +
      `${request} Fix the engine to follow it without changing any other behaviour, ` +
      `and finish when npm test passes.`
    );
  },
} as const;
