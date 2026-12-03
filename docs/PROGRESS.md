# Progress

Updated Thu Dec 3, 2026.

## Where things stand

**Submission due Fri Dec 4, 2:00 PM PT.** The product runs end to end on Wicks and Wraiths, and the gallery is ready to deploy.

- **Built by Kiro:** coven-core (IDE, Nov 24–25), the summon and trial commands, and the Promo trial (CLI, Dec 3, with specs in `.kiro/specs/`).
- **First real summon (Dec 3):** three engines, one per model family. Witch B was excluded by conformance; its witch was cut off when the Kiro account reached its monthly usage limit.
- **First real trial:** 1,000 games. A and C agree in 60.7%; every split is over c16 and c19, the extra lantern. Report in `reports/trials/`.
- **After the usage limit,** Claude Code wrote the behaviour comparison (D15) and the gallery site (`site/`).
- **Not done:** Promo's witches haven't been summoned, and Hecate hasn't run on the clusters. Both need Kiro credits.

**Waiting on you, in order:**
1. Make the GitHub repo public. The rules require it, and Pages needs it.
2. Turn on GitHub Pages with "GitHub Actions" as the source, then check the gallery loads.
3. Record the video from `docs/SUBMISSION.md` (under 3 minutes).
4. Write "What we learned" and your social post in your own words.
5. Submit on Devpost before Fri Dec 4, 2:00 PM PT.

**Done (Claude Code):**
- **Kiro CLI 3.5.0 installed and signed in. Day 1 checks pass** (fourth run, report in `reports/day1/`). The runs found two real problems, now fixed: the planned models aren't on your account (D13), and Kiro's sandbox didn't stop witch scripts reading your home folder (D14).
- **Kiro setup:** four agent profiles and their prompts, and five steering files. The isolation guard keeps an audit log of every tool call. 36 tests pass.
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
- **Video capture list:** `docs/VIDEO_CAPTURE.md` lists the 13 build moments to record as they happen, with privacy and trademark checks and a clip log.

## When the blind Hearts text arrives

1. Add clause IDs (`{#c1}` …) at the end of each clause without changing any words, and save it as `apps/tabletop/games/hearts/rulebook.md`.
2. Run `pnpm reskin:hex`. If the text uses "Hearts" as the game's name mid-sentence, add a reskin rule so it becomes "Hex", not "Hexes".
3. Redo `apps/tabletop/benchmark/hearts-answer-key.md` for the new text.
4. Remove the three draft paths from `.git/info/exclude`. Commit the rulebook, `games/hex/` and the answer key together, and note the commit hash for the video.
