# Progress

Updated Mon Nov 23, 2026.

## Where things stand

The configuration, the guardrails and the plans are in place. No product code exists yet, by design: Kiro writes it (D2). The build is three days behind the original plan. The plan is now a sequence of steps, each starting as soon as the one before it is done, with the balance report, live mode and the Crew bot cut (D12).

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

**Waiting on you:**

| Item | Why it blocks | Needed by |
|---|---|---|
| Install Kiro IDE, trust this workspace, add `.kiroignore` to Agent Ignore Files, and try the two fence checks (plan, Day 1 step 6) | Build step 1 runs in the IDE's spec mode | Today, Mon Nov 23 |
| Request hackathon credits | Credits fund the summons; approval takes up to 48 business hours | Today (hard deadline Dec 1, 12:00 PT) |
| Decide whether to upgrade to Kiro Pro for stronger models | Your account offers Claude Sonnet 4.5, GLM-5 and MiniMax M2.5 (D13). Models can only change before the first benchmark summon | Before build step 2 |
| The blind Hearts text, from someone who hasn't seen the list, `docs/` or the design preview | It's the benchmark; it gets committed with Hex and the answer key before its first summon | Tue Nov 24. If later, Wicks and Wraiths goes first. |
| Review Wicks and Wraiths | It may have to stand in for Hearts in the first summon, and it freezes after its first trial | Tue Nov 24 |
| Review Cobweb Corner and its answer key | It freezes after its first trial | Before build step 7 |
| Make the GitHub repo public | A rules requirement; it's private for now | Thu Dec 3, before you submit |

## Next action

Install Kiro IDE, open this repo, trust the workspace, add `.kiroignore` to the Agent Ignore Files setting, and try the two fence checks in Day 1 step 6 of the plan. Ask Kiro to create the tests-after-task hook (step 7). Then start build step 1 right away: create the coven-core spec in Kiro from `docs/PRODUCT_REQUIREMENTS.md` and run Requirements Analysis on it.

## When the blind Hearts text arrives

1. Add clause IDs (`{#c1}` …) at the end of each clause without changing any words, and save it as `apps/tabletop/games/hearts/rulebook.md`.
2. Run `pnpm reskin:hex`. If the text uses "Hearts" as the game's name mid-sentence, add a reskin rule so it becomes "Hex", not "Hexes".
3. Redo `apps/tabletop/benchmark/hearts-answer-key.md` for the new text.
4. Remove the three draft paths from `.git/info/exclude`. Commit the rulebook, `games/hex/` and the answer key together, and note the commit hash for the video.
