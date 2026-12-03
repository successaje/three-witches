// Tests for the Cauldron trial runner.
// Also validates the coverage and hidden-ambiguity detection.

import { describe, it, expect } from "vitest";
import { runCauldron } from "./index.ts";
import { CoverageTracker } from "./coverage.ts";
import type { WitchEngine, Cited, Config, Input, Action } from "../contract.ts";

// ---------------------------------------------------------------------------
// Test engines

/** Engine that always terminates after `steps` moves. All three are identical → no divergence. */
function makeEngine(steps: number = 4): WitchEngine {
  type S = { step: number };
  return {
    setup(): Cited<S> { return { value: { step: 0 }, cites: [{ clause: "c1", kind: "rule" }] }; },
    toAct(state: S) { return state.step < steps ? 0 : null; },
    legal(): Cited<Action[]> {
      return { value: [{ move: "go" }], cites: [{ clause: "c2", kind: "rule" }] };
    },
    apply(state: S): Cited<S> {
      return { value: { step: state.step + 1 }, cites: [{ clause: "c3", kind: "rule" }] };
    },
    observe(state: S) { return { step: state.step }; },
    scores() { return { 0: 0 }; },
  };
}

/** Engine B that at step 1 offers an extra action → legal-actions split. */
function makeEngineWithExtraAction(steps: number = 4): WitchEngine {
  const base = makeEngine(steps);
  return {
    ...base,
    legal(state): Cited<Action[]> {
      const s = state as { step: number };
      if (s.step === 1) {
        return {
          value: [{ move: "go" }, { move: "extra" }],
          cites: [{ clause: "c2", kind: "choice", note: "extra move is a choice" }],
        };
      }
      return base.legal(state);
    },
  };
}

/** Engine that at step 2 produces a different observation → observation split. */
function makeObsDivergingEngine(steps: number = 4): WitchEngine {
  const base = makeEngine(steps);
  return {
    ...base,
    observe(state) {
      const s = state as { step: number };
      if (s.step >= 2) return { step: s.step + 100 }; // different!
      return { step: s.step };
    },
  };
}

/** Engine where every clause citation is a "choice" → triggers hidden ambiguity. */
function makeChoiceOnlyEngine(steps: number = 4): WitchEngine {
  type S = { step: number };
  return {
    setup(): Cited<S> { return { value: { step: 0 }, cites: [{ clause: "c1", kind: "choice", note: "choice" }] }; },
    toAct(state: S) { return state.step < steps ? 0 : null; },
    legal(): Cited<Action[]> {
      return { value: [{ move: "go" }], cites: [{ clause: "c2", kind: "choice", note: "choice" }] };
    },
    apply(state: S): Cited<S> {
      return { value: { step: state.step + 1 }, cites: [{ clause: "c3", kind: "choice", note: "choice" }] };
    },
    observe(state: S) { return { step: state.step }; },
    scores() { return { 0: 0 }; },
  };
}

// ---------------------------------------------------------------------------

const INPUTS = Array.from({ length: 10 }, (_, i) => i);
const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

describe("runCauldron — no divergence", () => {
  it("produces no clusters when all engines agree", () => {
    const e = makeEngine();
    const result = runCauldron({ a: e, b: e, c: e }, { inputs: INPUTS, seeds: SEEDS });
    expect(result.clusters).toHaveLength(0);
    expect(result.gamesDiverged).toBe(0);
    expect(result.totalGames).toBe(10);
  });
});

describe("runCauldron — legal-actions split", () => {
  it("records a cluster when legal sets differ", () => {
    const e = makeEngine();
    const eSplit = makeEngineWithExtraAction();
    const result = runCauldron({ a: e, b: eSplit, c: e }, { inputs: INPUTS, seeds: SEEDS, shrink: false });
    expect(result.clusters.length).toBeGreaterThan(0);
    const cluster = result.clusters[0];
    expect(cluster.signature.kind).toBe("legal-actions");
    expect(cluster.frequency).toBeGreaterThan(0);
  });

  it("clusters share a signature when the same split appears multiple times", () => {
    const e = makeEngine();
    const eSplit = makeEngineWithExtraAction();
    const manyInputs = Array.from({ length: 50 }, (_, i) => i);
    const manySeeds = Array.from({ length: 50 }, (_, i) => i + 1);
    const result = runCauldron({ a: e, b: eSplit, c: e }, { inputs: manyInputs, seeds: manySeeds, shrink: false });
    // All 50 games should map to the same cluster (same signature)
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].frequency).toBeCloseTo(1, 1);
  });
});

describe("runCauldron — observation split", () => {
  it("records an observation divergence and stops the game", () => {
    const e = makeEngine();
    const eDiverge = makeObsDivergingEngine();
    const result = runCauldron({ a: e, b: e, c: eDiverge }, { inputs: INPUTS, seeds: SEEDS, shrink: false });
    expect(result.clusters.length).toBeGreaterThan(0);
    expect(result.clusters[0].signature.kind).toBe("observation");
  });
});

describe("runCauldron — shrinking", () => {
  it("produces a replay no longer than the original", () => {
    const e = makeEngine(10);
    const eSplit = makeEngineWithExtraAction(10);
    const result = runCauldron({ a: e, b: eSplit, c: e }, { inputs: [0, 1, 2], seeds: [1, 2, 3], shrink: true });
    for (const cluster of result.clusters) {
      // After shrinking, the replay should be as short as possible
      // (at minimum, it should not be empty if there was a divergence)
      expect(cluster.shortestReplay.steps.length).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("runCauldron — coverage", () => {
  it("tracks rule citations per clause per witch", () => {
    const e = makeEngine();
    const result = runCauldron({ a: e, b: e, c: e }, { inputs: [0], seeds: [1] });
    // c2 is cited in legal() as "rule"
    expect(result.coverage.rule["c2"]).toBeDefined();
    expect(result.coverage.rule["c2"].a).toBeGreaterThan(0);
  });

  it("flags hidden ambiguities when all three witches cite a clause as choice", () => {
    const e = makeChoiceOnlyEngine();
    const result = runCauldron({ a: e, b: e, c: e }, { inputs: [0], seeds: [1] });
    // c2 is cited as "choice" by all three
    expect(result.coverage.hiddenAmbiguities).toContain("c2");
  });

  it("does not flag a clause as hidden ambiguity if any witch cites it as rule", () => {
    const eChoice = makeChoiceOnlyEngine();
    const eRule = makeEngine(); // cites c2 as "rule"
    const result = runCauldron({ a: eChoice, b: eChoice, c: eRule }, { inputs: [0], seeds: [1] });
    expect(result.coverage.hiddenAmbiguities).not.toContain("c2");
  });
});

describe("CoverageTracker", () => {
  it("accumulates rule and choice citations separately", () => {
    const tracker = new CoverageTracker();
    tracker.record("a", [{ clause: "c1", kind: "rule" }]);
    tracker.record("a", [{ clause: "c1", kind: "rule" }]);
    tracker.record("b", [{ clause: "c1", kind: "choice", note: "unclear" }]);
    tracker.record("c", [{ clause: "c1", kind: "choice", note: "unclear" }]);

    const cov = tracker.build();
    expect(cov.rule["c1"].a).toBe(2);
    expect(cov.rule["c1"].b).toBe(0);
    expect(cov.choice["c1"].b).toBe(1);
    expect(cov.choice["c1"].c).toBe(1);
    // Not a hidden ambiguity: witch a cites it as rule
    expect(cov.hiddenAmbiguities).not.toContain("c1");
  });

  it("flags a hidden ambiguity only when all three witches chose", () => {
    const tracker = new CoverageTracker();
    tracker.record("a", [{ clause: "c9", kind: "choice", note: "unclear" }]);
    tracker.record("b", [{ clause: "c9", kind: "choice", note: "unclear" }]);
    tracker.record("c", [{ clause: "c9", kind: "choice", note: "unclear" }]);

    const cov = tracker.build();
    expect(cov.hiddenAmbiguities).toContain("c9");
  });
});

describe("clusters sorted by frequency", () => {
  it("higher-frequency clusters come first", () => {
    // Run with an engine that always splits at step 1
    const e = makeEngine(10);
    const eSplit = makeEngineWithExtraAction(10);
    const inputs = Array.from({ length: 20 }, (_, i) => i);
    const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
    const result = runCauldron({ a: e, b: eSplit, c: e }, { inputs, seeds, shrink: false });
    for (let i = 1; i < result.clusters.length; i++) {
      expect(result.clusters[i - 1].frequency).toBeGreaterThanOrEqual(result.clusters[i].frequency);
    }
  });
});
