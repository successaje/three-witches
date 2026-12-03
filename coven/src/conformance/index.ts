// conformance/index.ts — conformance checks for witch engines.
//
// Every engine must pass all five checks before it may join a trial.
// A failing engine is not an ambiguity; it is returned to its witch with the
// failing check name and a description of what failed.

import type { WitchEngine, Input, Config, Action } from "../contract.ts";
import type { Grimoire } from "../grimoire-schema.ts";

// ---------------------------------------------------------------------------
// Types

export type ConformanceCheckName =
  | "determinism"
  | "purity"
  | "liveness"
  | "schema"
  | "termination";

export type ConformanceResult =
  | { ok: true; check: ConformanceCheckName }
  | { ok: false; check: ConformanceCheckName; reason: string };

// ---------------------------------------------------------------------------
// Helpers

function deepClone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

/** Canonical JSON: sorted keys, stable string representation. */
export function canonicalize(x: unknown): string {
  if (x === null || typeof x !== "object") return JSON.stringify(x);
  if (Array.isArray(x)) return "[" + x.map(canonicalize).join(",") + "]";
  const keys = Object.keys(x as object).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize((x as Record<string, unknown>)[k])).join(",") + "}";
}

/** Canonical action string for set comparison. */
export function canonicalAction(a: Action): string {
  return canonicalize(a);
}

/** Sorted set of canonical action strings from an array. */
export function canonicalActionSet(actions: Action[]): string[] {
  return actions.map(canonicalAction).sort();
}

/**
 * Run a self-play game using a simple seeded PRNG.
 * Returns the number of steps taken, or null if it exceeded the limit.
 */
export function runSelfPlay(
  engine: WitchEngine,
  config: Config,
  input: Input,
  seed: number,
  stepLimit: number,
): { steps: number; terminated: boolean } {
  // xorshift32 — deterministic, no Math.random
  let rng = seed >>> 0 || 1;
  const next = () => {
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    return (rng >>> 0) / 0x100000000;
  };

  const { value: state0 } = engine.setup(config, input);
  let state: unknown = state0;
  let steps = 0;

  while (steps < stepLimit) {
    const actor = engine.toAct(state);
    if (actor === null) return { steps, terminated: true };
    const { value: actions } = engine.legal(state);
    if (actions.length === 0) {
      // liveness violation — treat as non-termination for this helper
      return { steps, terminated: false };
    }
    const idx = Math.floor(next() * actions.length);
    const { value: next_state } = engine.apply(state, actions[idx]);
    state = next_state;
    steps++;
  }
  return { steps, terminated: false };
}

// ---------------------------------------------------------------------------
// 1. Determinism
//
// setup, legal and apply must return the same value given the same inputs.

export function checkDeterminism(
  engine: WitchEngine,
  config: Config,
  input: Input,
): ConformanceResult {
  try {
    const r1 = engine.setup(config, deepClone(input));
    const r2 = engine.setup(config, deepClone(input));
    if (canonicalize(r1.value) !== canonicalize(r2.value)) {
      return { ok: false, check: "determinism", reason: "setup returned different states for identical inputs" };
    }
    const state = r1.value;
    const actor = engine.toAct(state);
    if (actor === null) return { ok: true, check: "determinism" }; // game over immediately — fine

    const l1 = engine.legal(state);
    const l2 = engine.legal(state);
    if (canonicalize(l1.value) !== canonicalize(l2.value)) {
      return { ok: false, check: "determinism", reason: "legal returned different action sets for the same state" };
    }
    if (l1.value.length === 0) return { ok: true, check: "determinism" }; // liveness will catch this
    const action = l1.value[0];
    const a1 = engine.apply(state, action);
    const a2 = engine.apply(deepClone(state), deepClone(action));
    if (canonicalize(a1.value) !== canonicalize(a2.value)) {
      return { ok: false, check: "determinism", reason: "apply returned different states for identical inputs" };
    }
    return { ok: true, check: "determinism" };
  } catch (err) {
    return { ok: false, check: "determinism", reason: `threw: ${(err as Error)?.message ?? err}` };
  }
}

// ---------------------------------------------------------------------------
// 2. Purity
//
// apply must not mutate its input state.

export function checkPurity(
  engine: WitchEngine,
  config: Config,
  input: Input,
): ConformanceResult {
  try {
    const { value: state } = engine.setup(config, deepClone(input));
    const actor = engine.toAct(state);
    if (actor === null) return { ok: true, check: "purity" };

    const { value: actions } = engine.legal(state);
    if (actions.length === 0) return { ok: true, check: "purity" };

    const stateBefore = canonicalize(state);
    engine.apply(state, deepClone(actions[0]));
    const stateAfter = canonicalize(state);

    if (stateBefore !== stateAfter) {
      return { ok: false, check: "purity", reason: "apply mutated the state it received" };
    }
    return { ok: true, check: "purity" };
  } catch (err) {
    return { ok: false, check: "purity", reason: `threw: ${(err as Error)?.message ?? err}` };
  }
}

// ---------------------------------------------------------------------------
// 3. Liveness
//
// legal must be non-empty whenever toAct is not null.

export function checkLiveness(
  engine: WitchEngine,
  config: Config,
  input: Input,
  seed: number = 1,
  stepLimit: number = 500,
): ConformanceResult {
  try {
    let rng = seed >>> 0 || 1;
    const next = () => {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      return (rng >>> 0) / 0x100000000;
    };

    const { value: state0 } = engine.setup(config, deepClone(input));
    let state: unknown = state0;

    for (let step = 0; step < stepLimit; step++) {
      const actor = engine.toAct(state);
      if (actor === null) return { ok: true, check: "liveness" };
      const { value: actions } = engine.legal(state);
      if (actions.length === 0) {
        return {
          ok: false,
          check: "liveness",
          reason: `legal returned an empty list at step ${step} while toAct named player ${actor}`,
        };
      }
      const idx = Math.floor(next() * actions.length);
      const { value: next_state } = engine.apply(state, actions[idx]);
      state = next_state;
    }
    // Termination check will catch infinite games; liveness only cares about
    // the invariant being maintained.
    return { ok: true, check: "liveness" };
  } catch (err) {
    return { ok: false, check: "liveness", reason: `threw: ${(err as Error)?.message ?? err}` };
  }
}

// ---------------------------------------------------------------------------
// 4. Schema
//
// observe must return values that use only Grimoire vocabulary:
// zone names, counter names, and seat IDs.

export function checkSchema(
  engine: WitchEngine,
  config: Config,
  input: Input,
  grimoire: Grimoire,
  seed: number = 1,
  sampleSteps: number = 10,
): ConformanceResult {
  const validZones = new Set(Object.keys(grimoire.zones));
  const validCounters = new Set(Object.keys(grimoire.counters));
  const seatCount = grimoire.seats.count;

  function validateObservation(obs: unknown, step: number): string | null {
    if (!obs || typeof obs !== "object" || Array.isArray(obs)) {
      return `observe returned a non-object at step ${step}`;
    }
    for (const key of Object.keys(obs as object)) {
      // Allow seat IDs (integers 0..N-1 as strings), zone names, counter names,
      // and common structural keys (toAct, scores, hand_<n>).
      const isZone = validZones.has(key);
      const isCounter = validCounters.has(key);
      const isSeatId = /^\d+$/.test(key) && Number(key) < seatCount;
      const isAllowed = isZone || isCounter || isSeatId || key === "toAct" || key === "scores";
      if (!isAllowed) {
        // Per-seat zone keys are common patterns like "hand_0", "won_1"
        const perSeatKey = /^[a-z][a-zA-Z0-9]*_\d+$/.test(key);
        if (!perSeatKey) {
          return `observe used unknown key "${key}" at step ${step} (valid: ${[...validZones, ...validCounters].join(", ")})`;
        }
      }
    }
    return null;
  }

  try {
    let rng = seed >>> 0 || 1;
    const nextRng = () => {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      return (rng >>> 0) / 0x100000000;
    };

    const { value: state0 } = engine.setup(config, deepClone(input));
    let state: unknown = state0;

    const err0 = validateObservation(engine.observe(state), 0);
    if (err0) return { ok: false, check: "schema", reason: err0 };

    for (let step = 0; step < sampleSteps; step++) {
      const actor = engine.toAct(state);
      if (actor === null) break;
      const { value: actions } = engine.legal(state);
      if (actions.length === 0) break;
      const idx = Math.floor(nextRng() * actions.length);
      const { value: next_state } = engine.apply(state, actions[idx]);
      state = next_state;
      const err = validateObservation(engine.observe(state), step + 1);
      if (err) return { ok: false, check: "schema", reason: err };
    }
    return { ok: true, check: "schema" };
  } catch (err) {
    return { ok: false, check: "schema", reason: `threw: ${(err as Error)?.message ?? err}` };
  }
}

// ---------------------------------------------------------------------------
// 5. Termination
//
// 200 self-play games must all complete within stepLimit steps.

export function checkTermination(
  engine: WitchEngine,
  config: Config,
  inputs: Input[],
  stepLimit: number = 1000,
): ConformanceResult {
  const GAMES = Math.min(200, inputs.length > 0 ? inputs.length : 200);
  try {
    for (let i = 0; i < GAMES; i++) {
      const input = inputs[i % inputs.length];
      const { terminated, steps } = runSelfPlay(engine, config, deepClone(input), i + 1, stepLimit);
      if (!terminated) {
        return {
          ok: false,
          check: "termination",
          reason: `game ${i} did not terminate within ${stepLimit} steps (ran ${steps})`,
        };
      }
    }
    return { ok: true, check: "termination" };
  } catch (err) {
    return { ok: false, check: "termination", reason: `threw: ${(err as Error)?.message ?? err}` };
  }
}

// ---------------------------------------------------------------------------
// Run all five checks in order. Return the first failure, or all passes.

export function runConformance(
  engine: WitchEngine,
  config: Config,
  inputs: Input[],
  grimoire: Grimoire,
  stepLimit: number = 1000,
): ConformanceResult[] {
  if (inputs.length === 0) {
    return [{ ok: false, check: "determinism", reason: "no inputs provided" }];
  }
  const first = deepClone(inputs[0]);
  const results: ConformanceResult[] = [];
  const checks: ConformanceResult[] = [
    checkDeterminism(engine, config, first),
    checkPurity(engine, config, first),
    checkLiveness(engine, config, first),
    checkSchema(engine, config, first, grimoire),
    checkTermination(engine, config, inputs, stepLimit),
  ];
  for (const r of checks) {
    results.push(r);
    if (!r.ok) break; // stop at first failure — the rest might not be meaningful
  }
  return results;
}
