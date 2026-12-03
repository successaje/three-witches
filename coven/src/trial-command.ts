// trial-command.ts — the `coven trial` command.
//
// Loads three witch engines, runs conformance checks, executes N trials, and
// writes a report with clusters, coverage, and replays.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { validateGrimoire, type Grimoire } from "./grimoire-schema.ts";
import { generateInput } from "./inputs.ts";
import { runConformance, type ConformanceResult } from "./conformance/index.ts";
import { runCauldron } from "./cauldron/index.ts";
import type { WitchEngine, Input, Config } from "./contract.ts";

type WitchLabel = "a" | "b" | "c";

interface EngineSet {
  a?: WitchEngine;
  b?: WitchEngine;
  c?: WitchEngine;
}

async function loadEngine(
  letter: WitchLabel,
  subjectPath: string,
): Promise<WitchEngine | null> {
  const enginePath = resolve(subjectPath, "witches", letter, "index.ts");
  if (!existsSync(enginePath)) {
    console.warn(`[${letter}] Engine not found: ${enginePath}`);
    return null;
  }
  try {
    const url = pathToFileURL(enginePath).href;
    const mod = await import(url);
    return mod.default as WitchEngine;
  } catch (err) {
    console.warn(`[${letter}] Failed to load engine: ${(err as Error).message}`);
    return null;
  }
}

function printConformanceResults(
  letter: WitchLabel,
  results: ConformanceResult[],
): boolean {
  const allPassed = results.every((r) => r.ok);
  if (allPassed) {
    console.log(`[${letter}] ✓ All conformance checks passed`);
    return true;
  }
  console.log(`[${letter}] ✗ Conformance failed:`);
  for (const result of results) {
    if (!result.ok) {
      console.log(`  - ${result.check}: ${result.reason}`);
    }
  }
  return false;
}

export async function trialCommand(args: string[]): Promise<void> {
  // Parse arguments
  let subjectPath: string | null = null;
  let gameCount = 1000;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--games" && i + 1 < args.length) {
      gameCount = Number.parseInt(args[i + 1], 10);
      i++;
    } else if (!subjectPath) {
      subjectPath = args[i];
    }
  }

  if (!subjectPath) {
    console.error("Usage: coven trial <subjectPath> [--games N]");
    process.exit(1);
  }

  subjectPath = resolve(subjectPath);
  const subject = subjectPath;

  console.log(`Running trial for ${subject} with ${gameCount} games...\n`);

  // Load and validate grimoire
  const grimoirePath = resolve(subjectPath, "grimoire.json");
  if (!existsSync(grimoirePath)) {
    console.error(`Error: grimoire.json not found at ${grimoirePath}`);
    process.exit(1);
  }

  let grimoire: Grimoire;
  try {
    const raw = JSON.parse(readFileSync(grimoirePath, "utf8"));
    grimoire = validateGrimoire(raw);
  } catch (err) {
    console.error(`Error: Invalid grimoire: ${(err as Error).message}`);
    process.exit(1);
  }

  // Load engines
  console.log("Loading engines...");
  const engines: EngineSet = {
    a: await loadEngine("a", subjectPath),
    b: await loadEngine("b", subjectPath),
    c: await loadEngine("c", subjectPath),
  };

  // Run conformance checks
  console.log("\nRunning conformance checks...");
  const config: Config = {};
  const conformanceInputs: Input[] = [];
  for (let i = 1; i <= 10; i++) {
    conformanceInputs.push(generateInput(grimoire, i));
  }

  const passing: WitchLabel[] = [];
  const conformanceResults: Record<WitchLabel, ConformanceResult[]> = {
    a: [],
    b: [],
    c: [],
  };

  for (const letter of ["a", "b", "c"] as WitchLabel[]) {
    const engine = engines[letter];
    if (!engine) {
      console.log(`[${letter}] ✗ Engine not loaded`);
      continue;
    }
    const results = runConformance(engine, config, conformanceInputs, grimoire);
    conformanceResults[letter] = results;
    if (printConformanceResults(letter, results)) {
      passing.push(letter);
    }
  }

  if (passing.length < 2) {
    console.error(
      `\nError: Need at least 2 engines to pass conformance, only ${passing.length} passed.`,
    );
    process.exit(1);
  }

  // Build engines object for cauldron (only passing engines)
  const cauldronEngines: { a: WitchEngine; b: WitchEngine; c: WitchEngine } | null =
    passing.length === 3 && engines.a && engines.b && engines.c
      ? { a: engines.a, b: engines.b, c: engines.c }
      : null;

  if (!cauldronEngines) {
    console.error("\nError: All three engines must pass to run trials.");
    process.exit(1);
  }

  // Generate inputs
  console.log(`\nGenerating ${gameCount} inputs...`);
  const inputs: Input[] = [];
  const seeds: number[] = [];
  for (let i = 1; i <= gameCount; i++) {
    seeds.push(i);
    inputs.push(generateInput(grimoire, i));
  }

  // Run cauldron
  console.log("Running trials...");
  const result = runCauldron(cauldronEngines, { inputs, seeds, shrink: true });

  // Write report
  const reportsPath = resolve(subjectPath, "reports", "trials");
  mkdirSync(reportsPath, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = resolve(reportsPath, `${basename(subject)}-${timestamp}.json`);

  const report = {
    date: new Date().toISOString(),
    subject,
    engines: passing,
    totalGames: result.totalGames,
    gamesDiverged: result.gamesDiverged,
    agreementRate: 1 - result.gamesDiverged / result.totalGames,
    clusters: result.clusters,
    coverage: result.coverage,
  };

  writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");

  // Print summary
  console.log("\n=== Trial Results ===\n");
  console.log(`Total games:      ${result.totalGames}`);
  console.log(`Games diverged:   ${result.gamesDiverged}`);
  console.log(
    `Agreement rate:   ${((1 - result.gamesDiverged / result.totalGames) * 100).toFixed(1)}%`,
  );
  console.log(`\nClusters (${result.clusters.length}):\n`);

  for (const cluster of result.clusters) {
    const freq = (cluster.frequency * 100).toFixed(2);
    const pattern = cluster.signature.splitPattern;
    const kind = cluster.signature.kind;
    const clauses = cluster.signature.clauseIds.join(", ");
    console.log(
      `  ${cluster.id.padEnd(16)} ${freq.padStart(5)}%  ${pattern.padEnd(10)} ${kind.padEnd(12)} [${clauses}]`,
    );
  }

  console.log(`\nReport written to ${reportPath}`);
}
