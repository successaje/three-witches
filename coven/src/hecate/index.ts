// hecate/index.ts — Hecate runner.
//
// Builds a Hecate cell, runs Hecate in it, validates the verdict, and routes
// fix requests and questions.
//
// This module is used by the summon script and the trial orchestrator.

export { validateVerdict, safeValidateVerdict, VerdictSchema } from "./verdict-schema.ts";
export type { Verdict } from "./verdict-schema.ts";

import type { Verdict } from "./verdict-schema.ts";
import { safeValidateVerdict } from "./verdict-schema.ts";
import type { Cluster } from "../cauldron/index.ts";

// ---------------------------------------------------------------------------
// Verdict classification result

export type VerdictOutcome =
  | { kind: "valid"; verdict: Verdict }
  | { kind: "unclassified"; clusterId: string; validationError: string }
  | { kind: "retry"; clusterId: string; validationError: string };

/**
 * Parse and validate a verdict returned by Hecate.
 * Returns `{ kind: "valid" }` on success.
 * Returns `{ kind: "retry" }` on first failure (caller should re-run Hecate
 * with the error).
 * Returns `{ kind: "unclassified" }` if this is the second failure.
 */
export function processVerdictJson(
  raw: unknown,
  clusterId: string,
  isRetry: boolean = false,
): VerdictOutcome {
  const result = safeValidateVerdict(raw);
  if (result.success) {
    return { kind: "valid", verdict: result.data };
  }
  const errorMsg = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  if (!isRetry) {
    return { kind: "retry", clusterId, validationError: errorMsg };
  }
  return { kind: "unclassified", clusterId, validationError: errorMsg };
}

// ---------------------------------------------------------------------------
// Witch label shuffling
//
// Hecate sees witches as A, B, C in a shuffled order for each cluster.
// The shuffle is deterministic given the cluster ID.

export function shuffleWitchLabels(clusterId: string): { a: "A" | "B" | "C"; b: "A" | "B" | "C"; c: "A" | "B" | "C" } {
  // Simple deterministic hash of the cluster ID to pick a permutation.
  let h = 0;
  for (let i = 0; i < clusterId.length; i++) {
    h = Math.imul(31, h) + clusterId.charCodeAt(i);
    h |= 0;
  }
  const permutations: Array<["A" | "B" | "C", "A" | "B" | "C", "A" | "B" | "C"]> = [
    ["A", "B", "C"],
    ["A", "C", "B"],
    ["B", "A", "C"],
    ["B", "C", "A"],
    ["C", "A", "B"],
    ["C", "B", "A"],
  ];
  const perm = permutations[(h >>> 0) % 6];
  return { a: perm[0], b: perm[1], c: perm[2] };
}

// ---------------------------------------------------------------------------
// Messages

/**
 * Build the citation-test message for one witch in a split.
 * Sent into the witch's existing engine cell.
 */
export function citationTestMessage(params: {
  player: number;
  allowed: boolean;
  action: unknown;
  observation: unknown;
}): string {
  const { player, allowed, action, observation } = params;
  const verb = allowed ? "allowed" : "refused";
  return (
    `At the state below it was ${player}'s turn and your engine ${verb} this action: ${JSON.stringify(action)}. ` +
    `Quote the rulebook sentence, with its clause ID, that decides this. ` +
    `If no sentence decides it, say it was your choice and why. Answer only; don't change any files.\n` +
    JSON.stringify(observation, null, 2)
  );
}

/**
 * Build the fix-request message for one witch after Hecate classes a cluster
 * as a witch-bug.
 */
export function fixRequestMessage(params: {
  sentence: string;
  clause: string;
  request: string;
}): string {
  const { sentence, clause, request } = params;
  return (
    `Your engine contradicts this rule: "${sentence}" {#${clause}}. ` +
    `${request} Fix the engine to follow it without changing any other behaviour, ` +
    `and finish when npm test passes.`
  );
}
