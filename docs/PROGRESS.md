# Progress

Updated Fri Nov 20, 2026.

## Where things stand

The configuration, the guardrails and the plans are in place. No product code exists yet, by design: Kiro writes it (D2).

**Done (Claude Code):**
- **Kiro setup:** four agent profiles and their prompts, and five steering files. The isolation guard now keeps an audit log of every tool call. 30 tests pass.
- **Builder fence (D11):** `.kiroignore` and a PreToolUse hook keep Kiro's own build sessions away from the answer keys. They also stop it editing the frozen benchmark, the witches' engines or the isolation setup.
- **Day 1 checks scripted (D10):** `pnpm day1` builds a test cell, runs witch-a in it, and prints a pass/fail table for the boxes in the plan. Only two of them still need a look by hand.
- **Cells:** the cell template and its contract.
- **Design and plans:** the design system with checked contrast; the Kiro spec seeds; vision, architecture, decisions, plan and compliance docs.
- **Benchmark tooling:** the Hex reskin script and the draft Hearts Grimoire.
- **Benchmark drafts, for your review:**
  - The original game, Wicks and Wraiths: rulebook and Grimoire.
  - The Promo demo store, Cobweb Corner: catalog, six offers, Grimoire and answer key.
  - Shared modelling conventions for the witches (D7).
- **Design approved (D9):** an interactive preview of all six screens, reviewed by you. Its screenshots and per-screen behaviour notes are in `docs/design/` for Kiro to build to.
- **Hex suit icons:** Moons, Bones, Candles and Hexes at 16, 20 and 24px in `coven/ui/icons/`.
- **Research:** competitors and design references, summarised in the vision and design docs.

**Waiting on you:**

| Item | Why it blocks | Needed by |
|---|---|---|
| Install Kiro IDE and CLI, and sign in | Every build step and every summon runs in Kiro | Fri Nov 20 |
| Request hackathon credits | Credits fund the summons; approval takes up to 48 business hours | Fri Nov 20 (hard deadline Dec 1, 12:00 PT) |
| The blind Hearts text, from someone who hasn't seen the list | It's the benchmark; it gets committed with Hex and the answer key before any trial | Fri Nov 20 |
| Confirm the model IDs and Kimi K3 access | The witch profiles pin them | Fri Nov 20 |
| Make the GitHub repo public | A rules requirement; it's private for now | Before you submit |

## Next action

Install Kiro CLI, sign in, and run `pnpm day1`. Record anything that fails in `docs/DECISIONS.md`. In Kiro IDE, add `.kiroignore` to the Agent Ignore Files setting and try the two fence checks in step 6 of the plan. Then create the coven-core spec in Kiro from `docs/PRODUCT_REQUIREMENTS.md` and run Requirements Analysis on it.

## When the blind Hearts text arrives

1. Add clause IDs (`{#c1}` …) at the end of each clause without changing any words, and save it as `apps/tabletop/games/hearts/rulebook.md`.
2. Run `pnpm reskin:hex`. If the text uses "Hearts" as the game's name mid-sentence, add a reskin rule so it becomes "Hex", not "Hexes".
3. Redo `apps/tabletop/benchmark/hearts-answer-key.md` for the new text.
4. Remove the three draft paths from `.git/info/exclude`. Commit the rulebook, `games/hex/` and the answer key together, and note the commit hash for the video.
