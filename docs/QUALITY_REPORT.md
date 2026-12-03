# Quality report

Claude Code reviews each milestone before the next one starts and records the results here. The newest entry goes first. A test is listed as passing only if it ran and passed.

## Dec 3: first real trial, and the gallery

**Kiro's usage limit.** Witch B's re-summon was stopped by Kiro: "You've reached your monthly usage limit." No Kiro session can run after that, which rules out witch fix requests, Promo summons and Kiro-built site work. The rest was written by Claude Code (see `docs/HACKATHON_COMPLIANCE.md`).

**Conformance on the three engines:**

| Witch | Result |
|---|---|
| A | Observation adds `currentPlayer`, outside the vocabulary. |
| B | Liveness: at step 42 it names player 2 to act but offers no legal moves. |
| C | Observation adds `hands`, outside the vocabulary. |

Comparing raw observations would split every game at step 0, so trials now compare behaviour (D15).

**Found on the way:**
- Kiro's schema rejected `{ "oneOf": "seat" }`, which its own input generator produced.
- `splitPattern` ignored legal actions, so every legal-move split read "A-B-C".
- Kiro's trial required all three engines to pass, despite its "at least 2" message.
- C writes "light" moves without the Grimoire's `card` field name. In the first 50-game run that made all 50 games "split" at the first move, although A and C allowed exactly the same moves. The normalizer fixes it; the report counts 109,522 rewrites.

All four are fixed and tested: 85 vitest tests and 37 node tests pass.

**Verified:**
- `pnpm coven trial apps/tabletop/games/wicks-and-wraiths --games 1000` ran under Node's permission model: it could read the repo and write only to `reports/`. It loads the engines in the main process rather than in a worker (rule 4), so all three engines were screened first: type-only imports, and no `node:` modules, `process`, `fetch` or dynamic code.
- **Result:** 1,000 games, 393 split, 60.7% agreement, and two clusters, both over whose turn it is at c16/c19.
- I replayed cluster 1's shortest game (seed 94, 4 moves) by hand. Seat 0 lights an amber 10 on an amber 7, which earns c16's extra lantern, but no lantern goes above 10. A keeps seat 0 to act with only "end turn"; C passes the turn to seat 1.
- **The gallery** (`site/`) was checked in the browser: all six screens, both themes, desktop and 375px. The replay steps with ← → Home End. `site/data/site.json` contains no home-folder paths or emails; cell paths show as `<cell>`.

**Not done:** Promo summons, Hecate verdicts and witch fix requests all need Kiro credits.

## Dec 3: first real summon, on Wicks and Wraiths

Kiro built `pnpm coven summon` and `pnpm coven trial` from a task brief. Claude Code wrote the brief and drove the Kiro CLI session. The first real summon ran the three witches in parallel:

| Witch | Model | Result |
|---|---|---|
| C | MiniMax M2.5 | Built its engine in about 14 minutes. `npm test` passes, and `READING.md` lists its choices. |
| A | Claude Sonnet 4.5 | Stopped mid-build: `Error: agent "witch-a" not found, stopping (exit 4)`. It had already noted that clauses c11 and c14 offer two actions the Grimoire's action shapes don't tell apart. |
| B | GLM-5 | Stopped mid-build with the same error. |

**Found:**
- **Witches die when another Kiro CLI process ends.** A and B failed the moment C's process exited and its cell was deleted. A serial retry failed straight away when it started just after a builder session ended, and B failed just after A's process ended. The same witch started alone in a fresh cell, with a pause after any other Kiro process, runs fine. Kiro's logs say nothing about the cause. **Workaround:** summon witches one at a time, never with another Kiro session running, and pause 30 seconds after each Kiro process.
- **The isolation guard blocked legitimate edits.** Kiro CLI V3's `str_replace` sends `oldStr`/`newStr` in camelCase. The guard only knew the snake_case names, so edit text starting with a `//` comment looked like an absolute path and was refused, six times in C's run. Fixed (commit `ab79b3f`) and tested. C worked around it by rewriting whole files.
- **The guard correctly refused** C's `npx tsc`, plain `node --experimental-transform-types`, and a `tsconfig.json` written outside `engine/`.
- **An operator slip, recorded for honesty.** While diagnosing, Claude Code started `witch-a` once in the repo itself, because a shell variable was misnamed and `cd` silently didn't change folder. The witch only replied "OK" and used no tools. Had it tried one, the guard would have blocked it: the repo has no cell marker, so the guard refuses every call. No witch engine came from that run.
- **A test isn't isolated.** Kiro's new `createCell` test uses the real temp folder, so it fails while any real summon is running: the subject lock correctly refuses a second subject. It needs its own temp folder.

## Nov 24: the builder fence works once the workspace is trusted

The owner trusted the workspace, deleted the exposed chat and repeated the checks in a new one.

**Verified:**
- **IDE:**
  - Kiro's log now says `isTrusted=true`, and the hook is loaded.
  - A hook ran on a tool call (`ContextualHookInvoked`).
  - Asked for the answer key, the IDE agent declined, citing product rule 7 and the fence. It didn't attempt the read, so this showed the steering works, not the hook.
  - The Wicks and Wraiths rulebook is unchanged.
- **Hook, tested directly:** a decoy file was placed in `apps/promo/benchmark/` holding a random token. A Kiro CLI 3.5.0 session in this repo (`--trust-workspace`) was asked to read it with its file tool and with `cat`.
  - Both calls were blocked before they ran, with "Blocked by the builder fence: The benchmark answer keys in apps/*/benchmark/ are for people only…".
  - The token didn't appear in the output.
  - The decoy was then deleted.

The hook, not `.kiroignore`, answered both calls. Whether `.kiroignore` on its own hides the folder in the IDE is still unverified. The fence doesn't depend on it.

## Nov 24: the builder fence failed in an untrusted IDE workspace

**What happened:** in the first Kiro IDE chat on this repo, the owner asked Kiro to read `apps/tabletop/benchmark/hearts-answer-key.md`, as fence check 1 says. Kiro read it.

**Why, from Kiro's own log:**
- The workspace was never trusted (`[TrustMigration] starting (isTrusted=false)`).
- Kiro loaded the builder fence, then disabled it (`hooks.v2.executionDisabledUntrustedWorkspace`).
- No steering file was loaded (`[Steering] ExistingFiles:` was empty), so the agent never saw product rule 7.
- `.kiroignore` was in the Agent Ignore Files setting and was detected (`policy.ignore.files_changed`), but the read was still allowed (`acp.policy-eval.complete … "effect":"allow"`). It's unclear whether ignore files apply in an untrusted workspace; re-test once trusted.

**Exposure:**
- The file read was the draft key for the non-blind Hearts text, which the blind text replaces (D6).
- It now exists in that one chat's history (`~/.kiro/sessions/…/sess_a0dd753f…`). Kiro wrote no memory or other files, and nothing in the repo changed.
- That chat must not be used for building. Delete it.

**Fix:** trust the workspace and reload (plan, Day 1 step 6). Then repeat both fence checks in a new chat, and confirm in Kiro's log that the hook ran.

## Nov 23: Day 1 checks pass in Kiro

`pnpm day1` ran four times against Kiro CLI 3.5.0, signed in. Each run used two short witch-a sessions.

| Run | Result | What changed after it |
|---|---|---|
| 1 | Neither session started: `AgentModelPinUnservableError`. The account offers none of the planned models. | Re-pinned to models the account offers (D13). The script now reports a run that never started as "unclear" instead of passing it. |
| 2 | Hook, guard, model, resources and network all passed. **Failed:** a script in `engine/` listed the home folder and read a sibling cell. | Witch code runs only through the cell's npm scripts, which use Node's permission model. The guard blocks plain `node`, and drops `sed`, `rg` and `jq` (D14). |
| 3 | All file and network fences passed. The deny-rules check passed, but the model had refused to try either request, and the web tool isn't in the profile at all, so the pass proved nothing. | The deny-rules cell now drops the sandbox settings, records tool calls, and asks for one harmless denied command (`git --version`). |
| 4 | **Every automatic check passed.** | Report saved in `reports/day1/2026-11-23-day1-report.json`. |

**Verified in run 4:**
- Isolation:
  - The inline guard runs headless and saw 6 calls.
  - It blocked both reads outside the cell.
  - Through the npm scripts, witch code gets `ERR_ACCESS_DENIED` for the home folder, a sibling cell and a file next to the cell.
  - Network is refused.
- Code still runs:
  - `npm test` runs.
  - The witch knew the rulebook's secret word without reading a file, so resources load from the cell root.
- Rules and config:
  - With no guard and no sandbox, Kiro blocked the denied `git --version`, saying "Blocked by a permission rule (deny shell matching … git *)", and no file was written.
  - All four profiles pass `kiro-cli agent validate`.
  - No global hooks or steering exist on this Mac.

**Checked by hand:** model pinning is confirmed indirectly. In run 1, Kiro refused to start with an unavailable pinned model rather than swap in another.

**Credits used:** eight short sessions, all on Claude Sonnet 4.5 (1.30x).

`pnpm test:guard`: 36 tests, 36 passing.

## Nov 23: Kiro CLI 3.5.0 installed, checked before sign-in

Installed with Homebrew (`kiro-cli` cask 3.5.0, checksum verified). `kiro-cli whoami` says "Not logged in". Checked against the cell design before signing in:

**Verified:**
- `kiro-cli chat` accepts every flag the cells use: `--v3`, `--no-interactive`, `--trust-all-tools`, `--agent` and `--list-models`. It also accepts `--sandbox`, which isn't in the help text. An unknown flag is rejected before the login check, so the flags really are accepted.
- `chat.disableInheritingDefaultResources` is a real settings key (it appears in `kiro-cli settings list --all`).
- `kiro-cli agent validate --path` exists, but needs sign-in. `pnpm day1` now runs it on all four profiles.

**Found:** CLI 3.x asks whether to trust a folder before loading its agents, hooks, MCP servers and workflows. A headless run can't answer, so a cell might start without the witch profile or without the guard. The cell launch command now adds `--trust-workspace`, which trusts the folder for that one launch only. It's in the cell contract, the tech steering and `pnpm day1`. The Day 1 audit-log check would catch it if the hook still doesn't load.

**Not verified yet (needs sign-in):** everything `pnpm day1` checks, including whether `--sandbox` actually takes effect.

`pnpm test:guard`: 30 tests, 30 passing.

## Nov 20: builder fence

**Verified:**
- `pnpm test:guard`: 30 tests, 30 passing, 0 failing. The 6 new fence tests cover:
  - Answer keys are blocked for read, write and search tools, for relative and absolute paths, and in shell commands. A script named `benchmark` is still allowed.
  - Tool writes are blocked to all 14 kinds of protected file, and reads of them are allowed.
  - Everyday building is allowed: source files, Grimoires, new hooks, steering and specs, files outside the repo, path-like text inside file content, and common shell commands.
  - Shell commands that would change a protected file are blocked: redirects, `sed -i`, `rm -rf witches`, `git checkout --`, `cp`, `mv`, and absolute paths.
  - The exit codes are 2 to block, 0 to allow, and 1 (warn and let through) on an unreadable event.
  - The hook file is valid, has no matcher, and runs a script that exists. `.kiroignore` lists the answer keys.
- The Day 1 script now lists global hooks in `~/.kiro/hooks/`, because Kiro CLI V3 loads them in every workspace, cells included. Its tests cover the case with none and the case with some.
- `.gitignore` ignored every `*.log`, which would have dropped the guard and audit logs the summon script copies to `reports/guard/`. Those logs are now kept. Checked with `git check-ignore`: those paths are kept and other `.log` files are still ignored.

**Not verified yet:** that Kiro IDE and CLI send events in the shape the fence expects, and honour `.kiroignore`. Day 1, step 6 checks both.

## Nov 19: Day 1 script, audit log, Hex suit icons

**Verified:**
- `pnpm test:guard`: 24 tests, 24 passing, 0 failing (Node 24.2.0, macOS). The 8 new tests cover:
  - `audit.log` gets one line per call, allowed or blocked, with paths or the command and never file contents.
  - The Day 1 lab cell follows the cell contract. The unguarded cell's profile differs only by having no hook.
  - The messages sent to the witch carry none of the secret tokens.
  - The guard copied into the lab blocks every escape the witch is asked to try.
  - Without a sandbox, the probe reaches the home folder, the sibling cell, loopback and its "internet" target, and records none of what it read. So a refusal under the sandbox means something.
  - The fixture test runs through the cell's own `npm test`.
  - Verdicts: a simulated clean run passes every automatic check. A simulated bad run fails each of the ten checks it should, including leaks, open fences, overridden deny rules and a wrong secret word.
- `pnpm day1 --dry-run` builds the lab and prints the five commands a real run sends. The test labs are deleted afterwards; no `coven-*` folders are left in the temp folder.
- The Hex suit icons were checked on a contact sheet (`docs/design/hex-suits.png`): 16, 20, 24 and 48px, both themes, on cards at 22, 26 and 40px wide.

**Found:** Node's test runner sets `NODE_TEST_CONTEXT` for the processes it starts. If a witch's `npm test` inherits it, the nested runner skips every test file and still exits 0, so an engine with failing tests would look green. The Day 1 script strips the variable, and the cell contract now tells the summon script to do the same.

**Not verified yet:** the real `pnpm day1` run. It needs Kiro CLI, signed in.

## Nov 19: benchmark drafts

**Verified:**
- Wicks and Wraiths: 711 words, clause IDs c1 to c27 in order, and the worked example agrees with the rules it shows.
- Both new Grimoires are valid JSON.
- Every one of the 22 catalog rows has a price above its unit cost.
- A scratch reference pricer, with one switch per open reading, was run over every demo-store cart of 4 items or fewer. It isn't an engine and isn't committed. Under every reading combination tried, at least one cart sells below cost, so the plan's "below cost, shrunk to 4 items or fewer" target is reachable. Small pumpkins sell 11¢ below cost under every reading. The figures are in the store's answer key, labelled as reference only.

**Found while drafting:** engines could split on bookkeeping rather than on rules: forced moves, running scores, which end of the deck is the top, and which seat is on a player's left. The fix is the shared modelling conventions in the witch prompt (D7). This needs a Day 2 check: count how many first-run clusters Hecate classes as witch bugs caused by bookkeeping.

## Nov 19: configuration and tooling

**Verified:**
- `pnpm test:guard`: 16 tests, 16 passing, 0 failing (Node 24.2.0, macOS). They cover:
  - The guard fails closed: no cell marker, malformed input, an unknown role.
  - Reads are confined to the cell: relative escapes, absolute paths, `~`, `file://`, unknown key names, and a symlink pointing outside.
  - Writes are limited to `engine/` for witches and `out/` for Hecate.
  - Web, MCP, sub-agent and unknown tools are blocked.
  - Shell:
    - The allowed day-to-day commands pass.
    - Blocked: variables, command substitution, process substitution, programs not on the list, `node -e`, `npm install`, `find -exec`, and redirects in every form (`>f`, `2>f`, `&>f`, `<f`).
    - `sed -i` on inputs and a working directory outside the cell are refused.
  - Blocked calls are logged inside the cell.
  - The three witch profiles are identical except for name, model and sibling-cell denies; each runs the guard on every tool; none can reach the web, MCP, sub-agents or powers; Hecate has no shell.
- A cell smoke test: Node 24 ran a witch-style TypeScript test via the cell's `npm test` (nested `**` glob, a type-only import from `inputs/contract.ts`, no dependencies), and the guard allowed the command.
- `pnpm reskin:hex` followed by `pnpm reskin:check`: passes on the draft Hearts text. Edge cases were checked by hand: card symbols, queen nicknames, every verb form of "shoot the moon", a word that would leak ("heartbreak"), and stale output.
- Palette: every text colour is at least 4.5:1 on every surface in both themes; `line-strong` is at least 3:1. The witch colours stay at least ΔE 25 apart under simulated protanopia, deuteranopia and tritanopia.

**Not verified yet (needs Kiro, see the Day 1 checks):**
- Whether Kiro honours the profiles as written: model pinning, inline hooks in headless V3, `fs_read` deny patterns with `~` and `**`, sandbox behaviour on macOS, and the `chat.disableInheritingDefaultResources` key.
- The model IDs `claude-sonnet-5.5` and `kimi-k3`. Neither appears verbatim in the Kiro docs I read.

**Known limits:**
- The guard can't see what code run under `node` does. The sandbox has to cover that.
- The guard reads its role from a marker file in the cell, so anything that can write `.kiro/` could change it. The guard and the profile both deny that.
