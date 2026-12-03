// hecate/verdict-schema.ts — zod schema for Hecate's out/verdict.json.
//
// Hecate writes a verdict after judging a cluster. This schema validates it
// before the harness acts on it. A verdict that fails validation is returned
// to Hecate once with the error. If it fails again, it shows as "unclassified".

import { z } from "zod";

const WitchLabel = z.enum(["A", "B", "C"]);
const ClauseId = z.string().min(1);

const ReadingSchema = z
  .object({
    witches: z.array(WitchLabel).nonempty(),
    summary: z.string().min(1),
    support: z.string().min(1),
    rewrite: z.string().min(1),
  })
  .strict();

const FixSchema = z
  .object({
    witch: WitchLabel,
    clause: ClauseId,
    sentence: z.string().min(1),
    request: z.string().min(1),
  })
  .strict();

const VocabularySchema = z
  .object({
    missing: z.string().min(1),
    suggestion: z.string().min(1),
  })
  .strict();

export const VerdictSchema = z
  .object({
    cluster: z.string().min(1),
    class: z.enum(["ambiguity", "gap", "contradiction", "witch-bug", "vocabulary-gap"]),
    clauses: z.array(ClauseId).nonempty("at least one clause ID required"),
    question: z.string().optional(),
    readings: z.array(ReadingSchema).optional(),
    fix: FixSchema.optional(),
    vocabulary: VocabularySchema.optional(),
    confidence: z.enum(["high", "medium", "low"]),
    reasoning: z.string().min(1),
  })
  .strict()
  .superRefine((v, ctx) => {
    const cls = v.class;

    // Readings required for ambiguity, gap, contradiction (not for witch-bug or vocabulary-gap)
    if (cls === "ambiguity" || cls === "gap" || cls === "contradiction") {
      if (!v.readings || v.readings.length < 2) {
        ctx.addIssue({ code: "custom", message: `class "${cls}" requires at least 2 readings` });
      }
      if (v.fix) {
        ctx.addIssue({ code: "custom", message: `class "${cls}" must not include "fix"` });
      }
    }

    // fix required only for witch-bug
    if (cls === "witch-bug") {
      if (!v.fix) {
        ctx.addIssue({ code: "custom", message: 'class "witch-bug" requires a "fix" block' });
      }
      if (v.readings) {
        ctx.addIssue({ code: "custom", message: 'class "witch-bug" must not include "readings"' });
      }
    }

    // vocabulary required only for vocabulary-gap
    if (cls === "vocabulary-gap") {
      if (!v.vocabulary) {
        ctx.addIssue({ code: "custom", message: 'class "vocabulary-gap" requires a "vocabulary" block' });
      }
    }
  });

export type Verdict = z.infer<typeof VerdictSchema>;

export function validateVerdict(raw: unknown): Verdict {
  return VerdictSchema.parse(raw);
}

export function safeValidateVerdict(raw: unknown): z.SafeParseReturnType<unknown, Verdict> {
  return VerdictSchema.safeParse(raw);
}
