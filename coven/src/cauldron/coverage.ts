// cauldron/coverage.ts — clause citation coverage tracking.

import type { ClauseRef } from "../contract.ts";
import type { WitchLabel, ClauseCoverage } from "./types.ts";

type ClauseKindMap = Record<string, { a: number; b: number; c: number }>;

function ensureClause(map: ClauseKindMap, clause: string): void {
  if (!map[clause]) map[clause] = { a: 0, b: 0, c: 0 };
}

export class CoverageTracker {
  private rule: ClauseKindMap = {};
  private choice: ClauseKindMap = {};

  record(witch: WitchLabel, cites: ClauseRef[]): void {
    for (const c of cites) {
      const target = c.kind === "rule" ? this.rule : this.choice;
      ensureClause(target, c.clause);
      target[c.clause][witch]++;
    }
  }

  build(): ClauseCoverage {
    // A hidden ambiguity: every witch cited this clause as "choice" at least once,
    // and no witch ever cited it as "rule".
    const hiddenAmbiguities: string[] = [];
    const choiceClauses = Object.keys(this.choice);
    for (const clause of choiceClauses) {
      const c = this.choice[clause];
      const r = this.rule[clause];
      const allChoose = c.a > 0 && c.b > 0 && c.c > 0;
      const noneRule = !r || (r.a === 0 && r.b === 0 && r.c === 0);
      if (allChoose && noneRule) hiddenAmbiguities.push(clause);
    }
    return {
      rule: stableSort(this.rule),
      choice: stableSort(this.choice),
      hiddenAmbiguities: hiddenAmbiguities.sort(),
    };
  }
}

function stableSort(map: ClauseKindMap): ClauseKindMap {
  const out: ClauseKindMap = {};
  for (const k of Object.keys(map).sort()) out[k] = map[k];
  return out;
}
