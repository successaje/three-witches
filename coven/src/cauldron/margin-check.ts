// margin-check.ts — margin finding detection for promo trials.
//
// For each cart, runs all three engines to completion and compares the final
// total to the cart's cost. Reports exploits (all engines agree on a losing
// total) and ambiguities (engines disagree on the total).

import type { WitchEngine, Input } from "../contract.ts";

export interface MarginFinding {
  kind: "exploit" | "ambiguity";
  cart: Input;
  seed: number;
  engineTotals: { a: number; b: number; c: number };
  cost: number;
  loss: number;
}

export interface CatalogRow {
  sku: string;
  name: string;
  category: string;
  price: number;
  unit_cost: number;
}

interface Engines {
  a: WitchEngine;
  b: WitchEngine;
  c: WitchEngine;
}

/**
 * Compute the cost of a cart from catalog unit costs.
 * Cart shape: { cart: [{ sku, qty }], codes, firstOrder }
 */
function computeCost(cart: Input, catalog: CatalogRow[]): number {
  const cartObj = cart as { cart: Array<{ sku: string; qty: number }> };
  const catalogMap = new Map(catalog.map((r) => [r.sku, r]));

  let total = 0;
  for (const item of cartObj.cart) {
    const row = catalogMap.get(item.sku);
    if (row) {
      total += row.unit_cost * item.qty;
    }
  }
  return total;
}

/**
 * Run an engine to completion and extract the final total counter.
 * Returns the total in integer cents, or null if the engine crashes.
 */
function runToCompletion(
  engine: WitchEngine,
  input: Input,
  stepLimit = 2000,
): number | null {
  try {
    const config = {};
    const setup = engine.setup(config, input);
    let state = setup.value;

    for (let step = 0; step < stepLimit; step++) {
      const actor = engine.toAct(state);
      if (actor === null) break;

      const legalResult = engine.legal(state);
      const actions = legalResult.value;
      if (actions.length === 0) break;

      // Take first legal action
      const applyResult = engine.apply(state, actions[0]);
      state = applyResult.value;
    }

    // Extract total from observation
    const obs = engine.observe(state);
    const total = (obs as { total?: number }).total;
    return typeof total === "number" ? total : null;
  } catch {
    return null;
  }
}

/**
 * Check all carts for margin findings.
 * Returns findings sorted by descending loss (cost - total).
 */
export function checkMargins(
  engines: Engines,
  inputs: Input[],
  seeds: number[],
  catalog: CatalogRow[],
): MarginFinding[] {
  const findings: MarginFinding[] = [];
  const seenFindings = new Map<string, MarginFinding>();

  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    const seed = seeds[i] ?? i + 1;
    const cost = computeCost(input, catalog);

    const totalA = runToCompletion(engines.a, input);
    const totalB = runToCompletion(engines.b, input);
    const totalC = runToCompletion(engines.c, input);

    // Skip if any engine crashed
    if (totalA === null || totalB === null || totalC === null) continue;

    // Skip if no margin issue
    const minTotal = Math.min(totalA, totalB, totalC);
    if (minTotal >= cost) continue;

    // Determine kind
    const allAgree = totalA === totalB && totalB === totalC;
    const kind = allAgree ? "exploit" : "ambiguity";
    const loss = cost - minTotal;

    const finding: MarginFinding = {
      kind,
      cart: input,
      seed,
      engineTotals: { a: totalA, b: totalB, c: totalC },
      cost,
      loss,
    };

    // Keep only the smallest cart per (kind, loss) tuple
    const key = `${kind}-${loss}`;
    const existing = seenFindings.get(key);
    if (!existing || cartSize(input) < cartSize(existing.cart)) {
      seenFindings.set(key, finding);
    }
  }

  findings.push(...seenFindings.values());
  findings.sort((a, b) => b.loss - a.loss);
  return findings;
}

/** Measure cart size (number of line items). */
function cartSize(cart: Input): number {
  const cartObj = cart as { cart: Array<{ sku: string; qty: number }> };
  return cartObj.cart.length;
}
