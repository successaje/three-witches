// inputs.ts — deterministic input generator for trials.
//
// Given a validated Grimoire and an integer seed, produces one Input that
// matches the Grimoire's `inputs` section. Handles orderingOf (deck shuffles),
// oneOf (seat selection), perSeat, listOf, and scalars.

import type { Grimoire } from "./grimoire-schema.ts";
import type { Input } from "./contract.ts";

// ---------------------------------------------------------------------------
// Seeded PRNG: xorshift32
//
// Deterministic, no Math.random. Same seed → same sequence.

class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state ^= this.state << 13;
    this.state ^= this.state >>> 17;
    this.state ^= this.state << 5;
    return (this.state >>> 0) / 0x100000000;
  }

  /** Returns an integer in [0, max). */
  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }
}

// ---------------------------------------------------------------------------
// Fisher-Yates shuffle

function shuffle<T>(array: T[], rng: SeededRng): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// ---------------------------------------------------------------------------
// Card deck builder

interface Card {
  suit: string;
  rank: string;
}

function buildDeck(grimoire: Grimoire, componentId: string): Card[] {
  const comp = grimoire.components[componentId];
  if (!comp || comp.type !== "cards") {
    throw new Error(`Component ${componentId} is not a cards deck`);
  }
  const cards: Card[] = [];
  for (const suit of comp.suits) {
    for (const rank of comp.ranks) {
      cards.push({ suit, rank });
    }
  }
  return cards;
}

// ---------------------------------------------------------------------------
// Input value generator

type InputSpec = unknown;

function generateInputValue(
  spec: InputSpec,
  grimoire: Grimoire,
  rng: SeededRng,
): unknown {
  // Scalar types
  if (spec === "string") return "default";
  if (spec === "integer") return 0;
  if (spec === "boolean") return false;
  if (spec === "money") return 0;

  // Object shapes
  if (typeof spec === "object" && spec !== null && !Array.isArray(spec)) {
    const obj = spec as Record<string, unknown>;

    // orderingOf: a full deck order
    if ("orderingOf" in obj && typeof obj.orderingOf === "string") {
      const deck = buildDeck(grimoire, obj.orderingOf);
      return shuffle(deck, rng);
    }

    // oneOf: pick one seat (0..count-1)
    if ("oneOf" in obj && obj.oneOf === "seat") {
      return rng.nextInt(grimoire.seats.count);
    }

    // perSeat: an array of values, one per seat
    if ("perSeat" in obj) {
      const seatCount = grimoire.seats.count;
      const defaultValue = "default" in obj ? obj.default : 0;
      return Array(seatCount).fill(defaultValue);
    }

    // listOf: an array of items
    if ("listOf" in obj) {
      const itemSpec = obj.listOf;
      const count = typeof obj.count === "number" ? obj.count : 1;
      const items: unknown[] = [];
      for (let i = 0; i < count; i++) {
        items.push(generateInputValue(itemSpec, grimoire, rng));
      }
      return items;
    }

    // Inline record for listOf items (e.g. {sku: "catalog.sku", qty: "integer"})
    // Not typically a top-level input shape, but handle it for completeness
    const keys = Object.keys(obj);
    const record: Record<string, unknown> = {};
    for (const key of keys) {
      record[key] = generateInputValue(obj[key], grimoire, rng);
    }
    return record;
  }

  // Component reference (string, e.g. "deck")
  if (typeof spec === "string" && grimoire.components[spec]) {
    const comp = grimoire.components[spec];
    if (comp.type === "cards") {
      // Return a single card
      const deck = buildDeck(grimoire, spec);
      return deck[rng.nextInt(deck.length)];
    }
    if (comp.type === "names") {
      return comp.values[rng.nextInt(comp.values.length)];
    }
    if (comp.type === "table") {
      // Return a reference to a row key — for simplicity, return "row0"
      return "row0";
    }
  }

  // Unknown spec — return null
  return null;
}

// ---------------------------------------------------------------------------
// Main: generate a full input

export function generateInput(grimoire: Grimoire, seed: number): Input {
  const rng = new SeededRng(seed);
  const input: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(grimoire.inputs)) {
    input[key] = generateInputValue(spec, grimoire, rng);
  }
  return input;
}
