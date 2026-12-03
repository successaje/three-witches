// summon-command.ts — the `coven summon` command.
//
// Summons witches a, b, and c in parallel, each in its own cell, following
// the contract in coven/cell/README.md exactly.

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createCell,
  disableInheritedResources,
  runKiroInCell,
  copyBackAndDeleteCell,
  SUMMON_MESSAGES,
  type WitchLetter,
} from "./summon/index.ts";

const TIMEOUT_MS = 40 * 60 * 1000; // 40 minutes

// Find repo root from coven package location
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

interface SummonResult {
  letter: WitchLetter;
  code: number | null;
  timedOut: boolean;
  hasEngine: boolean;
  output: string;
}

async function summonWitch(
  letter: WitchLetter,
  subjectPath: string,
  subject: string,
): Promise<SummonResult> {
  console.log(`[${letter}] Creating cell...`);
  const cell = await createCell({
    role: "witch",
    letter,
    subject,
    subjectPath,
    reSummon: false,
  });

  console.log(`[${letter}] Disabling inherited resources...`);
  await disableInheritedResources(cell);

  console.log(`[${letter}] Running Kiro...`);
  const result = await runKiroInCell({
    cell,
    agentName: `witch-${letter}`,
    message: SUMMON_MESSAGES.firstSummon,
    timeoutMs: TIMEOUT_MS,
  });

  console.log(`[${letter}] Copying back and cleaning up...`);
  const reportsGuardPath = resolve(REPO, "reports", "guard");
  mkdirSync(reportsGuardPath, { recursive: true });
  copyBackAndDeleteCell({ cell, letter, subjectPath, reportsGuardPath });

  // Check if engine/index.ts was created
  const { existsSync } = await import("node:fs");
  const enginePath = resolve(subjectPath, "witches", letter, "index.ts");
  const hasEngine = existsSync(enginePath);

  return {
    letter,
    code: result.code,
    timedOut: result.timedOut,
    hasEngine,
    output: result.out,
  };
}

export async function summonCommand(args: string[]): Promise<void> {
  if (args.length === 0) {
    console.error("Usage: coven summon <subjectPath>");
    process.exit(1);
  }

  const subjectPath = resolve(args[0]);
  const subject = subjectPath;

  console.log(`Summoning witches for ${subject}...\n`);

  const letters: WitchLetter[] = ["a", "b", "c"];
  const results = await Promise.all(
    letters.map((letter) => summonWitch(letter, subjectPath, subject)),
  );

  // Write logs
  const reportsPath = resolve(REPO, "reports", "summons");
  mkdirSync(reportsPath, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (const result of results) {
    const logPath = resolve(
      reportsPath,
      `${basename(subject)}-${result.letter}-${timestamp}.log`,
    );
    writeFileSync(logPath, result.output, "utf8");
  }

  // Print summary
  console.log("\n=== Summon Results ===\n");
  for (const result of results) {
    const status = result.timedOut
      ? "TIMEOUT"
      : result.code === 0
        ? "SUCCESS"
        : `EXIT ${result.code}`;
    const engine = result.hasEngine ? "✓ index.ts" : "✗ no index.ts";
    console.log(`Witch ${result.letter}: ${status.padEnd(12)} ${engine}`);
  }

  const allSucceeded = results.every((r) => r.code === 0 && r.hasEngine && !r.timedOut);
  process.exit(allSucceeded ? 0 : 1);
}
