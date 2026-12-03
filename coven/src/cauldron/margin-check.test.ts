// margin-check.test.ts — tests for margin finding detection
import { describe, it, expect } from "vitest";
import { checkMargins, type CatalogRow, type MarginFinding } from "./margin-check.ts";
import type { WitchEngine, Cited, Input } from "../contract.ts";

const mockCatalog: CatalogRow[] = [
  { sku: "A", name: "Item A", category: "cat", price: 1000, unit_cost: 400 },
  { sku: "B", name: "Item B", category: "cat", price: 2000, unit_cost: 800 },
  { sku: "C", name: "Item C", category: "cat", price: 500, unit_cost: 200 },
];

// Mock engine that returns a fixed total
function mockEngine(finalTotal: number): WitchEngine {
  return {
    setup(_config, input): Cited<{ total: number }> {
      return { value: { total: 0 }, cites: [] };
    },
    toAct(_state): null {
      return null; // game over immediately
    },
    legal(_state): Cited<unknown[]> {
      return { value: [], cites: [] };
    },
    apply(state, _action): Cited<{ total: number }> {
      return { value: state, cites: [] };
    },
    observe(state): { total: number } {
      return { total: (state as { total: number }).total };
    },
    scores(_state): Record<number, number> {
      return { 0: 0 };
    },
  };
}

// Engine that sets total in setup based on input
function engineWithTotal(totalFn: (input: Input) => number): WitchEngine {
  return {
    setup(_config, input): Cited<{ total: number }> {
      return { value: { total: totalFn(input) }, cites: [] };
    },
    toAct(_state): null {
      return null;
    },
    legal(_state): Cited<unknown[]> {
      return { value: [], cites: [] };
    },
    apply(state, _action): Cited<{ total: number }> {
      return { value: state, cites: [] };
    },
    observe(state): { total: number } {
      return { total: (state as { total: number }).total };
    },
    scores(_state): Record<number, number> {
      return { 0: 0 };
    },
  };
}

describe("checkMargins", () => {
  it("detects exploit when all engines agree on losing total", () => {
    const cart = { cart: [{ sku: "A", qty: 2 }], codes: [], firstOrder: false };
    const cost = 400 * 2; // 800 cents

    const engines = {
      a: engineWithTotal(() => 500), // below cost
      b: engineWithTotal(() => 500),
      c: engineWithTotal(() => 500),
    };

    const findings = checkMargins(engines, [cart], [1], mockCatalog);
    expect(findings).toHaveLength(1);
    expect(findings[0].kind).toBe("exploit");
    expect(findings[0].cost).toBe(800);
    expect(findings[0].engineTotals).toEqual({ a: 500, b: 500, c: 500 });
    expect(findings[0].loss).toBe(300);
  });

  it("detects ambiguity when engines disagree on total", () => {
    const cart = { cart: [{ sku: "B", qty: 1 }], codes: [], firstOrder: false };
    const cost = 800;

    const engines = {
      a: engineWithTotal(() => 500), // below cost
      b: engineWithTotal(() => 600), // below cost
      c: engineWithTotal(() => 700), // below cost
    };

    const findings = checkMargins(engines, [cart], [1], mockCatalog);
    expect(findings).toHaveLength(1);
    expect(findings[0].kind).toBe("ambiguity");
    expect(findings[0].loss).toBe(300); // 800 - 500
  });

  it("ignores carts where total >= cost", () => {
    const cart = { cart: [{ sku: "A", qty: 1 }], codes: [], firstOrder: false };
    const cost = 400;

    const engines = {
      a: engineWithTotal(() => 500), // above cost
      b: engineWithTotal(() => 500),
      c: engineWithTotal(() => 500),
    };

    const findings = checkMargins(engines, [cart], [1], mockCatalog);
    expect(findings).toHaveLength(0);
  });

  it("computes cart cost correctly", () => {
    const cart = {
      cart: [
        { sku: "A", qty: 2 },
        { sku: "B", qty: 1 },
        { sku: "C", qty: 3 },
      ],
      codes: [],
      firstOrder: false,
    };
    const cost = 400 * 2 + 800 * 1 + 200 * 3; // 2200

    const engines = {
      a: engineWithTotal(() => 1000),
      b: engineWithTotal(() => 1000),
      c: engineWithTotal(() => 1000),
    };

    const findings = checkMargins(engines, [cart], [1], mockCatalog);
    expect(findings).toHaveLength(1);
    expect(findings[0].cost).toBe(2200);
  });

  it("sorts findings by descending loss", () => {
    const cart1 = { cart: [{ sku: "A", qty: 1 }], codes: [], firstOrder: false };
    const cart2 = { cart: [{ sku: "B", qty: 1 }], codes: [], firstOrder: false };

    const engines = {
      a: engineWithTotal(() => 100),
      b: engineWithTotal(() => 100),
      c: engineWithTotal(() => 100),
    };

    const findings = checkMargins(engines, [cart1, cart2], [1, 2], mockCatalog);
    expect(findings).toHaveLength(2);
    expect(findings[0].loss).toBeGreaterThan(findings[1].loss);
  });

  it("keeps smallest cart per finding kind", () => {
    const cart1 = { cart: [{ sku: "A", qty: 1 }], codes: [], firstOrder: false };
    const cart2 = {
      cart: [
        { sku: "A", qty: 1 },
        { sku: "B", qty: 1 },
      ],
      codes: [],
      firstOrder: false,
    };
    // Both have same loss (cost - 100), exploit kind
    // cost1 = 400, cost2 = 1200

    const engines = {
      a: engineWithTotal((input) => {
        const c = input as { cart: Array<{ sku: string; qty: number }> };
        return c.cart.length === 1 ? 300 : 1100; // loss = 100 for both
      }),
      b: engineWithTotal((input) => {
        const c = input as { cart: Array<{ sku: string; qty: number }> };
        return c.cart.length === 1 ? 300 : 1100;
      }),
      c: engineWithTotal((input) => {
        const c = input as { cart: Array<{ sku: string; qty: number }> };
        return c.cart.length === 1 ? 300 : 1100;
      }),
    };

    const findings = checkMargins(engines, [cart1, cart2], [1, 2], mockCatalog);
    // Should keep only the smaller cart (cart1)
    expect(findings).toHaveLength(1);
    expect(
      (findings[0].cart as { cart: Array<{ sku: string; qty: number }> }).cart.length,
    ).toBe(1);
  });
});
