// cauldron/types.ts — shared types for the trial runner.

import type { ClauseRef, Action } from "../contract.ts";

// ---------------------------------------------------------------------------
// What can differ at a step

export type DivergenceKind =
  | "player-to-act"   // toAct differs
  | "legal-actions"   // legal sets differ (obs still match)
  | "observation"     // observe() differs
  | "scores"          // scores differ
  | "engine-threw";   // one engine threw while others didn't

/** Which engines are in which group, e.g. AB vs C. Engines are "a" | "b" | "c". */
export type SplitPattern =
  | "AB-C" | "AC-B" | "BC-A"
  | "A-BC" | "A-CB" | "B-AC"  // aliases kept symmetric
  | "A-B-C";                   // all three differ

/** A step inside a replay (action taken by all engines). */
export interface ReplayStep {
  /** The seat that acted. */
  seat: number;
  /** The action taken (legal in every engine at this step). */
  action: Action;
}

/** The replay from setup to the divergence step. */
export interface Replay {
  /** The random seed used to generate the input. */
  seed: number;
  /** The input passed to setup. */
  input: unknown;
  /** Actions taken up to (not including) the divergence. */
  steps: ReplayStep[];
}

// ---------------------------------------------------------------------------
// Citations

/** Per-witch citation record for one step. */
export type WitchLabel = "a" | "b" | "c";

export interface StepCitations {
  a: ClauseRef[];
  b: ClauseRef[];
  c: ClauseRef[];
}

// ---------------------------------------------------------------------------
// Divergence (one instance)

export interface Divergence {
  /** Which step (0-indexed) in this game. */
  step: number;
  kind: DivergenceKind;
  /** Split pattern derived from which engines match. */
  splitPattern: SplitPattern;
  /** Action type at this step (the action shape name from the Grimoire). */
  actionType: string;
  /** Clause IDs cited by any engine at this step. */
  clauseIds: string[];
  /** Each engine's observation at this step. */
  observations: { a: unknown; b: unknown; c: unknown };
  /** Each engine's scores at this step. */
  scores: { a: Record<number, number>; b: Record<number, number>; c: Record<number, number> };
  /** Error messages if an engine threw. */
  errors?: { a?: string; b?: string; c?: string };
  /** The replay that leads to this divergence. */
  replay: Replay;
  /** Citations at this step. */
  citations: StepCitations;
}

// ---------------------------------------------------------------------------
// Cluster (many divergences with the same signature)

export interface ClusterSignature {
  kind: DivergenceKind;
  splitPattern: SplitPattern;
  actionType: string;
  clauseIds: string[];
}

export interface Cluster {
  id: string;
  signature: ClusterSignature;
  /** The shortest replay. */
  shortestReplay: Replay;
  /** How many games (out of total) reached this cluster. */
  frequency: number;
  totalGames: number;
  /** Each engine's observation at the split in the shortest replay. */
  observations: { a: unknown; b: unknown; c: unknown };
  citations: StepCitations;
}

// ---------------------------------------------------------------------------
// Citation coverage

export interface ClauseCoverage {
  /** Per-clause, per-witch rule citation count. */
  rule: Record<string, { a: number; b: number; c: number }>;
  /** Per-clause, per-witch choice citation count. */
  choice: Record<string, { a: number; b: number; c: number }>;
  /** Clauses flagged as hidden ambiguities: every engine cited them as "choice". */
  hiddenAmbiguities: string[];
}

// ---------------------------------------------------------------------------
// Policy

export type PolicyName = "random" | "greedy-win" | "greedy-lose";
