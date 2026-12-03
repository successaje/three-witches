// cauldron/trial.ts — the lockstep trial runner.
//
// Runs three engines in lockstep for one game, compares at every step,
// and returns the divergence found (if any) plus citation data.

import type { WitchEngine, Action, ClauseRef } from "../contract.ts";
import type {
  Divergence,
  Replay,
  ReplayStep,
  StepCitations,
  WitchLabel,
  DivergenceKind,
  SplitPattern,
} from "./types.ts";
import {
  runEngineStep,
  divergenceKind,
  splitPattern,
  intersectActions,
  actionType,
  canonicalObs,
  canonicalScores,
} from "./compare.ts";
import { CoverageTracker } from "./coverage.ts";

export interface TrialResult {
  divergence: Divergence | null;
  /** All step citations for coverage accumulation. */
  allCitations: Array<StepCitations>;
}

interface Engines {
  a: WitchEngine;
  b: WitchEngine;
  c: WitchEngine;
}

/**
 * Run one game through all three engines in lockstep.
 *
 * - If legal-action sets differ but observations match: record a divergence,
 *   then continue with an action legal in every engine (or stop if none exists).
 * - If observations, scores or player-to-act differ, or an engine throws:
 *   record a divergence and end the game.
 */
export function runTrial(
  engines: Engines,
  input: unknown,
  seed: number,
  stepLimit: number = 2000,
): TrialResult {
  const steps: ReplayStep[] = [];
  const allCitations: StepCitations[] = [];

  let stateA: unknown = engines.a.setup({}, input).value;
  let stateB: unknown = engines.b.setup({}, input).value;
  let stateC: unknown = engines.c.setup({}, input).value;

  for (let step = 0; step < stepLimit; step++) {
    const resA = runEngineStep(engines.a, stateA);
    const resB = runEngineStep(engines.b, stateB);
    const resC = runEngineStep(engines.c, stateC);
    const results = { a: resA, b: resB, c: resC };

    // Collect citations for this step
    const cites = collectStepCitations(engines, stateA, stateB, stateC);
    allCitations.push(cites);

    const kind = divergenceKind(results);

    if (!kind) {
      // All engines agree
      if (resA.seat === null) break; // game over, all agree

      // Pick an action (all agree, so use engine A's list)
      const action = pickAction(resA.actions, seed, step);
      if (!action) break;
      steps.push({ seat: resA.seat, action });

      // Advance all engines
      try {
        stateA = engines.a.apply(stateA, action).value;
        stateB = engines.b.apply(stateB, action).value;
        stateC = engines.c.apply(stateC, action).value;
      } catch {
        break;
      }
      continue;
    }

    // There's a divergence
    const clauseIds = extractClauseIds(cites);
    const aType = resA.seat !== null && resA.actions.length > 0
      ? (actionType(JSON.parse(resA.actions[0]) as Action))
      : "unknown";
    const pattern = splitPattern(results) ?? "A-B-C";

    const replay: Replay = { seed, input, steps: [...steps] };
    const observations = {
      a: engines.a.observe(stateA),
      b: engines.b.observe(stateB),
      c: engines.c.observe(stateC),
    };
    const scores = {
      a: safeScores(engines.a, stateA),
      b: safeScores(engines.b, stateB),
      c: safeScores(engines.c, stateC),
    };

    const divergence: Divergence = {
      step,
      kind,
      splitPattern: pattern,
      actionType: aType,
      clauseIds,
      observations,
      scores,
      errors: {
        a: resA.error,
        b: resB.error,
        c: resC.error,
      },
      replay,
      citations: cites,
    };

    // Legal-action split but obs match → record and continue if possible
    if (kind === "legal-actions") {
      // Find an action legal in all three
      const common = intersectActions(resA.actions, resB.actions, resC.actions);
      if (common) {
        steps.push({ seat: resA.seat!, action: common });
        try {
          stateA = engines.a.apply(stateA, common).value;
          stateB = engines.b.apply(stateB, common).value;
          stateC = engines.c.apply(stateC, common).value;
        } catch {}
        return { divergence, allCitations };
      }
      // No common action — end the game
      return { divergence, allCitations };
    }

    // Any other kind → end the game immediately
    return { divergence, allCitations };
  }

  return { divergence: null, allCitations };
}

// ---------------------------------------------------------------------------
// Helpers

function pickAction(actions: string[], seed: number, step: number): Action | null {
  if (actions.length === 0) return null;
  // Deterministic selection from the seed + step
  let rng = (seed * 2654435761 + step) >>> 0;
  rng ^= rng >>> 16;
  rng = Math.imul(rng, 0x45d9f3b);
  rng ^= rng >>> 16;
  const idx = (rng >>> 0) % actions.length;
  try {
    return JSON.parse(actions[idx]) as Action;
  } catch {
    return null;
  }
}

function collectStepCitations(
  engines: Engines,
  stateA: unknown,
  stateB: unknown,
  stateC: unknown,
): StepCitations {
  const get = (eng: WitchEngine, state: unknown): ClauseRef[] => {
    try {
      const actor = eng.toAct(state);
      if (actor === null) return [];
      return eng.legal(state).cites;
    } catch {
      return [];
    }
  };
  return {
    a: get(engines.a, stateA),
    b: get(engines.b, stateB),
    c: get(engines.c, stateC),
  };
}

function extractClauseIds(cites: StepCitations): string[] {
  const ids = new Set<string>();
  for (const c of [...cites.a, ...cites.b, ...cites.c]) ids.add(c.clause);
  return [...ids].sort();
}

function safeScores(eng: WitchEngine, state: unknown): Record<number, number> {
  try {
    return eng.scores(state);
  } catch {
    return {};
  }
}
