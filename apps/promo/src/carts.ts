// carts.ts — deterministic cart input generator for promo trials.
//
// Given a catalog, Grimoire, and seed, produces one Input matching the
// Grimoire's `inputs` for a promo store (cart, codes, firstOrder).

import type { Grimoire } from "../../../coven/src/grimoire-schema.ts";
import type { Input } from "../../../coven/src/contract.ts";

// ---------------------------------------------------------------------------
// Seeded PRNG: xorshift32 (same as coven/src/inputs.ts)

class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  next(): number {
    this.state ^= this.state << 13;
    this.state ^= this.state >>> 17;
    this.state ^= this.state << 5;
    return (this.state >>> 0) / 0x100000000;
  }

  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }

  nextBoolean(): boolean {
    return this.next() < 0.5;
  }
}

// ---------------------------------------------------------------------------
// Catalog row

export interface CatalogRow {
  sku: string;
  name: string;
  category: string;
  price: number;
  unit_cost: number;
}

/**
 * Parse catalog.csv into an array of CatalogRow objects.
 * Prices are in dollars (string) → convert to integer cents.
 */
export function parseCatalog(csv: string): CatalogRow[] {
  const lines = csv.trim().split("\n");
  if (lines.length < 2) return [];

  const header = lines[0].split(",");
  const skuIdx = header.indexOf("sku");
  const nameIdx = header.indexOf("name");
  const catIdx = header.indexOf("category");
  const priceIdx = header.indexOf("price");
  const costIdx = header.indexOf("unit_cost");

  const rows: CatalogRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    if (cols.length < header.length) continue;

    rows.push({
      sku: cols[skuIdx],
      name: cols[nameIdx],
      category: cols[catIdx],
      price: Math.round(Number.parseFloat(cols[priceIdx]) * 100),
      unit_cost: Math.round(Number.parseFloat(cols[costIdx]) * 100),
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Cart input generator

/**
 * Generate one Input for a promo store.
 * Shape: { cart: [{ sku, qty }], codes: ["CODE"], firstOrder: boolean }
 */
export function generateCartInput(
  grimoire: Grimoire,
  catalogRows: CatalogRow[],
  seed: number,
): Input {
  const rng = new SeededRng(seed);

  // Cart: 1-4 items
  const cartSize = 1 + rng.nextInt(4);
  const cart: Array<{ sku: string; qty: number }> = [];
  for (let i = 0; i < cartSize; i++) {
    const row = catalogRows[rng.nextInt(catalogRows.length)];
    const qty = 1 + rng.nextInt(6);
    cart.push({ sku: row.sku, qty });
  }

  // Codes: 0-2 from the grimoire
  const codeComp = grimoire.components.code;
  const availableCodes =
    codeComp && codeComp.type === "names" ? codeComp.values : [];
  const codeCount = rng.nextInt(3); // 0, 1, or 2
  const codes: string[] = [];
  for (let i = 0; i < codeCount && availableCodes.length > 0; i++) {
    const code = availableCodes[rng.nextInt(availableCodes.length)];
    if (!codes.includes(code)) {
      codes.push(code);
    }
  }

  // firstOrder: random boolean
  const firstOrder = rng.nextBoolean();

  return { cart, codes, firstOrder };
}
