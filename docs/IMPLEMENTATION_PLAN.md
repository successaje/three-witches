# Implementation plan

Kiro builds the product from the specs. Claude Code reviews each milestone before the next one starts: it reads the code, runs the tests, and screenshots the screens, and it records what it finds in `docs/QUALITY_REPORT.md`. Dates are Pacific time. Submissions close **Fri Dec 4, 2:00 PM PT**.

## Day 1 checks (Fri Nov 20), before building anything

These confirm that Kiro behaves the way the cell design assumes. The design depends on them, so don't skip them.

1. Install Kiro IDE and Kiro CLI, and sign in. Headless runs with `KIRO_API_KEY` need a Pro plan or above.
2. Request hackathon credits now, using the Credit Request Form with your Kiro user ID. Approval takes up to 48 business hours, and the hard deadline is Dec 1 at 12:00 PT.
3. Run `kiro-cli chat --list-models` and confirm these IDs: `claude-sonnet-5.5`, `gpt-5.6-terra`, `kimi-k3` and `claude-opus-5.5`.
   - Kimi K3 needs a Pro plan or above and Kiro's US geography, and it is a Kiro Excluded Model (no AWS output indemnity).
   - If it isn't offered, use MiniMax M2.5, DeepSeek 3.2 or Qwen3 Coder Next as the third family.
   - Fix the IDs in `.kiro/agents/`, then run `pnpm test:guard`.
4. Build one cell by hand, following `coven/cell/README.md`: a tiny rulebook in `inputs/`, a `coven-cell.json` with role `witch`, and the guard and sandbox files. Run witch-a in it with `--sandbox` and confirm each of the following:
   - [ ] The model pinned in the profile is the one used. The session log shows it.
   - [ ] The inline PreToolUse hook runs in headless V3. Ask the witch to read `../anything`; the call is blocked and `.kiro/guard.log` has an entry.
   - [ ] `--sandbox` activates on macOS, and `node --test` still runs inside it.
   - [ ] A script in `engine/` that reads `~/.ssh/config` fails under the sandbox.
   - [ ] A script in `engine/` can't read a sibling cell named `coven-cell-b-*`.
   - [ ] `kiro-cli settings --workspace chat.disableInheritingDefaultResources true` is accepted, and global steering no longer appears in the witch's context.
   - [ ] `--trust-all-tools` doesn't override the deny rules.
   - [ ] `resources: ["file://inputs/*"]` loads the files from the cell root, not from `.kiro/agents/`. The witch can quote the rulebook before reading any file.
5. If any box fails, record it in `docs/DECISIONS.md` and adjust before Day 2. The worst case is to drop the sandbox layer and lean on the cell plus the guard; say so in the write-up.

## Build days

| Day | Kiro builds (spec tasks) | Gate or check |
|---|---|---|
| Fri Nov 20 | Commit the blind Hearts text, Hex and the answer key together. Start the coven-core spec: run Requirements Analysis, then design and tasks. Write `contract.ts`, the Grimoire schema, and validation of the Hearts Grimoire. | Day 1 checks pass. |
| Sat Nov 21 | Summon with cells, and conformance. Summon three Hearts and three Hex engines. Bare lockstep comparison in Node. | **Gate 1:** at least 2 real splits across Hearts and Hex. Otherwise Promo leads the demo. |
| Sun Nov 22 | Trial workers, fingerprints and clusters. | 1,000 games in under 30 s in the browser. |
| Mon Nov 23 | Shrinking, citations and coverage, policies and scenarios. | Harness properties pass in CI. |
| Tue Nov 24 | The citation test and the Hecate runner: verdict validation, fix requests. | Run Hecate twice with label orders swapped; flag any verdict whose class changes. |
| Wed Nov 25 | Resolution loop: the clause edit, the diff to the witches, replay then full trial. Agreement history. Hooks: coven-core tests after each spec task; queue the diff when an agent edits `rulebook.md`. | |
| Thu Nov 26 | `coven/ui` tokens and components; Tabletop screens: Summoning, Trial, Rulebook, The split. | Playwright screenshots at 390, 768 and 1280, both themes. |
| Fri Nov 27 | Hearts end to end on the hosted site in gallery mode. | **Gate 2:** if this fails, cut live mode and the balance report now. |
| Sat Nov 28 | Promo: Grimoire, cart generator, money checks, receipts screen. | |
| Sun Nov 29 | Benchmark runs on Hearts, Hex and the original game. Freeze the numbers. Run Promo on the demo store. | Recall against the answer key, and false alarms. |
| Mon Nov 30 | Coven power and Cauldron MCP server. Live mode, only if gate 2 passed. | |
| Tue Dec 1 | Design pass on every screen. | Credits deadline 12:00 PT. |
| Wed Dec 2 | Record and edit the video (under 3 minutes). | |
| Thu Dec 3 | Kiro write-up, blog post, social post. Submit. | |
| Fri Dec 4 | Buffer only. | Closes 2:00 PM PT. |

## Cut order if behind

Balance report, then live mode, then the Crew bot, then extra benchmark games, then Promo polish. Never cut isolation, the citation test, or the replay on the split screen.

## Still to decide (you)

- Who writes the blind Hearts text. It must be someone who hasn't seen Pagat's list or `docs/`.
- Review the drafted original game, Wicks and Wraiths, before the first trial. Its deliberate gap is never written anywhere in the repo until the reveal.
- Review the drafted Promo demo store (Cobweb Corner) and its answer key before the first Promo trial.
- Live mode: pay for model calls on your AWS account, or ship gallery mode only.
- When to make the GitHub repo public. It must be public before you submit.
