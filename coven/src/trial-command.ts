// trial-command.ts — the `coven trial` command.
//
// Loads three witch engines, runs conformance checks, executes N trials, and
// writes a report with clusters, coverage, and replays.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, basename, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateGrimoire, type Grimoire } from "./grimoire-schema.ts";
import { generateInput } from "./inputs.ts";
import { runConformance, type ConformanceResult } from "./conformance/index.ts";
import { runCauldron, checkMargins, type MarginFinding, type CompareMode } from "./cauldron/index.ts";

import { normalizeEngine, type NormalizeLog } from "./cauldron/normalize.ts";

const REPO = fileURLToPath(new URL("../../", import.meta.url));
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
  let compareMode: CompareMode = "behaviour";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--games" && i + 1 < args.length) {
      gameCount = Number.parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === "--compare" && i + 1 < args.length) {
      const mode = args[i + 1];
      if (mode !== "full" && mode !== "behaviour") {
        console.error('--compare must be "full" or "behaviour"');
        process.exit(1);
      }
      compareMode = mode;
      i++;
    } else if (!subjectPath) {
      subjectPath = args[i];
    }
  }

  if (!subjectPath) {
    console.error("Usage: coven trial <subjectPath> [--games N] [--compare behaviour|full]");
    process.exit(1);
  }

  subjectPath = resolve(subjectPath);
  const subject = subjectPath;

  console.log(`Running trial for ${subject} with ${gameCount} games (compare: ${compareMode})...\n`);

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
  const conformanceResults: Record<WitchLabel, ConformanceResult[]> = { a: [], b: [], c: [] };
  // In behaviour mode an observation that uses names outside the Grimoire is
  // bookkeeping, not a reading of the rules, so it's a warning, not an exclusion.
  const warnings: Partial<Record<WitchLabel, string[]>> = {};
  const excluded: Partial<Record<WitchLabel, string[]>> = {};

  for (const letter of ["a", "b", "c"] as WitchLabel[]) {
    const engine = engines[letter];
    if (!engine) {
      excluded[letter] = ["engine not loaded"];
      console.log(`[${letter}] ✗ Engine not loaded`);
      continue;
    }
    const results = runConformance(engine, config, conformanceInputs, grimoire);
    conformanceResults[letter] = results;
    const soft = (r: ConformanceResult) => compareMode === "behaviour" && r.check === "schema";
    const fatal = results.filter((r) => !r.ok && !soft(r)).map((r) => `${r.check}: ${"reason" in r ? r.reason : ""}`);
    const warned = results.filter((r) => !r.ok && soft(r)).map((r) => `${r.check}: ${"reason" in r ? r.reason : ""}`);
    if (warned.length) warnings[letter] = warned;
    if (fatal.length) {
      excluded[letter] = fatal;
      console.log(`[${letter}] ✗ Excluded:`);
      for (const f of fatal) console.log(`  - ${f}`);
    } else {
      passing.push(letter);
      console.log(`[${letter}] ✓ Passed${warned.length ? " (warnings: " + warned.join("; ") + ")" : ""}`);
    }
  }

  if (passing.length < 2) {
    console.error(
      `\nError: Need at least 2 engines to pass conformance, only ${passing.length} passed.`,
    );
    process.exit(1);
  }

  // With two engines, the missing slot mirrors the second one, so every split
  // is between the two real engines. The report names the mirror.
  const mirrored = (["a", "b", "c"] as WitchLabel[]).find((l) => !passing.includes(l));
  // In behaviour mode, read every engine's actions in the Grimoire's spelling (see normalize.ts).
  const normalizeLogs: Partial<Record<WitchLabel, NormalizeLog>> = {};
  const prepared = (l: WitchLabel): WitchEngine => {
    const engine = engines[l]!;
    if (compareMode !== "behaviour") return engine;
    const log: NormalizeLog = { rewrites: {} };
    normalizeLogs[l] = log;
    return normalizeEngine(engine, grimoire.actions as Record<string, Record<string, unknown>>, log);
  };
  const ready = Object.fromEntries(passing.map((l) => [l, prepared(l)])) as Partial<Record<WitchLabel, WitchEngine>>;
  // The mirror gets its own wrapper and an unreported log, so rewrites aren't counted twice.
  const mirrorOf = (l: WitchLabel): WitchEngine =>
    compareMode === "behaviour"
      ? normalizeEngine(engines[l]!, grimoire.actions as Record<string, Record<string, unknown>>, { rewrites: {} })
      : engines[l]!;
  const slot = (l: WitchLabel): WitchEngine => ready[l] ?? mirrorOf(passing[1]);
  const cauldronEngines = { a: slot("a"), b: slot("b"), c: slot("c") };
  if (mirrored) console.log(`\nRunning with ${passing.map((l) => l.toUpperCase()).join(" and ")}; ${mirrored.toUpperCase()} is excluded.`);

  // Discover and load input generator
  let inputGenerator: (grimoire: Grimoire, seed: number) => Input;
  let catalogRows: Array<{ sku: string; name: string; category: string; price: number; unit_cost: number }> | null = null;
  const appRoot = resolve(subjectPath, "../..");
  const generatorPath = resolve(appRoot, "src", "carts.ts");

  if (existsSync(generatorPath)) {
    console.log("Using domain-specific input generator from", generatorPath);
    try {
      const url = pathToFileURL(generatorPath).href;
      const mod = await import(url);
      // Load catalog for promo generators
      const catalogPath = resolve(subjectPath, "catalog.csv");
      if (existsSync(catalogPath)) {
        const catalogCsv = readFileSync(catalogPath, "utf8");
        catalogRows = mod.parseCatalog(catalogCsv);
        inputGenerator = (g, s) => mod.generateCartInput(g, catalogRows, s);
      } else {
        console.warn("Catalog not found, falling back to default generator");
        inputGenerator = generateInput;
      }
    } catch (err) {
      console.warn(`Failed to load custom generator: ${(err as Error).message}`);
      inputGenerator = generateInput;
    }
  } else {
    inputGenerator = generateInput;
  }

  // Generate inputs
  console.log(`\nGenerating ${gameCount} inputs...`);
  const inputs: Input[] = [];
  const seeds: number[] = [];
  for (let i = 1; i <= gameCount; i++) {
    seeds.push(i);
    inputs.push(inputGenerator(grimoire, i));
  }

  // Run cauldron
  console.log("Running trials...");
  const result = runCauldron(cauldronEngines, { inputs, seeds, shrink: true, compare: compareMode });
  if (mirrored) {
    // Every split is between the two real engines; say so plainly.
    for (const cluster of result.clusters) cluster.signature.splitPattern = passing.map((l) => l.toUpperCase()).join(" vs ") as typeof cluster.signature.splitPattern;
  }

  // Check for margin findings (promo only)
  let marginFindings: MarginFinding[] = [];
  if (catalogRows) {
    console.log("Checking for margin findings...");
    marginFindings = checkMargins(cauldronEngines, inputs, seeds, catalogRows);
  }

  // Write report
  const reportsPath = resolve(REPO, "reports", "trials");
  mkdirSync(reportsPath, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = resolve(reportsPath, `${basename(subject)}-${timestamp}.json`);

  const report = {
    date: new Date().toISOString(),
    subject: relative(REPO, subjectPath),
    engines: passing,
    compare: compareMode,
    excluded,
    warnings,
    actionRewrites: Object.fromEntries(Object.entries(normalizeLogs).filter(([, log]) => Object.keys(log!.rewrites).length).map(([l, log]) => [l, log!.rewrites])),
    totalGames: result.totalGames,
    gamesDiverged: result.gamesDiverged,
    agreementRate: 1 - result.gamesDiverged / result.totalGames,
    clusters: result.clusters,
    coverage: result.coverage,
    marginFindings: marginFindings.length > 0 ? marginFindings : undefined,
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

  if (marginFindings.length > 0) {
    console.log(`\nMargin findings (${marginFindings.length}):\n`);
    for (const finding of marginFindings) {
      const lossStr = `$${(finding.loss / 100).toFixed(2)}`;
      const costStr = `$${(finding.cost / 100).toFixed(2)}`;
      console.log(
        `  ${finding.kind.padEnd(10)} loss=${lossStr.padStart(8)} cost=${costStr.padStart(8)} seed=${finding.seed}`,
      );
    }
  }

  console.log(`\nReport written to ${reportPath}`);
}
