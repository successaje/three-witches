# Decisions

Newest first. Each entry says what was decided, why, and what would change it.

## D12. A step-by-step schedule, and three cuts (Nov 23)

Kiro wasn't installed by Fri Nov 20, so no building happened over the weekend. That cost three of the planned build days. Two changes follow, both agreed with the owner:

- **Steps, not days.** The plan is now a sequence of steps. Each step has a "Done when" check, and starts as soon as the one before it passes, whatever the date. The dates are deadlines.
- **Cuts**, taken from the existing cut order:
  - the balance report;
  - live mode, which also settles the open question of paying for model calls;
  - the Crew bot.

  The Cauldron MCP server and the Coven power move to "if ahead". Promo is never cut, because Skeleton Crew needs two apps.
- **If the blind Hearts text is late,** the first summon uses Wicks and Wraiths instead of waiting.

**Would change if:** the build finishes steps early. Then the MCP server and the power come back first, because they show more of Kiro. Live mode comes after them.

## D11. The builder is fenced from the benchmark (Nov 20)

Cells keep the witches away from the answer keys, but the builder could still read them. The builder is Kiro, building the product in this repo. If it read the keys, it could tune the harness, the input generators or the clustering to the questions it knows are there. The benchmark would then measure that tuning, not the product.

Two layers now stop this:
- `.kiroignore` hides `apps/*/benchmark/` from Kiro's reads and searches. Kiro CLI V3 reads it automatically. In the IDE, `.kiroignore` must be added to the Agent Ignore Files setting.
- A workspace PreToolUse hook, `.kiro/hooks/builder-fence.json`, runs `coven/scripts/builder-fence.mjs`. It blocks any tool call or shell command that names an answer key. It also blocks agent writes to:
  - the benchmark texts and the generated Hex copy;
  - `witches/` (rule 6: engines change only through the witches);
  - `reports/guard/`;
  - the isolation guard, the agent profiles and prompts;
  - the fence itself.

The fence guards against mistakes, not against a determined adversary. A recursive `grep` from a parent folder, for example, gets past it. So, unlike the cell guard, it fails open on an unreadable event: blocking every tool in the IDE would stall the build. The fence only applies to agents. The owner can still edit anything by hand, for instance after reviewing Wicks and Wraiths. To let an agent make such an edit before the freeze, set `"enabled": false` in the hook file and turn it back on afterwards.

**Would change if:** Kiro adds read and write permission rules for workspace sessions, like the ones custom agents have. Then express the fence as rules.

## D10. The Day 1 checks are a script, judged only on evidence (Nov 19)

`pnpm day1` (`coven/scripts/day1.mjs`) replaces building a test cell by hand. A model's account of what it did is the weakest evidence there is, so no verdict rests on it. Each one comes from something the model can't write:
- the guard's logs;
- a probe script that records whether each read or request worked, never what it read;
- a fixture test;
- a local server that counts the requests that got through;
- secret tokens that must not turn up anywhere.

To support this, the guard now writes `.kiro/audit.log`: one line per tool call, with the decision and the command or paths, never file contents. The same log is evidence for the write-up, because it shows every call each witch made.

Two checks stay manual: which model actually ran, and whether global steering reached the witch. The script prints what it can for both.

To test the deny rules alone, the script runs one short session in a cell whose profile has no guard. The cell is in the temp folder, and the session is told to make two requests that should both be refused. This is the only time an agent runs without the guard.

**Would change if:** Kiro exposes a session log with the model and the tool calls. Then read that instead.

## D9. The design direction is approved; screenshots are the target (Nov 19)

The owner reviewed an interactive preview of all six screens in both themes and approved the look and feel. Claude Code made the preview with sample data. It stays outside the repo, so the app's UI code still comes from Kiro (D2). What enters the repo is the design intent:

- the screenshots in `docs/design/screens/`;
- a description of how each screen behaves, in `docs/design/README.md`;
- the tokens and rules in `docs/DESIGN_SYSTEM.md`.

The design steering loads all three for UI files.

**Would change if:** the first Kiro-built screens show a gap the screenshots don't cover. Then update the design system first, and only then the screen.

## D8. Drafts of the original game and the demo store (Nov 19)

Claude Code drafted both, at the owner's request:

- **Wicks and Wraiths** (`apps/tabletop/games/wicks-and-wraiths/`): a three-player lantern game. It isn't trick-taking, so the benchmark covers more than one kind of card game. Apart from one deliberate gap, its rules close every edge the writer noticed, including the deal order, who starts, ties, the end condition, and when scoring happens. Anything else Three Witches finds is therefore a genuine miss. The deliberate gap is not written down anywhere in this repo.
- **Cobweb Corner** (`apps/promo/stores/demo/`): 22 products and six offers worded the way small shops word them. The open questions and one exploit that every reading agrees on are listed in `apps/promo/benchmark/demo-answer-key.md`.

The owner reviews both before the first trial and can change anything. Changes are free until that first trial; after it, the texts are frozen.

## D7. Shared modelling conventions for witches (Nov 19)

Three engines can follow the same rules and still differ in bookkeeping:
- whether a forced move is a decision or happens automatically;
- whether a score updates as play goes on or only when the rules award it;
- which end of a deck order is the top;
- which seat is on a player's "left".

Those splits look like findings but aren't. So the witch prompt now fixes these conventions for all three witches equally. They describe the table and the interface, never a reading of a rule. Where a convention seems to clash with a rulebook, the rulebook wins and the witch logs a `choice`.

## D6. The blind Hearts text replaces the drafted one (Nov 19)

The first casual Hearts text was drafted by someone who had already seen Pagat's list of open questions, so it wasn't blind. It also settled 7 of the 9 open questions. A person who hasn't seen the list will write the benchmark text instead. The draft, the Hex output made from it, and its answer key stay out of git history. That way the committed history shows only the blind text, committed before any trial.

## D5. Witch engines are dependency-free erasable TypeScript (Nov 19)

Cells have no `node_modules`. A symlinked `node_modules` would point outside the cell, and installing packages needs network access. Node 24 runs erasable TypeScript directly, and `node:test` covers the witches' self-play tests. The harness runs the fast-check conformance properties in the repo, not in the cell.

## D4. The isolation guard fails closed (Nov 19)

Kiro lets a tool call through when a PreToolUse hook exits with any code other than 2. So every error path in `coven/scripts/isolation.mjs` exits 2, including malformed input, a missing cell marker and unknown tools. The guard allows a fixed list of shell programs rather than blocking a list of dangerous ones.

## D3. Every agent session runs in a sealed cell (Nov 19)

**Decision:** witches and Hecate run in fresh temporary Kiro workspaces outside the repo (see `coven/cell/README.md`), not in the repo with deny rules.

**Why:**
- Custom agents inherit every workspace steering file by default, so product context would reach the witches. Under the old plan that included the fact that Hex is a reskinned Hearts.
- Workspace hooks also run in the builder's own sessions.
- Permission rules can't be scoped to one game per run.
- A cell removes the material instead of filtering requests for it.

**Cost:** summoning is a script around `kiro-cli` rather than a Kiro workflow with parallel steps. A workflow can still chain the benchmark run.

**Would change if:** Kiro adds per-session workspace scoping for custom agents.

## D2. Kiro writes the product code; Claude Code supports (Nov 19)

**Decision:** Kiro builds coven-core and both apps from specs. Claude Code (Anthropic) handles research, the design system, steering, agent and hook configuration, the isolation guard and the benchmark tooling, and reviews and tests what Kiro builds.

**Why:**
- The official rules require a project "built using Kiro" and allow disqualification for "insufficient use of Kiro".
- Kiro usage is also a fifth of the score.

What Claude Code wrote is listed in `docs/HACKATHON_COMPLIANCE.md`, so the write-up can disclose it.

## D1. Three Witches, entered in Skeleton Crew (Nov 19)

Chosen from a scan of the hackathon's criteria and of what Kiro's team values (its formal-methods and property-testing work). Coven is the skeleton. Tabletop and Promo are the two apps, which is what the category requires.
