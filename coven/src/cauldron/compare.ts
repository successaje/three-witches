// cauldron/compare.ts — comparison utilities for the trial runner.
//
// Comparison is symmetric: compare(A, B) === compare(B, A).
// Canonicalization is idempotent: canon(canon(x)) === canon(x).

import type { WitchEngine, Action } from "../contract.ts";
import type {
  DivergenceKind,
  SplitPattern,
  WitchLabel,
  StepCitations,
} from "./types.ts";
import { canonicalize, canonicalActionSet } from "../conformance/index.ts";

// ---------------------------------------------------------------------------
// Canonical forms

/** Canonical observation: deep-clone + stable JSON. Idempotent. */
export function canonicalObs(obs: unknown): string {
  return canonicalize(obs);
}

/** Canonical scores: sorted-key JSON. Idempotent. */
export function canonicalScores(scores: Record<number, number>): string {
  return canonicalize(scores);
}

/** Sorted set of canonical action strings. Idempotent. */
export { canonicalActionSet };

// ---------------------------------------------------------------------------
// Compare mode
//
// "full" compares everything at every step: player to act, legal actions,
// observation and scores.
//
// "behaviour" compares what the rules decide: the player to act and the exact
// legal actions at every step, and the scores once the game is over. It ignores
// each engine's own bookkeeping: the shape of its observation, and any running
// score it keeps during play. The Grimoire names zones and counters but doesn't
// fix how an engine lays out its observation, so three faithful engines can
// still lay it out three ways. In full mode that difference splits every game at
// step 0 and hides every real disagreement behind it (D15).

export type CompareMode = "full" | "behaviour";
let compareMode: CompareMode = "full";

/** Run fn with a compare mode, restoring the previous one afterwards. */
export function withCompareMode<T>(mode: CompareMode, fn: () => T): T {
  const previous = compareMode;
  compareMode = mode;
  try {
    return fn();
  } finally {
    compareMode = previous;
  }
}

function project(r: StepResult): StepResult {
  if (compareMode === "full" || r.error) return r;
  return { ...r, obs: "", scores: r.seat === null ? r.scores : "" };
}

// ---------------------------------------------------------------------------
// Step-level comparison

export interface StepResult {
  seat: number | null;        // toAct result
  actions: string[];          // canonical sorted action strings
  obs: string;                // canonical observation
  scores: string;             // canonical scores
  error?: string;             // if the engine threw
}

export function runEngineStep(
  engine: WitchEngine,
  state: unknown,
): StepResult {
  return project(rawEngineStep(engine, state));
}

function rawEngineStep(
  engine: WitchEngine,
  state: unknown,
): StepResult {
  try {
    const seat = engine.toAct(state);
    if (seat === null) {
      return {
        seat: null,
        actions: [],
        obs: canonicalObs(engine.observe(state)),
        scores: canonicalScores(engine.scores(state)),
      };
    }
    const { value: actions } = engine.legal(state);
    return {
      seat,
      actions: canonicalActionSet(actions),
      obs: canonicalObs(engine.observe(state)),
      scores: canonicalScores(engine.scores(state)),
    };
  } catch (err) {
    return {
      seat: null,
      actions: [],
      obs: "",
      scores: "",
      error: (err as Error)?.message ?? String(err),
    };
  }
}

// ---------------------------------------------------------------------------
// Split pattern

/** Given which engines match each other, produce the canonical split pattern. */
export function splitPattern(
  results: Record<WitchLabel, StepResult>,
): SplitPattern | null {
  const { a, b, c } = results;

  // Legal actions count too: without them, every legal-action split came out
  // as "A-B-C" whoever disagreed.
  const obsMatch = (x: StepResult, y: StepResult) =>
    x.obs === y.obs &&
    x.scores === y.scores &&
    x.seat === y.seat &&
    x.actions.join("|") === y.actions.join("|") &&
    !x.error === !y.error;

  const ab = obsMatch(a, b);
  const ac = obsMatch(a, c);
  const bc = obsMatch(b, c);

  if (ab && ac) return null; // all agree on obs/scores/seat
  if (ab && !ac && !bc) return "AB-C";
  if (ac && !ab && !bc) return "AC-B";
  if (bc && !ab && !ac) return "BC-A";
  return "A-B-C";
}

/** Determine divergence kind given per-engine step results. */
export function divergenceKind(
  results: Record<WitchLabel, StepResult>,
): DivergenceKind | null {
  const { a, b, c } = results;

  // Engine threw
  if (a.error || b.error || c.error) return "engine-threw";

  // toAct differs
  if (a.seat !== b.seat || a.seat !== c.seat) return "player-to-act";

  // All ended (toAct===null): check obs and scores
  if (a.seat === null) {
    if (a.obs !== b.obs || a.obs !== c.obs) return "observation";
    if (a.scores !== b.scores || a.scores !== c.scores) return "scores";
    return null;
  }

  // Observations or scores differ → stop-game divergence
  if (a.obs !== b.obs || a.obs !== c.obs) return "observation";
  if (a.scores !== b.scores || a.scores !== c.scores) return "scores";

  // Legal-action sets differ → continue-game divergence
  const actA = a.actions.join("|");
  const actB = b.actions.join("|");
  const actC = c.actions.join("|");
  if (actA !== actB || actA !== actC) return "legal-actions";

  return null;
}

// ---------------------------------------------------------------------------
// Cluster signature

export function clusterSignatureKey(
  kind: DivergenceKind,
  pattern: SplitPattern,
  actionType: string,
  clauseIds: string[],
): string {
  return JSON.stringify({ kind, pattern, actionType, clauses: [...clauseIds].sort() });
}

// ---------------------------------------------------------------------------
// Citation accumulation

export function collectCitations(
  witchCitations: StepCitations,
): { ruleSet: Set<string>; choiceSet: Set<string> } {
  const ruleSet = new Set<string>();
  const choiceSet = new Set<string>();
  for (const cites of [witchCitations.a, witchCitations.b, witchCitations.c]) {
    for (const c of cites) {
      if (c.kind === "rule") ruleSet.add(c.clause);
      else choiceSet.add(c.clause);
    }
  }
  return { ruleSet, choiceSet };
}

/** Extract action type from an action (the first key in the Grimoire action shapes). */
export function actionType(action: Action): string {
  if (!action || typeof action !== "object") return "unknown";
  const keys = Object.keys(action);
  return keys[0] ?? "unknown";
}

/** Find an action that is legal in every engine. Returns null if none exists. */
export function intersectActions(a: string[], b: string[], c: string[]): Action | null {
  const setB = new Set(b);
  const setC = new Set(c);
  const common = a.filter((x) => setB.has(x) && setC.has(x));
  if (common.length === 0) return null;
  try {
    return JSON.parse(common[0]) as Action;
  } catch {
    return null;
  }
}
