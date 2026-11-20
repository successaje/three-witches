---
inclusion: always
---

# Product: Three Witches

Three Witches finds the sentences in a set of rules that can be read more than one way, before real people trip over them.

You give it a rulebook in plain language. Three AI agents from different model families, the witches, each turn it into code on their own. A harness plays thousands of games through all three engines in lockstep. Wherever they disagree, a judge agent, Hecate, traces the split back to the sentence that allowed it. The designer then sees the question in plain words, each reading with a rewrite that would settle it, and the shortest replay that triggers it.

## Who it's for

- **Tabletop:** indie card and board game designers checking a rulebook before blind playtests or a crowdfunding campaign. It is "wave zero" before human playtesters, not a replacement for them.
- **Promo:** teams that write store promotion rules ("buy 2, get the cheapest free; can't combine with other offers"). Here the same method also finds exploits, and findings are ranked by the money at stake.

## Positioning

- Kiro's own Requirements Analysis samples logical formalizations of a spec and flags where they diverge. Three Witches does the same at the level of running code: it samples implementations across model families, executes them, and returns a replay. Present it as that complement, and reuse the same two-option question pattern designers already know.
- Say "finds ambiguities". Never say it "certifies" or "proves" a rulebook clear. Implementations that share a misreading stay silent. The defences are different model families, `choice` confessions, and the Hex reskin control, and the UI should show all three.

## Non-negotiables

These protect the one claim the product makes. Breaking any of them makes the findings worthless.

1. A witch sees only its cell: the rulebook, the Grimoire and the contract. It never sees another witch's code, other games, reports, docs or the benchmark answer key. See `coven/cell/README.md`.
2. Hecate never sees witch code, and sees witches only under shuffled labels.
3. The Grimoire holds nouns only. It has no field where a rule could be written.
4. Engines are untrusted generated code. They run only in Web Workers (browser) or worker threads (Node), and never on a server.
5. Every number shown to a user is measured. No placeholder or invented figures in the UI, README, video or write-up.
6. Nobody edits `witches/` by hand. Engines change only through the witches.
7. `apps/*/benchmark/` is for humans. No agent reads it, and no code imports it. `.kiroignore` and the builder fence (`.kiro/hooks/builder-fence.json`) enforce this. The fence also stops agents from editing the benchmark texts, `witches/`, `reports/guard/` and the isolation setup. If it blocks you, don't work around it: say in chat what you wanted to change and why.

## Success bar for the hackathon

- On a casual Hearts write-up, the benchmark finds at least half of the open questions the answer key lists, with at most one false alarm.
- The same run on Hex, the reskinned copy with no Hearts words, finds at least as many.
- A judge can open the hosted site and step through a real finding with no account and no cost.

## Not in scope

User accounts, payments, real-time multiplayer, an editor for writing whole rulebooks, and any AI that "fixes" the rulebook without the designer choosing.
