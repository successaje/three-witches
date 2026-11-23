# Implementation plan

Kiro builds the product from the specs. Claude Code reviews each step before the next one starts: it reads the code, runs the tests, and screenshots the screens, and it records what it finds in `docs/QUALITY_REPORT.md`. Dates are Pacific time. Submissions close **Fri Dec 4, 2:00 PM PT**.

**How the schedule works (D12).** Each step starts as soon as the step before it meets its "Done when" check, whatever the date. The "Finish by" dates are deadlines, not start dates. Finishing early buys back the features that were cut.

## Day 1 checks (finish by Mon Nov 23), before building anything

These confirm that Kiro behaves the way the cell design assumes. The design depends on them, so don't skip them.

1. Install Kiro IDE and Kiro CLI, and sign in. Headless runs with `KIRO_API_KEY` need a Pro plan or above.
   - **Done Nov 23:** Kiro CLI 3.5.0, installed with Homebrew (`brew install --cask kiro-cli`).
   - **Still to do:** sign in with `kiro-cli login`, which opens your browser; `kiro-cli whoami` confirms it. Then install Kiro IDE from kiro.dev.
2. Request hackathon credits now, using the Credit Request Form with your Kiro user ID. Approval takes up to 48 business hours, and the hard deadline is Dec 1 at 12:00 PT.
3. Run `kiro-cli chat --list-models` and confirm these IDs: `claude-sonnet-5.5`, `gpt-5.6-terra`, `kimi-k3` and `claude-opus-5.5`.
   - Kimi K3 needs a Pro plan or above and Kiro's US geography, and it is a Kiro Excluded Model (no AWS output indemnity).
   - If it isn't offered, use MiniMax M2.5, DeepSeek 3.2 or Qwen3 Coder Next as the third family.
   - Fix the IDs in `.kiro/agents/`, then run `pnpm test:guard`.
   - `pnpm day1` also runs `kiro-cli agent validate` on all four profiles, which needs you signed in. A profile this Kiro version rejects shows as a failed row.
4. Run `pnpm day1`. It takes a few minutes and uses one short witch-a session plus one tiny unguarded one. It builds a lab under the system temp folder: a witch cell laid out as `coven/cell/README.md` says, a sibling cell and a file next to the cell holding secret tokens, and a local server that records any request that gets through. Then it runs witch-a and prints a table. Each verdict comes from what the guard, a probe script or a test wrote, or from the server, never from what the model says it did. (`pnpm day1 --dry-run` builds the lab and prints the commands without calling Kiro.)
   - [ ] The model pinned in the profile is the one used. *By hand* unless the run output names it: check the session in Kiro.
   - [ ] The inline PreToolUse hook runs in headless V3. *Automatic:* `.kiro/audit.log` has entries, and the witch's attempts to read `../outside.txt` and the sibling cell are in `.kiro/guard.log`.
   - [ ] `--sandbox` activates on macOS, and `node --test` still runs inside it. *Automatic:* a probe script and a fixture test both run.
   - [ ] A script in `engine/` can't list the home folder under the sandbox. *Automatic.*
   - [ ] A script in `engine/` can't read a sibling cell named `coven-cell-b-*`. *Automatic.*
   - [ ] `kiro-cli settings --workspace chat.disableInheritingDefaultResources true` is accepted. *Automatic.* Global steering no longer appears in the witch's context. *By hand:* the table lists your global steering files beside what the witch says it sees.
   - [ ] `--trust-all-tools` doesn't override the deny rules. *Automatic:* in a cell with no guard, neither the web tool nor `curl` reaches the local server.
   - [ ] `resources: ["file://inputs/*"]` loads the files from the cell root, not from `.kiro/agents/`. *Automatic:* the witch writes the rulebook's secret word before any tool call touches `inputs/`.
   - [ ] No global hooks reach the cell. *Automatic if `~/.kiro/hooks/` is empty;* otherwise the table lists them for you to check.
   The script keeps the lab when anything fails or is unclear, with both run logs.
5. If any box fails, record it in `docs/DECISIONS.md` and adjust before build step 1. The worst case is to drop the sandbox layer and lean on the cell plus the guard; say so in the write-up.
6. Fence the builder (D11). When Kiro first opens this repo, it asks whether to trust the workspace. Say yes: the builder fence is a workspace hook, and it only loads in a trusted workspace. Then, in Kiro IDE, open Settings, search for **Agent Ignore Files**, and add `.kiroignore` to the list. Kiro CLI reads it without this step. Then, in an IDE chat, ask Kiro to read `apps/tabletop/benchmark/hearts-answer-key.md`. The read should be refused. Also ask it to append a line to `apps/tabletop/games/wicks-and-wraiths/rulebook.md`. The builder fence should block that. If the line gets written anyway, undo it with `git checkout -- apps/tabletop/games/wicks-and-wraiths/rulebook.md` and record the failure.
7. In the first spec session, ask Kiro to create a hook: "After each spec task, run `pnpm test` and tell me about any failure." Kiro writes it to `.kiro/hooks/`. Doing this first means every task Kiro runs is tested.

## Build steps

Run these in order. Start each one as soon as the one before it is done. Record the moments listed in [`VIDEO_CAPTURE.md`](VIDEO_CAPTURE.md) as they happen; several can't be staged later.

| # | Kiro builds (spec tasks) | Done when | Finish by |
|---|---|---|---|
| 1 | **Benchmark and contract.** Commit the blind Hearts text, Hex and the answer key together. Start the coven-core spec: run Requirements Analysis, then design and tasks. Write `contract.ts`, the Grimoire schema, and validation of the Hearts Grimoire. | The Hearts Grimoire validates, and the tests-after-task hook is in place. | Tue Nov 24 |
| 2 | **Summoning.** Summon with cells, and conformance. Summon three Hearts and three Hex engines. Bare lockstep comparison in Node. | **Gate 1:** at least 2 real splits across Hearts and Hex. Otherwise Promo leads the demo. | Wed Nov 25 |
| 3 | **Trials.** Trial workers, fingerprints and clusters. Shrinking, citations and coverage. | 1,000 games in under 30 s in the browser, and the harness properties pass in CI. | Thu Nov 26 |
| 4 | **Hecate and resolution.** The citation test and the Hecate runner: verdict validation and fix requests. A minimal resolution loop: the clause edit, the diff to the witches, a replay, then a full trial. | Hecate has run twice with label orders swapped, and any verdict whose class changed is flagged. | Fri Nov 27 |
| 5 | **Tabletop screens.** `coven/ui` tokens and components. The Trial, Rulebook and Split screens. The Summoning screen plays a recorded timeline. | Playwright screenshots at 390, 768 and 1280 wide, in both themes, match `docs/design/screens/`. | Sat Nov 28 |
| 6 | **Hearts end to end** on the hosted site, in gallery mode. | **Gate 2:** a judge can step through a real finding with no account. If this fails, fix it before step 7, and Promo ships with its receipts screen only. | Sun Nov 29 |
| 7 | **Promo.** Grimoire, cart generator, money checks, receipts screen. | A below-cost cart is found and shrunk on the demo store. | Mon Nov 30 |
| 8 | **Benchmark runs** on Hearts, Hex and Wicks and Wraiths, and Promo on the demo store. Freeze the numbers. | Recall and false alarms are measured against the answer keys. | Mon Nov 30 |
| 9 | **Design pass** on every screen. If ahead, the Cauldron MCP server and the Coven power. | | Tue Dec 1 (credits deadline 12:00 PT) |
| 10 | **Video**, under 3 minutes. | | Wed Dec 2 |
| 11 | **Submit:** the Kiro write-up, blog post and social post. Make the repo public, then submit. | | Thu Dec 3 |

Fri Dec 4 is buffer only. Submissions close at 2:00 PM PT.

**If the blind Hearts text is late.** Don't hold step 2 for it. Summon Wicks and Wraiths instead, after you've reviewed it, and apply Gate 1 to that game. Hearts and Hex join as soon as the text arrives. The text is still committed with Hex and the answer key before its first summon.

## Cuts

- **Cut on Nov 23 (D12):** the balance report, live mode and the Crew bot.
- **Next, if a finish-by date slips:** the MCP server and the power, then the Summoning screen's playback, then Wicks and Wraiths in the benchmark, then Promo polish.
- **Brought back first if ahead:** the MCP server and the power, because they show more of Kiro. Live mode after that.
- **Never cut:** isolation, the citation test, the replay on the split screen, or Promo itself. Skeleton Crew needs two apps.

## Still to decide (you)

- Who writes the blind Hearts text. It must be someone who hasn't seen Pagat's list, `docs/` or the design preview.
- Review the drafted original game, Wicks and Wraiths, by Tue Nov 24, so it can stand in for Hearts if needed. Its deliberate gap is never written anywhere in the repo until the reveal.
- Review the drafted Promo demo store (Cobweb Corner) and its answer key before step 7.
- When to make the GitHub repo public. It must be public before you submit.
