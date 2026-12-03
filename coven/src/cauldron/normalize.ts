// normalize.ts — read each engine's actions in the Grimoire's own spelling.
//
// The Grimoire defines each action's fields, e.g. light: { card: "card" }.
// Witches sometimes leave out the name of an action's only field and pass its
// value directly: { light: { suit, rank } } instead of { light: { card: { suit, rank } } }.
// That's notation, not a reading of the rules, and left alone it makes every
// game "split" at the first move (D15).
//
// normalizeEngine wraps an engine so that:
//   - legal() returns actions in the Grimoire's spelling;
//   - apply() accepts the Grimoire's spelling, finds the engine's own action that
//     means the same thing, and applies that.
// Only one rewrite is made: when an action has exactly one field in the Grimoire
// and the engine's payload lacks that field name, the payload becomes that field's
// value. Anything else passes through unchanged, so real differences still show.

import type { Action, WitchEngine } from "../contract.ts";
import { canonicalAction } from "../conformance/index.ts";

type ActionSpecs = Record<string, Record<string, unknown>>;

export interface NormalizeLog {
  /** e.g. { light: 412 } — how many actions of each kind were rewritten. */
  rewrites: Record<string, number>;
}

export function normalizeAction(action: Action, specs: ActionSpecs): { action: Action; rewritten: string | null } {
  const kinds = Object.keys(action);
  if (kinds.length !== 1) return { action, rewritten: null };
  const kind = kinds[0];
  const spec = specs[kind];
  const payload = action[kind];
  if (!spec || !payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { action, rewritten: null };
  }
  const fields = Object.keys(spec);
  if (fields.length !== 1) return { action, rewritten: null };
  const [field] = fields;
  if (field in (payload as Record<string, unknown>)) return { action, rewritten: null };
  return { action: { [kind]: { [field]: payload } }, rewritten: kind };
}

export function normalizeEngine(engine: WitchEngine, specs: ActionSpecs, log: NormalizeLog): WitchEngine {
  const native = (state: unknown) => engine.legal(state);
  return {
    ...engine,
    legal(state) {
      const { value, cites } = native(state);
      return {
        cites,
        value: value.map((a) => {
          const n = normalizeAction(a, specs);
          if (n.rewritten) log.rewrites[n.rewritten] = (log.rewrites[n.rewritten] ?? 0) + 1;
          return n.action;
        }),
      };
    },
    apply(state, action) {
      const wanted = canonicalAction(action);
      let own: Action = action;
      try {
        const match = native(state).value.find((a) => canonicalAction(normalizeAction(a, specs).action) === wanted);
        if (match) own = match;
      } catch {
        // legal() threw; let apply() decide what to do with the action as given
      }
      return engine.apply(state, own);
    },
  };
}
