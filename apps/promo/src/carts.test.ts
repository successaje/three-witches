// carts.test.ts — tests for promo cart generator
import { describe, it, expect } from "vitest";
import { generateCartInput, parseCatalog, type CatalogRow } from "./carts.ts";
import type { Grimoire } from "../../../coven/src/grimoire-schema.ts";

const mockCatalog = `sku,name,category,price,unit_cost
CST-VAMP,Vampire Cloak,costume,39.99,18.00
ACC-HAT,Witch Hat,accessory,12.99,4.20
CDY-CORN,Candy Corn,candy,4.49,2.10`;

const mockGrimoire: Grimoire = {
  seats: { count: 1 },
  inputs: {
    cart: { listOf: { sku: "catalog.sku", qty: "integer" } },
    codes: { listOf: "code" },
    firstOrder: "boolean",
  },
  components: {
    catalog: {
      type: "table",
      source: "catalog.csv",
      key: "sku",
      columns: {
        sku: "string",
        name: "string",
        category: ["costume", "accessory", "candy"],
        price: "money",
        unit_cost: "money",
      },
    },
    code: { type: "names", values: ["BOO10", "FIRSTFRIGHT"] },
  },
  zones: {},
  counters: {
    total: { per: "table", type: "money" },
  },
  actions: {},
};

describe("parseCatalog", () => {
  it("parses CSV into CatalogRow objects", () => {
    const rows = parseCatalog(mockCatalog);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({
      sku: "CST-VAMP",
      name: "Vampire Cloak",
      category: "costume",
      price: 3999,
      unit_cost: 1800,
    });
  });

  it("converts dollar prices to integer cents", () => {
    const rows = parseCatalog(mockCatalog);
    expect(rows[1].price).toBe(1299);
    expect(rows[1].unit_cost).toBe(420);
  });
});

describe("generateCartInput", () => {
  const catalogRows = parseCatalog(mockCatalog);

  it("is deterministic: same seed produces same output", () => {
    const input1 = generateCartInput(mockGrimoire, catalogRows, 42);
    const input2 = generateCartInput(mockGrimoire, catalogRows, 42);
    expect(input1).toEqual(input2);
  });

  it("produces different outputs for different seeds", () => {
    const input1 = generateCartInput(mockGrimoire, catalogRows, 1);
    const input2 = generateCartInput(mockGrimoire, catalogRows, 2);
    expect(input1).not.toEqual(input2);
  });

  it("generates cart with 1-4 items", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const input = generateCartInput(mockGrimoire, catalogRows, seed) as {
        cart: Array<{ sku: string; qty: number }>;
        codes: string[];
        firstOrder: boolean;
      };
      expect(input.cart.length).toBeGreaterThanOrEqual(1);
      expect(input.cart.length).toBeLessThanOrEqual(4);
    }
  });

  it("generates qty in range 1-6", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const input = generateCartInput(mockGrimoire, catalogRows, seed) as {
        cart: Array<{ sku: string; qty: number }>;
        codes: string[];
        firstOrder: boolean;
      };
      for (const item of input.cart) {
        expect(item.qty).toBeGreaterThanOrEqual(1);
        expect(item.qty).toBeLessThanOrEqual(6);
      }
    }
  });

  it("uses skus from the catalog", () => {
    const validSkus = catalogRows.map((r) => r.sku);
    for (let seed = 1; seed <= 20; seed++) {
      const input = generateCartInput(mockGrimoire, catalogRows, seed) as {
        cart: Array<{ sku: string; qty: number }>;
        codes: string[];
        firstOrder: boolean;
      };
      for (const item of input.cart) {
        expect(validSkus).toContain(item.sku);
      }
    }
  });

  it("generates 0-2 codes", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const input = generateCartInput(mockGrimoire, catalogRows, seed) as {
        cart: Array<{ sku: string; qty: number }>;
        codes: string[];
        firstOrder: boolean;
      };
      expect(input.codes.length).toBeGreaterThanOrEqual(0);
      expect(input.codes.length).toBeLessThanOrEqual(2);
    }
  });

  it("uses codes from grimoire.components.code", () => {
    const validCodes = ["BOO10", "FIRSTFRIGHT"];
    for (let seed = 1; seed <= 20; seed++) {
      const input = generateCartInput(mockGrimoire, catalogRows, seed) as {
        cart: Array<{ sku: string; qty: number }>;
        codes: string[];
        firstOrder: boolean;
      };
      for (const code of input.codes) {
        expect(validCodes).toContain(code);
      }
    }
  });

  it("generates boolean firstOrder", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const input = generateCartInput(mockGrimoire, catalogRows, seed) as {
        cart: Array<{ sku: string; qty: number }>;
        codes: string[];
        firstOrder: boolean;
      };
      expect(typeof input.firstOrder).toBe("boolean");
    }
  });

  it("matches grimoire.inputs shape", () => {
    const input = generateCartInput(mockGrimoire, catalogRows, 1) as {
      cart: Array<{ sku: string; qty: number }>;
      codes: string[];
      firstOrder: boolean;
    };
    expect(input).toHaveProperty("cart");
    expect(input).toHaveProperty("codes");
    expect(input).toHaveProperty("firstOrder");
    expect(Array.isArray(input.cart)).toBe(true);
    expect(Array.isArray(input.codes)).toBe(true);
  });
});
