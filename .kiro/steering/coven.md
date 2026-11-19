---
inclusion: fileMatch
fileMatchPattern: ["coven/**", ".kiro/agents/**", ".kiro/prompts/**"]
---

# Coven internals

## The contract (`coven/src/contract.ts`)

```ts
export type ClauseRef = { clause: string; kind: "rule" | "choice"; note?: string };
export type Cited<T> = { value: T; cites: ClauseRef[] };
export interface WitchEngine<S> {
  setup(config: Config, input: Input): Cited<S>; // Tabletop: one deck order per hand. Promo: the cart.
  toAct(state: S): PlayerId | null;              // null means the game is over
  legal(state: S): Cited<Action[]>;              // canonical actions only
  apply(state: S, action: Action): Cited<S>;     // pure; never mutates state
  observe(state: S): Observation;                // the state in Grimoire vocabulary
  scores(state: S): Record<PlayerId, number>;
}
```

This file is copied into every witch cell, so keep it self-contained: no imports, with comments that a witch can read on their own.

Each engine's entry point is `witches/<letter>/index.ts` (`engine/index.ts` inside the cell), with the engine as its default export. Engines import the contract as `../inputs/contract.ts`. When bundling with esbuild, alias that path to `coven/src/contract.ts`.

## Rules the harness enforces on every engine

- All randomness comes from outside. The harness passes deck orders (or carts) into `setup`. An engine that calls `Math.random` or reads the clock fails conformance. How a witch deals from the deck order it receives is its own reading, so dealing differences are real findings.
- The harness stores state as an opaque JSON blob. It never compares state blobs, only what `observe()` returns.
- Canonical forms: unordered zones are sorted, and action lists are compared as sets of canonical JSON strings.
- Conformance runs before an engine can join a trial: determinism, purity, liveness (`legal` is non-empty whenever `toAct` is not null), schema (`observe` validates against the Grimoire), and termination (200 self-play games within the step limit). An engine that fails goes back to its own witch with the failing check. A crash is never treated as an ambiguity.

## A trial

1. **Explore.** For each seed, draw an input and a policy per seat (`random`, `greedy-win`, `greedy-lose`; card order comes from the Grimoire). Run the three engines in lockstep and compare them after every step.
2. **Continue past small splits.** If the legal-action sets differ but the observations match, record the split and play an action that all three allow. Stop the game only when observations or scores differ, or an engine throws.
3. **Fingerprint.** A signature is: what differed (player to act, legal actions, an observation path, scores, end of game), the split pattern (A against BC, or all apart), the action type, and the clause IDs cited at that step. Divergences that share a signature form one cluster.
4. **Shrink.** Keep the instance with the earliest divergence, then let fast-check shrink the action choices toward "first legal action" while the signature still reproduces. A greedy pass moves irrelevant cards back toward sorted order.
5. **Count.** Record the share of random games that reached each cluster. Findings are ranked by it.

**Scenarios** target clauses that random play rarely reaches. Hecate writes them, and the harness fills in the rest of the input at random.

**Clause coverage** counts every citation per clause and per witch. It gives three signals with no divergence at all:
- A clause no witch cites is dead or unreachable.
- A clause only one witch cites means the others handled that situation under a different clause.
- A clause where all three logged `choice` is a hidden ambiguity: the text didn't decide it, and the witches happened to guess alike.

## Properties

These test the harness, so they must always pass in CI:
- Comparison is symmetric.
- Canonicalization is idempotent.
- A stored replay, re-run on the same engines, reproduces its signature.
- A shrunk replay is never longer than the replay it came from.

The agreement property ("the witches never diverge") is the detector. It is expected to fail on a new rulebook. Never make it a test that blocks the build.

## Cells and agents

#[[file:coven/cell/README.md]]

## Hecate's verdict format

Hecate writes `out/verdict.json` in the shape its prompt defines. Parse that shape exactly, and validate it with zod before acting on it. A verdict that fails validation is sent back to Hecate once with the validation error. If it fails again, it is shown to the designer as "unclassified".

#[[file:.kiro/prompts/hecate.md]]
