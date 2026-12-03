// cauldron/shrink.ts — shrink a replay toward the shortest that reproduces its signature.
//
// A shrunk replay is never longer than the replay it came from.

import type { WitchEngine } from "../contract.ts";
import type { Replay, ReplayStep } from "./types.ts";
import { clusterSignatureKey, divergenceKind, splitPattern, runEngineStep, intersectActions } from "./compare.ts";
import { canonicalize } from "../conformance/index.ts";

interface Engines {
  a: WitchEngine;
  b: WitchEngine;
  c: WitchEngine;
}

/**
 * Re-run a replay through all three engines and return the signature key
 * at the first divergence, or null if no divergence is found.
 */
export function runReplay(
  engines: Engines,
  replay: Replay,
): { signatureKey: string; divergenceStep: number } | null {
  const stateA0 = engines.a.setup({}, replay.input).value;
  const stateB0 = engines.b.setup({}, replay.input).value;
  const stateC0 = engines.c.setup({}, replay.input).value;

  let stateA: unknown = stateA0;
  let stateB: unknown = stateB0;
  let stateC: unknown = stateC0;

  for (let i = 0; i < replay.steps.length; i++) {
    const step = replay.steps[i];
    const resA = runEngineStep(engines.a, stateA);
    const resB = runEngineStep(engines.b, stateB);
    const resC = runEngineStep(engines.c, stateC);
    const results = { a: resA, b: resB, c: resC };
    const kind = divergenceKind(results);
    if (kind) {
      const pattern = splitPattern(results);
      if (!pattern) return null;
      const clauseIds: string[] = [];
      // Collect clause IDs from legal citations at this step
      for (const eng of [engines.a, engines.b, engines.c]) {
        try {
          const actor = eng.toAct(stateA); // using stateA as proxy; pattern already diverged
          if (actor !== null) {
            const legalResult = eng.legal(stateA);
            for (const c of legalResult.cites) clauseIds.push(c.clause);
          }
        } catch {}
      }
      const aType = step ? (Object.keys(step.action)[0] ?? "unknown") : "unknown";
      return { signatureKey: clusterSignatureKey(kind, pattern, aType, clauseIds), divergenceStep: i };
    }

    // Apply this step's action
    try {
      stateA = engines.a.apply(stateA, step.action).value;
      stateB = engines.b.apply(stateB, step.action).value;
      stateC = engines.c.apply(stateC, step.action).value;
    } catch {
      return null;
    }
  }

  // Check divergence after all steps
  const resA = runEngineStep(engines.a, stateA);
  const resB = runEngineStep(engines.b, stateB);
  const resC = runEngineStep(engines.c, stateC);
  const results = { a: resA, b: resB, c: resC };
  const kind = divergenceKind(results);
  if (!kind) return null;
  const pattern = splitPattern(results);
  if (!pattern) return null;
  const aType = replay.steps.at(-1) ? (Object.keys(replay.steps.at(-1)!.action)[0] ?? "unknown") : "unknown";
  return { signatureKey: clusterSignatureKey(kind, pattern, aType, []), divergenceStep: replay.steps.length };
}

/**
 * Shrink a replay by removing steps that aren't necessary to reproduce the
 * same signature. The shrunk replay is always ≤ the original in length.
 */
export function shrinkReplay(
  engines: Engines,
  replay: Replay,
  targetSignatureKey: string,
): Replay {
  let best = replay;

  // Delta-debugging-style: try removing each step one at a time.
  // If the signature still reproduces, keep the shorter version.
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < best.steps.length; i++) {
      const candidate: Replay = {
        seed: best.seed,
        input: best.input,
        steps: [...best.steps.slice(0, i), ...best.steps.slice(i + 1)],
      };
      const result = runReplay(engines, candidate);
      if (result && result.signatureKey === targetSignatureKey) {
        best = candidate;
        changed = true;
        break; // restart the scan
      }
    }
  }

  // Safety: a shrunk replay must never be longer than the original.
  if (best.steps.length > replay.steps.length) return replay;
  return best;
}

/**
 * Given two replays for the same cluster, return the one with fewer steps.
 */
export function shorterReplay(a: Replay, b: Replay): Replay {
  return a.steps.length <= b.steps.length ? a : b;
}
