# Submission draft (Kiroween 2026, Skeleton Crew)

A draft for the submission form, the Kiro write-up and the video. Every number below comes from a committed file in `reports/`. Before you submit, re-check any number you change against those files.

The social post must be your own words. It's judged partly on original thought versus AI writing, so don't paste from here.

## One line

Three Witches has three AI models from different families implement your rulebook independently, plays a thousand games through their engines in lockstep, and shows you the sentence where they disagreed, with the shortest game that proves it.

## Links

- **Gallery:** https://successaje.github.io/three-witches/ (live once the repo is public and Pages is on)
- **Repo:** https://github.com/successaje/three-witches

## Inspiration

Rulebooks fail in two ways: a sentence that can be read two ways, and a situation the text never covers. Today the only detector is people. Blind playtests are mostly rulebook tests, and what they miss ships as errata. Store promotions break the same way, except the bug costs money. Turning a rulebook into code forces every open question to be answered. Do it three times, independently, and the questions answered differently become disagreements you can run and replay.

## What it does

- **Coven, the skeleton,** takes a plain-language rules text and a Grimoire: a vocabulary of seats, cards, zones and actions that names things but can't state a rule.
- **It summons three witches,** Kiro custom agents pinned to three model families: Claude Sonnet 4.5 (Anthropic), GLM-5 (Zhipu) and MiniMax M2.5 (MiniMax). Each one writes its own game engine from the text, alone, in a sealed workspace.
- **Engines must pass conformance** (determinism, purity, liveness, termination) before they're trusted.
- **The Cauldron plays seeded games through the engines in lockstep.** It records the first moment they disagree about whose turn it is or what is legal, groups the disagreements, keeps the shortest replay, and links each to the clauses the engines cited.
- **Two apps share the skeleton:**
  - **Tabletop,** for card-game rulebooks. Demo: Wicks and Wraiths, an original three-player game with 27 clauses.
  - **Promo,** for store promotion rules: every cart is a zero-turn game, and findings are ranked by the money at stake. Demo store: Cobweb Corner, 22 products and 13 offer clauses.

**First real results (Dec 3, 2026):**
- All three witches built Wicks and Wraiths engines. Witch B's (GLM-5) failed the liveness check: at step 42 it names a player to act but offers no legal moves. It was excluded.
- Over **1,000 games**, witches A and C agreed to the end in **60.7%**.
- Every disagreement traces to clauses **c16 and c19**, the extra lantern you earn by matching colours:
  - in **386 games**, a player earns the extra lantern but holds none they could light. One engine keeps their turn open, and the other passes it on;
  - in **7 games**, the same bonus comes at the very end of the path, and the engines disagree about whether the game is over.

## How we built it with Kiro

| Kiro feature | How Three Witches uses it |
|---|---|
| **Custom agents** | `.kiro/agents/`: three witches pinned to three model families, and Hecate, the judge. They are the product's engine, not helpers. Each profile denies git, curl, network tools, MCP, sub-agents and powers. |
| **Headless CLI (V3)** | Every witch runs as `kiro-cli chat --v3 --no-interactive --sandbox --trust-all-tools --trust-workspace --agent witch-x`, in a throwaway workspace holding only the rulebook, the Grimoire and the contract. |
| **Agent hooks** | Each witch has an inline PreToolUse isolation guard. It fails closed and logs every tool call to an audit log; the logs are committed in `reports/guard/`. The repo has a workspace PreToolUse builder fence, which keeps Kiro's own build sessions away from the benchmark answer keys, and a tests-after-task hook. |
| **Sandbox and permissions** | Kiro's sandbox blocks the network. Testing showed it doesn't limit file reads, so witch code also runs under Node's permission model. `pnpm day1` checks it all against live Kiro, judging only on evidence the model can't fake. Report: `reports/day1/`. |
| **Steering** | Always-on product, tech and structure files, plus file-matched coven and design files. Witch workspaces deliberately get none (`chat.disableInheritingDefaultResources`). |
| **Specs** | Kiro specs in `.kiro/specs/run-commands/` and `.kiro/specs/promo-trial/`, each with requirements, design and tasks. coven-core was built in Kiro IDE from the requirement seed in `docs/PRODUCT_REQUIREMENTS.md`. |
| **Kiro IDE and CLI** | coven-core (contract, Grimoire schema, conformance, Cauldron, Hecate verdicts, summoning) came from Kiro IDE. The summon and trial commands and the Promo trial came from Kiro CLI. |

**Who built what.** Kiro wrote coven-core, the summon and trial commands, and the Promo trial. Claude Code (Anthropic) wrote:
- the agent configuration, the isolation guard, the builder fence and the Day 1 checks;
- the design and the docs;
- after the Kiro account's monthly limit was reached, the trial's behaviour comparison and the gallery site.

`docs/HACKATHON_COMPLIANCE.md` has the details.

## Challenges

- **Independence is the whole product,** and testing it against live Kiro found real holes, each closed and documented in `docs/QUALITY_REPORT.md`:
  - Kiro's sandbox let a witch's script read the home folder.
  - An untrusted IDE workspace silently turns off hooks and steering.
  - In Kiro CLI 3.5.0, a witch dies with "agent not found" when another Kiro process ends, so witches are summoned one at a time.
- **Bookkeeping isn't ambiguity.** The three engines laid out their observations three different ways, and one spelled its moves differently. Compared literally, every game "split" at step 0. The Cauldron now compares behaviour: whose turn it is, the exact legal moves, and the final scores. It also reads moves in the Grimoire's spelling, and the report counts every rewrite.
- **The Kiro account reached its monthly usage limit** in the middle of the first summon. That's why witch B was cut off mid-fix, and why Promo's witches haven't run.

## Accomplishments

- **Three model families independently built working engines** from a 27-clause rulebook. On a thousand games, two of them diverged on exactly one rule question, and you can replay it in the gallery.
- **A four-layer isolation design:** the sealed workspace, the guard, the sandbox and the permission model, each layer tested against real Kiro runs.
- **Honest numbers throughout.** The gallery is built from the committed reports by `pnpm site:data`. It shows Promo as not yet summoned rather than inventing findings.

## What we learned

⟦You write this section.⟧

## What's next

- Settle c16 in the rulebook, re-summon, and let the trial surface the splits this one hid. A game stops at its first split.
- Summon Promo's witches on Cobweb Corner.
- Run Hecate's verdicts in the gallery.
- Run the Hearts benchmark, with a blind text and the Hex reskin control.

## Video script (under 3:00)

Use real footage only: the gallery, the terminal and the repo. No logos, no publisher names, no copyrighted music.

| Time | Shot | Voice-over |
|---|---|---|
| 0:00–0:15 | The gallery home: c16 with its wavy underline, and the margin question. | "This sentence in our own card game can be read two ways. We didn't spot it. Three AI witches did." |
| 0:15–0:40 | The Summon screen, then `.kiro/agents/` and an audit log in the repo. | "Three Kiro custom agents, from three model families, each built the game alone in a sealed workspace. A hook logs every move they make, and none can see the others." |
| 0:40–1:05 | The Trial screen: 1,000 games, 60.7%, the two splits. | "Then the Cauldron played a thousand games through their engines in lockstep and recorded the first moment they disagreed." |
| 1:05–1:40 | The Split screen: step through the replay to step 4, and show both readings and the witches' notes. | "Here a player earns a bonus lantern but holds none they could light. One witch keeps the turn open; the other passes it on. The rulebook never says which." |
| 1:40–2:05 | The `pnpm day1` table, or the builder fence refusing the answer key. | "Independence is the whole product, so we tested it against live Kiro: hooks, the sandbox, Node's permission model, and a fence on our own builder." |
| 2:05–2:25 | The Promo screen and its offers. | "The same skeleton, second app: store promotions, where a split costs money." |
| 2:25–2:50 | The repo: `.kiro/` (agents, hooks, steering, specs), then the gallery again. | "Built with Kiro: custom agents, hooks, steering, specs and the headless CLI. Open source." |
