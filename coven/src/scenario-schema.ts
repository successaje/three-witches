// scenario-schema.ts — JSON schema (and zod) for scenario files.
//
// Hecate writes scenarios to out/scenario.json. The harness reads them to seed
// targeted trials that make a specific clause situation likely.
// This file is copied into every Hecate cell as inputs/scenario-schema.json.

import { z } from "zod";

/** A per-seat policy override for a scenario. */
const SeatPolicySchema = z.enum(["random", "greedy-win", "greedy-lose"]);

/**
 * A scenario describes:
 * - which clause it targets;
 * - an initial state fragment that makes the clause situation reachable;
 * - an optional per-seat policy (defaults to "random");
 * - an optional note for the designer.
 */
export const ScenarioSchema = z
  .object({
    clause: z.string().min(1, "clause ID is required"),
    description: z.string().optional(),
    /** Partial input overrides. The harness fills in everything else at random. */
    input: z.record(z.string(), z.unknown()).optional(),
    /** Per-seat policy override. Missing seats default to "random". */
    policies: z.record(z.string(), SeatPolicySchema).optional(),
    note: z.string().optional(),
  })
  .strict();

export type Scenario = z.infer<typeof ScenarioSchema>;

export function validateScenario(raw: unknown): Scenario {
  return ScenarioSchema.parse(raw);
}

/**
 * The JSON Schema representation for use in Hecate cells
 * (inputs/scenario-schema.json).
 */
export const ScenarioJsonSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  title: "Scenario",
  type: "object",
  required: ["clause"],
  additionalProperties: false,
  properties: {
    clause: { type: "string", minLength: 1, description: "Clause ID this scenario targets (e.g. c7)." },
    description: { type: "string", description: "One-line description for logs." },
    input: {
      type: "object",
      description: "Partial input overrides. The harness fills in everything else at random.",
      additionalProperties: true,
    },
    policies: {
      type: "object",
      description: "Per-seat policy override. Missing seats default to random.",
      additionalProperties: { type: "string", enum: ["random", "greedy-win", "greedy-lose"] },
    },
    note: { type: "string", description: "Optional note for the designer." },
  },
} as const;
