import { describe, it, expect } from "vitest";
import { normalizeAction, normalizeEngine, type NormalizeLog } from "./normalize.ts";
import type { WitchEngine } from "../contract.ts";

const specs = { light: { card: "card" }, sendWraith: { card: "card", target: "seat" }, endTurn: {} };
const card = { suit: "green", rank: "3" };

describe("normalizeAction", () => {
  it("wraps a payload that left out the only field's name", () => {
    expect(normalizeAction({ light: card }, specs)).toEqual({ action: { light: { card } }, rewritten: "light" });
  });
  it("leaves actions already in the Grimoire's spelling alone", () => {
    expect(normalizeAction({ light: { card } }, specs).rewritten).toBeNull();
    expect(normalizeAction({ endTurn: {} }, specs).rewritten).toBeNull();
  });
  it("never guesses for actions with several fields, or unknown kinds", () => {
    expect(normalizeAction({ sendWraith: card }, specs).rewritten).toBeNull();
    expect(normalizeAction({ mystery: card }, specs).rewritten).toBeNull();
  });
});

describe("normalizeEngine", () => {
  // An engine that spells light without the field name, and only accepts its own spelling.
  const terse: WitchEngine = {
    setup: () => ({ value: { lit: [] as unknown[] }, cites: [] }),
    toAct: () => 0,
    legal: () => ({ value: [{ light: card }, { endTurn: {} }], cites: [] }),
    apply: (state, action) => {
      if ("light" in action && !("suit" in (action.light as object))) throw new Error("expected my own spelling");
      return { value: { lit: [...(state as { lit: unknown[] }).lit, action] }, cites: [] };
    },
    observe: () => ({}),
    scores: () => ({ 0: 0 }),
  };

  it("offers the Grimoire spelling and applies it in the engine's own", () => {
    const log: NormalizeLog = { rewrites: {} };
    const e = normalizeEngine(terse, specs, log);
    const state = e.setup({}, null).value;
    expect(e.legal(state).value).toContainEqual({ light: { card } });
    const next = e.apply(state, { light: { card } }).value as { lit: unknown[] };
    expect(next.lit).toEqual([{ light: card }]);
    expect(log.rewrites.light).toBe(1);
  });
});
