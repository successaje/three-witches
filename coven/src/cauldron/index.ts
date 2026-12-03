// cauldron/index.ts — the Cauldron: runs trials, clusters divergences, shrinks.
//
// The entry point for the trial pipeline. Run via worker threads (Node) or
// Web Workers (browser) — both use the same code.

import type { WitchEngine, Input } from "../contract.ts";
import type {
  Cluster,
  ClauseCoverage,
  Divergence,
  WitchLabel,
  ClusterSignature,
} from "./types.ts";
import { runTrial } from "./trial.ts";
import { CoverageTracker } from "./coverage.ts";
import { clusterSignatureKey, withCompareMode, type CompareMode } from "./compare.ts";
import { shrinkReplay, shorterReplay, runReplay } from "./shrink.ts";
import { canonicalize } from "../conformance/index.ts";

export type { Cluster, ClauseCoverage, Divergence };
export type { CompareMode } from "./compare.ts";
export { runReplay } from "./shrink.ts";
export { CoverageTracker } from "./coverage.ts";
export { checkMargins, type MarginFinding, type CatalogRow } from "./margin-check.ts";

// ---------------------------------------------------------------------------
// Cauldron run result

export interface CauldronResult {
  clusters: Cluster[];
  coverage: ClauseCoverage;
  totalGames: number;
  gamesDiverged: number;
}

// ---------------------------------------------------------------------------
// Main: run N games through three engines

interface Engines {
  a: WitchEngine;
  b: WitchEngine;
  c: WitchEngine;
}

export interface CauldronOptions {
  /** Pre-generated inputs (one per game). Length determines game count. */
  inputs: Input[];
  /** Seeds, parallel to inputs. */
  seeds: number[];
  stepLimit?: number;
  /** Shrink candidates: attempt to shorten replays for each cluster. */
  shrink?: boolean;
  /** What to compare at each step. Default "full". See compare.ts. */
  compare?: CompareMode;
}

export function runCauldron(engines: Engines, opts: CauldronOptions): CauldronResult {
  return withCompareMode(opts.compare ?? "full", () => runCauldronIn(engines, opts));
}

function runCauldronIn(engines: Engines, opts: CauldronOptions): CauldronResult {
  const { inputs, seeds, stepLimit = 2000, shrink = true } = opts;

  const tracker = new CoverageTracker();

  // cluster id → { cluster, count }
  const clusterMap = new Map<
    string,
    { cluster: Cluster; count: number }
  >();

  let gamesDiverged = 0;

  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    const seed = seeds[i] ?? i + 1;

    const { divergence, allCitations } = runTrial(engines, input, seed, stepLimit);

    // Accumulate citations for coverage
    for (const stepCites of allCitations) {
      for (const witch of ["a", "b", "c"] as WitchLabel[]) {
        tracker.record(witch, stepCites[witch]);
      }
    }

    if (!divergence) continue;
    gamesDiverged++;

    const sigKey = clusterSignatureKey(
      divergence.kind,
      divergence.splitPattern,
      divergence.actionType,
      divergence.clauseIds,
    );

    const existing = clusterMap.get(sigKey);
    if (existing) {
      existing.count++;
      // Keep the shorter replay
      const shorter = shorterReplay(existing.cluster.shortestReplay, divergence.replay);
      existing.cluster.shortestReplay = shorter;
      existing.cluster.frequency = existing.count / inputs.length;
    } else {
      const clusterId = `c${clusterMap.size + 1}-${sigKey.slice(0, 8).replace(/\W/g, "")}`;
      const sig: ClusterSignature = {
        kind: divergence.kind,
        splitPattern: divergence.splitPattern,
        actionType: divergence.actionType,
        clauseIds: divergence.clauseIds,
      };
      clusterMap.set(sigKey, {
        count: 1,
        cluster: {
          id: clusterId,
          signature: sig,
          shortestReplay: divergence.replay,
          frequency: 1 / inputs.length,
          totalGames: inputs.length,
          observations: divergence.observations,
          citations: divergence.citations,
        },
      });
    }
  }

  // Update total games on all clusters and optionally shrink
  const clusters: Cluster[] = [];
  for (const { cluster, count } of clusterMap.values()) {
    cluster.frequency = count / inputs.length;
    cluster.totalGames = inputs.length;

    if (shrink) {
      const targetKey = clusterSignatureKey(
        cluster.signature.kind,
        cluster.signature.splitPattern,
        cluster.signature.actionType,
        cluster.signature.clauseIds,
      );
      const shrunk = shrinkReplay(engines, cluster.shortestReplay, targetKey);
      // A shrunk replay is never longer than the original
      if (shrunk.steps.length <= cluster.shortestReplay.steps.length) {
        cluster.shortestReplay = shrunk;
      }
    }

    clusters.push(cluster);
  }

  // Sort by frequency descending (findings ranked by how often they appear)
  clusters.sort((a, b) => b.frequency - a.frequency);

  return {
    clusters,
    coverage: tracker.build(),
    totalGames: inputs.length,
    gamesDiverged,
  };
}
