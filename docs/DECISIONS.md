# Decisions

Newest first. Each entry says what was decided, why, and what would change it.

## D15. Trials compare behaviour, not bookkeeping (Dec 3)

The first three Wicks and Wraiths engines couldn't be compared as built:
- Each laid out its observation differently: A lists hands as arrays, C keys them by seat, and B adds `phase` and `currentPlayer`.
- C wrote "light" moves without the Grimoire's `card` field name, although it used that name for "feed".

Neither is a reading of the rules, but compared literally, every game split at the first step.

**Decision:** trials run in `behaviour` mode by default (`--compare full` keeps the old behaviour).
- At every step they compare the player to act and the exact set of legal actions. They compare scores once the game is over.
- Each engine's actions are read in the Grimoire's spelling. The only rewrite allowed: when an action type has exactly one field and the engine passed that field's value directly, the value is put under the field name. The adapter also converts back to the engine's own spelling when applying a move. The report counts every rewrite (`actionRewrites`).
- An observation that uses names outside the Grimoire is a warning, not an exclusion. Other conformance failures still exclude an engine.
- With two passing engines, the trial runs anyway, and every split reads "A vs C".

**Also fixed:** the schema now accepts `{ "oneOf": "seat" }`, which the input generator already produced. Split patterns now count legal actions; before, every legal-action split read "A-B-C".

**Result (Dec 3):**
- B (GLM-5) was excluded: at step 42 it names a player to act and offers no legal moves. It was also cut off mid-fix when the Kiro account hit its usage limit.
- Over 1,000 games, A and C agree in 60.7%. Every split is over whose turn it is after a same-colour lantern earns c16's extra lantern.
- Report: `reports/trials/wicks-and-wraiths-2026-12-03T16-22-44-267Z.json`.

**Would change if:** the Grimoire grows a way to fix observation layout and action spelling. Then conformance should check them, and full mode becomes the default.

## D14. Witch code runs under Node's permission model (Nov 23)

The second `pnpm day1` run passed almost every check, but it found a real hole. Kiro's sandbox blocked the network for commands. It didn't stop a script in `engine/` from reading files outside the cell: the probe listed the home folder and read a sibling cell. The profile's `fs_read` deny rules don't reach sandboxed commands. Since this repo, its answer keys and the `witches/` folder live under the home folder, a witch's script could have read them, or another witch's engine.

**Decision:** witch code runs only through the cell's npm scripts, which start node with `--permission --allow-fs-read=. --allow-fs-write=./engine`. The guard enforces it:
- it blocks plain `node`;
- it blocks `NODE_*` and `npm_*` environment variables;
- it blocks any npm options that could widen the permissions;
- it drops `sed`, `rg` and `jq`, whose own scripts can read or write files the guard can't see.

Verified locally: through the npm script, the probe gets `ERR_ACCESS_DENIED` for the home folder, a sibling cell and a file next to the cell, and the fixture test still passes. Tests run with `--test-isolation=none`, because the permission model forbids the child processes the test runner otherwise starts.

Node calls its permission model a "seat belt", not a security boundary against malicious code. That fits this threat: a model's code wandering, not an attacker. The other layers still hold: the guard, the Kiro sandbox's network block, and a cell that holds nothing else.

**Would change if:** Kiro's sandbox gains file-read rules. Then add them as well. Keep the permission model either way.

## D13. Witches use the models this Kiro account offers (Nov 23)

The first `pnpm day1` run showed that the owner's Kiro account offers none of the planned models (Claude Sonnet 5.5, GPT-5.6 Terra, Kimi K3, Claude Opus 5.5). It offers these:

| Model | Family | Cost per request |
|---|---|---|
| `auto` | Kiro picks the model | 1.00x |
| `claude-sonnet-4.5` | Anthropic | 1.30x |
| `claude-haiku-4.5` | Anthropic | 0.40x |
| `glm-5` | Zhipu | 0.50x |
| `minimax-m2.5` | MiniMax | 0.25x |
| `deepseek-3.2` | DeepSeek | 0.25x, experimental preview |
| `minimax-m2.1` | MiniMax | 0.15x, experimental preview |
| `qwen3-coder-next` | Alibaba | 0.05x, experimental preview |

Kiro refused to start a witch whose pinned model wasn't offered (`AgentModelPinUnservableError`); it didn't quietly substitute another model. That's the behaviour the product needs.

The profiles now pin three families that are offered, none of them a preview:

| Agent | Model | Family |
|---|---|---|
| Witch A | `claude-sonnet-4.5` | Anthropic |
| Witch B | `glm-5` | Zhipu |
| Witch C | `minimax-m2.5` | MiniMax |
| Hecate | `claude-sonnet-4.5` | Anthropic |

The claim the product rests on, three independent model families, still holds. Hecate shares a family with Witch A, as it did in the original plan (Opus with Sonnet). Its labels are shuffled, and it never sees witch code.

**Settled (Nov 23):** the owner chose to keep these models rather than upgrade the Kiro plan. They stay fixed from the first benchmark summon to the last, so the numbers can be compared. Change them only if a pinned model is withdrawn, and then re-run every benchmark summon.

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

To test the deny rules alone, the script runs one short session in a cell with no guard and no sandbox settings. The cell is in the temp folder. Its only hook is a recorder that logs each call and allows it, and the session is told to run one harmless command the profile denies, `git --version`. If the recorder shows the attempt and no output file appears, the deny rule held. (An earlier version asked for two network requests. The model declined both itself, so that check could pass without testing anything.) This is the only time an agent runs without the guard.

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
