// Tests for Hecate verdict validation and utilities.

import { describe, it, expect } from "vitest";
import { validateVerdict, safeValidateVerdict } from "./verdict-schema.ts";
import { processVerdictJson, shuffleWitchLabels, citationTestMessage, fixRequestMessage } from "./index.ts";

const BASE_AMBIGUITY = {
  cluster: "c1-abc",
  class: "ambiguity" as const,
  clauses: ["c7"],
  question: "Can a player lead a heart on the first trick?",
  readings: [
    {
      witches: ["A"] as const,
      summary: "Hearts may be led if the player holds only hearts.",
      support: "c7: you're not allowed to lead hearts until hearts are broken",
      rewrite: "You may not lead a heart until one has been discarded, unless you hold only hearts.",
    },
    {
      witches: ["B", "C"] as const,
      summary: "Hearts may never be led until broken.",
      support: "c7: you're not allowed to lead hearts until hearts are broken",
      rewrite: "You may not lead a heart until one has been discarded, with no exception.",
    },
  ],
  confidence: "high" as const,
  reasoning: "Clause c7 is silent on the edge case.",
};

const BASE_WITCH_BUG = {
  cluster: "c2-def",
  class: "witch-bug" as const,
  clauses: ["c4"],
  fix: {
    witch: "B" as const,
    clause: "c4",
    sentence: "You have to follow suit if you can.",
    request: "Enforce that a player who holds a card of the led suit must play it.",
  },
  confidence: "high" as const,
  reasoning: "Witch B allowed discarding when the hand contains the led suit.",
};

describe("validateVerdict — ambiguity", () => {
  it("accepts a valid ambiguity verdict", () => {
    expect(() => validateVerdict(BASE_AMBIGUITY)).not.toThrow();
  });

  it("rejects ambiguity with fewer than 2 readings", () => {
    const bad = { ...BASE_AMBIGUITY, readings: [BASE_AMBIGUITY.readings[0]] };
    expect(() => validateVerdict(bad)).toThrow(/at least 2 readings/);
  });

  it("rejects ambiguity with a fix block", () => {
    const bad = { ...BASE_AMBIGUITY, fix: { witch: "A", clause: "c1", sentence: "x", request: "y" } };
    expect(() => validateVerdict(bad)).toThrow();
  });

  it("requires at least one clause ID", () => {
    const bad = { ...BASE_AMBIGUITY, clauses: [] };
    expect(() => validateVerdict(bad)).toThrow();
  });
});

describe("validateVerdict — witch-bug", () => {
  it("accepts a valid witch-bug verdict", () => {
    expect(() => validateVerdict(BASE_WITCH_BUG)).not.toThrow();
  });

  it("rejects witch-bug with no fix block", () => {
    const { fix: _, ...bad } = BASE_WITCH_BUG;
    expect(() => validateVerdict(bad)).toThrow(/fix/);
  });

  it("rejects witch-bug with readings", () => {
    const bad = { ...BASE_WITCH_BUG, readings: BASE_AMBIGUITY.readings };
    expect(() => validateVerdict(bad)).toThrow();
  });

  it("rejects unknown extra top-level fields", () => {
    const bad = { ...BASE_WITCH_BUG, extraField: "oops" };
    expect(() => validateVerdict(bad)).toThrow();
  });
});

describe("validateVerdict — vocabulary-gap", () => {
  it("accepts a valid vocabulary-gap verdict", () => {
    const v = {
      cluster: "c3",
      class: "vocabulary-gap" as const,
      clauses: ["c5"],
      vocabulary: { missing: "The concept of 'void'", suggestion: "Add a 'void' counter per suit per seat." },
      confidence: "medium" as const,
      reasoning: "The rule references a card type the Grimoire doesn't name.",
    };
    expect(() => validateVerdict(v)).not.toThrow();
  });

  it("rejects vocabulary-gap without a vocabulary block", () => {
    const v = {
      cluster: "c3",
      class: "vocabulary-gap" as const,
      clauses: ["c5"],
      confidence: "medium" as const,
      reasoning: "x",
    };
    expect(() => validateVerdict(v)).toThrow(/vocabulary/);
  });
});

describe("processVerdictJson", () => {
  it("returns valid on a good verdict", () => {
    const r = processVerdictJson(BASE_AMBIGUITY, "c1-abc");
    expect(r.kind).toBe("valid");
  });

  it("returns retry on first failure", () => {
    const r = processVerdictJson({ class: "ambiguity" }, "c1-abc", false);
    expect(r.kind).toBe("retry");
  });

  it("returns unclassified on second failure", () => {
    const r = processVerdictJson({ class: "ambiguity" }, "c1-abc", true);
    expect(r.kind).toBe("unclassified");
  });
});

describe("shuffleWitchLabels", () => {
  it("returns a permutation of A, B, C", () => {
    const { a, b, c } = shuffleWitchLabels("some-cluster-id");
    const labels = new Set([a, b, c]);
    expect(labels).toEqual(new Set(["A", "B", "C"]));
  });

  it("is deterministic for the same cluster ID", () => {
    const r1 = shuffleWitchLabels("cluster-42");
    const r2 = shuffleWitchLabels("cluster-42");
    expect(r1).toEqual(r2);
  });

  it("produces different permutations for different cluster IDs", () => {
    // Over a range of cluster IDs, we should see more than one permutation
    const perms = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const { a, b, c } = shuffleWitchLabels(`cluster-${i}`);
      perms.add(`${a}${b}${c}`);
    }
    expect(perms.size).toBeGreaterThan(1);
  });
});

describe("message builders", () => {
  it("citationTestMessage includes player, verb and observation", () => {
    const msg = citationTestMessage({ player: 2, allowed: true, action: { play: { suit: "hearts", rank: "A" } }, observation: { trick: [] } });
    expect(msg).toContain("2's turn");
    expect(msg).toMatch(/allowed/);
    expect(msg).toContain('"trick"');
  });

  it("fixRequestMessage includes sentence, clause and request", () => {
    const msg = fixRequestMessage({ sentence: "You must follow suit.", clause: "c4", request: "Enforce follow-suit." });
    expect(msg).toContain("You must follow suit.");
    expect(msg).toContain("{#c4}");
    expect(msg).toContain("Enforce follow-suit.");
  });
});
