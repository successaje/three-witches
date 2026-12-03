// Tests for grimoire-schema.ts
// Verifies that the meta-schema accepts valid Grimoires and rejects extra top-level fields.

import { describe, it, expect } from "vitest";
import { validateGrimoire, safeValidateGrimoire } from "./grimoire-schema.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const MINIMAL: unknown = {
  seats: { count: 1 },
  inputs: {},
  components: {},
  zones: {},
  counters: {},
  actions: {},
};

describe("validateGrimoire", () => {
  it("accepts a minimal valid Grimoire", () => {
    const g = validateGrimoire(MINIMAL);
    expect(g.seats.count).toBe(1);
  });

  it("accepts the Hearts Grimoire from the repo", () => {
    const raw = JSON.parse(readFileSync(join(REPO, "apps/tabletop/games/hearts/grimoire.json"), "utf8"));
    expect(() => validateGrimoire(raw)).not.toThrow();
  });

  it("accepts the Hex Grimoire from the repo", () => {
    const raw = JSON.parse(readFileSync(join(REPO, "apps/tabletop/games/hex/grimoire.json"), "utf8"));
    expect(() => validateGrimoire(raw)).not.toThrow();
  });

  it("accepts the Promo demo Grimoire from the repo", () => {
    const raw = JSON.parse(readFileSync(join(REPO, "apps/promo/stores/demo/grimoire.json"), "utf8"));
    expect(() => validateGrimoire(raw)).not.toThrow();
  });

  it("rejects a Grimoire with an extra top-level field", () => {
    const bad = { ...MINIMAL as object, rules: "you must draw a card first" };
    const result = safeValidateGrimoire(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      const msg = result.error.issues.map((i) => i.message).join(" ");
      expect(msg).toMatch(/unrecognized key/i);
    }
  });

  it("rejects a Grimoire missing required top-level fields", () => {
    const bad = { seats: { count: 2 } };
    expect(() => validateGrimoire(bad)).toThrow();
  });

  it("rejects seats.count < 1", () => {
    const bad = { ...MINIMAL as object, seats: { count: 0 } };
    expect(() => validateGrimoire(bad)).toThrow();
  });

  it("rejects extra fields inside seats", () => {
    const bad = { ...MINIMAL as object, seats: { count: 2, rule: "first player goes first" } };
    expect(() => validateGrimoire(bad)).toThrow();
  });

  it("rejects extra fields inside a zone", () => {
    const bad = {
      ...MINIMAL as object,
      zones: { hand: { per: "seat", holds: "card", ordered: false, maxSize: 7 } },
    };
    expect(() => validateGrimoire(bad)).toThrow();
  });

  it("rejects extra fields inside a counter", () => {
    const bad = {
      ...MINIMAL as object,
      counters: { score: { per: "seat", type: "integer", default: 0 } },
    };
    expect(() => validateGrimoire(bad)).toThrow();
  });

  it("accepts a cards deck component", () => {
    const g = validateGrimoire({
      ...MINIMAL as object,
      components: {
        deck: { type: "cards", suits: ["hearts", "spades"], ranks: ["A", "2"] },
      },
    });
    expect(g.components).toBeDefined();
  });

  it("rejects a cards deck with no suits", () => {
    expect(() =>
      validateGrimoire({
        ...MINIMAL as object,
        components: { deck: { type: "cards", suits: [], ranks: ["A"] } },
      })
    ).toThrow();
  });

  it("accepts a table component", () => {
    const g = validateGrimoire({
      ...MINIMAL as object,
      components: {
        catalog: {
          type: "table",
          source: "catalog.csv",
          key: "sku",
          columns: { sku: "string", price: "money" },
        },
      },
    });
    expect(g.components.catalog).toBeDefined();
  });

  it("accepts a names component", () => {
    const g = validateGrimoire({
      ...MINIMAL as object,
      components: { code: { type: "names", values: ["PROMO10"] } },
    });
    expect(g.components.code).toBeDefined();
  });
});
