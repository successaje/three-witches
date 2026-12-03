// grimoire-schema.ts — zod meta-schema for Grimoire files.
//
// The Grimoire holds nouns only. It has no field where a rule could be written.
// This schema rejects any top-level field other than:
//   seats, inputs, components, zones, counters, actions
//
// Rule: validate a file and reject it if it fails. Never silently strip extra fields.

import { z } from "zod";

// ---------------------------------------------------------------------------
// Leaf value types

/** A primitive data-type tag used in inputs and components. */
const ScalarType = z.enum(["string", "integer", "boolean", "money"]);

/** A reference to a component id plus a field (e.g. "catalog.sku"). */
const ComponentRef = z.string().regex(/^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/, "must be componentId.fieldId");

/** An enum type: a non-empty list of string literals. */
const EnumType = z.array(z.string()).nonempty();

/** A per-seat aggregate: each seat gets its own value. */
const PerSeatShape = z.object({ perSeat: ScalarType, default: z.union([z.number(), z.string(), z.boolean()]).optional() });

/** An "orderingOf" shape: a permutation of a component's items. */
const OrderingOfShape = z.object({ orderingOf: z.string() });

/**
 * An inline record type for listOf items — e.g. `{ sku: "catalog.sku", qty: "integer" }`.
 * Each value is a scalar type or a component reference.
 */
const InlineRecordShape: z.ZodType<unknown> = z.record(
  z.string(),
  z.union([ScalarType, ComponentRef, z.string()]),
);

/** A "listOf" shape (used in inputs and zones). */
const ListOfShape: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    listOf: z.union([
      ScalarType,
      ComponentRef,
      CardShape,
      OrderingOfShape,
      InlineRecordShape,
      z.string(),
    ]),
    count: z.number().int().positive().optional(),
  })
);

/** A card-reference type (verbatim component item reference). */
const CardShape = z.object({ suit: z.string(), rank: z.string() }).strict();

// ---------------------------------------------------------------------------
// Seats

const SeatsSchema = z
  .object({
    count: z.number().int().min(1),
    numbering: z.enum(["clockwise", "counterclockwise"]).optional(),
    simultaneousActions: z.enum(["seatOrder", "parallel"]).optional(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Inputs
// Each input field is a scalar, a per-seat shape, a listOf, an orderingOf, a
// boolean, or a reference to a component name.

const InputValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    ScalarType,
    z.literal("boolean"),
    PerSeatShape,
    ListOfShape,
    OrderingOfShape,
    // e.g. { listOf: { orderingOf: "deck" } }
    z.object({ listOf: OrderingOfShape }),
    // One seat chosen at random, e.g. the dealer: { oneOf: "seat" }.
    // inputs.ts already generates this; the schema has to accept it too.
    z.object({ oneOf: z.literal("seat") }).strict(),
    // A named component reference is just a string
    z.string(),
  ])
);

const InputsSchema = z.record(z.string(), InputValueSchema);

// ---------------------------------------------------------------------------
// Components

const CardsDeckSchema = z
  .object({
    type: z.literal("cards"),
    suits: z.array(z.string()).nonempty(),
    ranks: z.array(z.string()).nonempty(),
    named: z.record(z.string(), CardShape).optional(),
  })
  .strict();

const TableComponentSchema = z
  .object({
    type: z.literal("table"),
    source: z.string(),
    key: z.string(),
    columns: z.record(z.string(), z.union([ScalarType, EnumType])),
  })
  .strict();

const NamesComponentSchema = z
  .object({
    type: z.literal("names"),
    values: z.array(z.string()).nonempty(),
  })
  .strict();

const ComponentSchema = z.union([CardsDeckSchema, TableComponentSchema, NamesComponentSchema]);
const ComponentsSchema = z.record(z.string(), ComponentSchema);

// ---------------------------------------------------------------------------
// Zones

const ZoneSchema = z
  .object({
    per: z.enum(["seat", "table"]),
    holds: z.string(),
    ordered: z.boolean().optional(),
  })
  .strict();

const ZonesSchema = z.record(z.string(), ZoneSchema);

// ---------------------------------------------------------------------------
// Counters

const CounterSchema = z
  .object({
    per: z.enum(["seat", "table"]),
    type: z.union([ScalarType, z.literal("money")]),
  })
  .strict();

const CountersSchema = z.record(z.string(), CounterSchema);

// ---------------------------------------------------------------------------
// Actions
// Each action shape is a record of field-name → field-type. The types are
// scalar types, card references, listOf shapes, or component references.

const ActionFieldSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    ScalarType,
    z.string(), // component reference
    ListOfShape,
    CardShape,
  ])
);

const ActionShapeSchema = z.record(z.string(), ActionFieldSchema);
const ActionsSchema = z.record(z.string(), ActionShapeSchema);

// ---------------------------------------------------------------------------
// Top-level Grimoire schema
//
// IMPORTANT: strictObject rejects any extra top-level key. That enforces the
// rule that the Grimoire holds nouns only: no field where a rule could hide.

export const GrimoireSchema = z
  .object({
    seats: SeatsSchema,
    inputs: InputsSchema,
    components: ComponentsSchema,
    zones: ZonesSchema,
    counters: CountersSchema,
    actions: ActionsSchema,
  })
  .strict();

export type Grimoire = z.infer<typeof GrimoireSchema>;

/**
 * Parse and validate a Grimoire object.
 * Throws a ZodError if any field is invalid or any unexpected top-level key
 * is present.
 */
export function validateGrimoire(raw: unknown): Grimoire {
  return GrimoireSchema.parse(raw);
}

/**
 * Like `validateGrimoire` but returns a result instead of throwing.
 */
export function safeValidateGrimoire(raw: unknown): z.SafeParseReturnType<unknown, Grimoire> {
  return GrimoireSchema.safeParse(raw);
}
