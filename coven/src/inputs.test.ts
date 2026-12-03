// inputs.test.ts — tests for the input generator.

import { describe, it, expect } from "vitest";
import { generateInput } from "./inputs.ts";
import type { Grimoire } from "./grimoire-schema.ts";

describe("generateInput", () => {
  it("produces identical inputs for identical seeds", () => {
    const grimoire: Grimoire = {
      seats: { count: 2 },
      inputs: {
        deck: { orderingOf: "deck" },
        dealer: { oneOf: "seat" },
      },
      components: {
        deck: {
          type: "cards",
          suits: ["hearts", "spades"],
          ranks: ["A", "2"],
        },
      },
      zones: {},
      counters: {},
      actions: {},
    };

    const input1 = generateInput(grimoire, 42);
    const input2 = generateInput(grimoire, 42);
    expect(input1).toEqual(input2);
  });

  it("produces different inputs for different seeds", () => {
    const grimoire: Grimoire = {
      seats: { count: 2 },
      inputs: { deck: { orderingOf: "deck" } },
      components: {
        deck: {
          type: "cards",
          suits: ["hearts", "spades"],
          ranks: ["A", "2"],
        },
      },
      zones: {},
      counters: {},
      actions: {},
    };

    const input1 = generateInput(grimoire, 1);
    const input2 = generateInput(grimoire, 2);
    expect(input1).not.toEqual(input2);
  });

  it("generates a full deck ordering", () => {
    const grimoire: Grimoire = {
      seats: { count: 2 },
      inputs: { deck: { orderingOf: "deck" } },
      components: {
        deck: {
          type: "cards",
          suits: ["hearts", "spades"],
          ranks: ["A", "2", "3"],
        },
      },
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 1) as { deck: Array<{ suit: string; rank: string }> };
    expect(input.deck).toHaveLength(6); // 2 suits × 3 ranks
    expect(input.deck.every((c) => typeof c.suit === "string" && typeof c.rank === "string")).toBe(true);
  });

  it("generates oneOf seat selection", () => {
    const grimoire: Grimoire = {
      seats: { count: 4 },
      inputs: { dealer: { oneOf: "seat" } },
      components: {},
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 10) as { dealer: number };
    expect(input.dealer).toBeGreaterThanOrEqual(0);
    expect(input.dealer).toBeLessThan(4);
  });

  it("generates perSeat with default", () => {
    const grimoire: Grimoire = {
      seats: { count: 3 },
      inputs: { startScores: { perSeat: "integer", default: 100 } },
      components: {},
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 5) as { startScores: number[] };
    expect(input.startScores).toEqual([100, 100, 100]);
  });

  it("generates perSeat without default", () => {
    const grimoire: Grimoire = {
      seats: { count: 2 },
      inputs: { scores: { perSeat: "integer" } },
      components: {},
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 7) as { scores: number[] };
    expect(input.scores).toEqual([0, 0]);
  });

  it("generates listOf with orderingOf", () => {
    const grimoire: Grimoire = {
      seats: { count: 2 },
      inputs: {
        deals: {
          listOf: { orderingOf: "deck" },
          count: 2,
        },
      },
      components: {
        deck: {
          type: "cards",
          suits: ["hearts"],
          ranks: ["A", "2"],
        },
      },
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 20) as { deals: Array<Array<{ suit: string; rank: string }>> };
    expect(input.deals).toHaveLength(2);
    expect(input.deals[0]).toHaveLength(2);
    expect(input.deals[1]).toHaveLength(2);
  });

  it("generates scalar types", () => {
    const grimoire: Grimoire = {
      seats: { count: 1 },
      inputs: {
        name: "string" as const,
        count: "integer" as const,
        flag: "boolean" as const,
      },
      components: {},
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 1) as { name: string; count: number; flag: boolean };
    expect(typeof input.name).toBe("string");
    expect(typeof input.count).toBe("number");
    expect(typeof input.flag).toBe("boolean");
  });

  it("handles complex nested inputs from Hex", () => {
    const grimoire: Grimoire = {
      seats: { count: 4 },
      inputs: {
        deals: {
          listOf: { orderingOf: "deck" },
        },
        startScores: { perSeat: "integer", default: 0 },
      },
      components: {
        deck: {
          type: "cards",
          suits: ["hearts", "spades"],
          ranks: ["A", "2"],
        },
      },
      zones: {},
      counters: {},
      actions: {},
    };

    const input = generateInput(grimoire, 100) as {
      deals: Array<Array<{ suit: string; rank: string }>>;
      startScores: number[];
    };
    expect(Array.isArray(input.deals)).toBe(true);
    expect(input.deals.length).toBeGreaterThan(0);
    expect(input.startScores).toEqual([0, 0, 0, 0]);
  });
});
