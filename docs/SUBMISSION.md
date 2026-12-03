# Submission draft (Kiroween 2026, Skeleton Crew)

A draft for the submission form, the Kiro write-up and the video. Every number marked ⟦…⟧ must come from a file in `reports/` before submitting. If a run doesn't produce it, delete the sentence; never estimate (product rule 5). The social post must be written by the owner, not from this draft: it is judged partly on original thought versus AI writing.

## One line

Three Witches has three AI models from different families implement your rulebook independently, plays thousands of games through all three at once, and shows you every sentence where they disagreed, with the shortest game that proves it.

## Inspiration

Rulebooks fail in two ways: a sentence that can be read two ways, and a situation the text never covers. Today the only detector is people. Blind playtests are mostly rulebook tests, and what they miss ships as errata. Store promotions break the same way, except the bug costs money. Turning a rulebook into code forces every open question to be answered. Do it three times, independently, and the questions answered differently become disagreements you can run and replay.

## What it does

- **Coven**, the skeleton, takes a plain-language rules text and a Grimoire, a vocabulary of seats, cards, zones and actions that names things but can't state a rule.
- It **summons three witches**, Kiro custom agents pinned to three model families: Anthropic Claude Sonnet 4.5, Zhipu GLM-5 and MiniMax M2.5. Each one writes its own game engine from the text, alone, in a sealed workspace.
- The **Cauldron** plays thousands of seeded games through the three engines in lockstep. It flags every moment they disagree about whose turn it is, what is legal, or the score. It groups the disagreements, shrinks each to its shortest replay, and links it to the clauses the engines cited.
- Every engine decision carries a citation: `rule` when a sentence says it, `choice` when the text was silent. A clause where all three made a choice is flagged even if they happened to agree.
- **Two apps** sit on the skeleton:
  - **Tabletop**, for card-game rulebooks. Demo: Wicks and Wraiths, an original three-player game.
  - **Promo**, for store promotion rules. Demo: Cobweb Corner, a 22-product shop with six offers. Findings are ranked by money at stake.

**Results:**
- On Wicks and Wraiths, ⟦N⟧ games, the engines agreed in ⟦X%⟧. They split on ⟦K⟧ distinct questions; the most frequent was ⟦…⟧, in ⟦…%⟧ of games.
- On Cobweb Corner: ⟦…⟧.

## How we built it with Kiro

| Kiro feature | How Three Witches uses it |
|---|---|
| **Custom agents** | `.kiro/agents/`: three witches pinned to three model families, and Hecate, the judge. They are the product's engine, not helpers. Each profile has deny rules for git, curl, network tools, MCP, sub-agents and powers. |
| **Headless CLI (V3)** | Every witch runs as `kiro-cli chat --v3 --no-interactive --sandbox --trust-all-tools --trust-workspace --agent witch-x` in a throwaway workspace that holds only the rulebook, the Grimoire and the contract. |
| **Agent hooks** | Each witch has an inline PreToolUse **isolation guard**. It fails closed and logs every tool call to an audit log. The repo has a workspace PreToolUse **builder fence**, which keeps Kiro's own build sessions away from the benchmark answer keys, plus Kiro's tests-after-task hook. |
| **Sandbox and permissions** | Kiro's command sandbox blocks the network. Day 1 testing showed it doesn't limit file reads, so witch code also runs under Node's permission model. All of it was checked by `pnpm day1`, which judges only on evidence the model can't fake. Report: `reports/day1/`. |
| **Steering** | Always-on product, tech and structure files, plus file-matched coven and design files. Witch workspaces deliberately get none (`chat.disableInheritingDefaultResources`). |
| **Specs** | ⟦List the specs that exist in `.kiro/specs/`, and what Analyze requirements raised, if it was run.⟧ |
| **Kiro IDE** | coven-core was written in the IDE: the contract, the Grimoire schema, conformance checks, the Cauldron, Hecate verdicts and summoning. That's 63 tests. |

**Disclosure.** Kiro wrote the product code. Claude Code (Anthropic) wrote the agent profiles and prompts, the steering, the isolation guard, the builder fence, the Day 1 check script, the design system and its screenshots, the benchmark texts, and the docs. In the final two days it also drove the Kiro CLI sessions that built the run commands and the site. The full list is in `docs/HACKATHON_COMPLIANCE.md`.

## Challenges

- **Independence is the whole product.** If a witch can see another witch's code, or the answer key, its findings are worthless. Testing found three real holes, each closed and documented:
  1. Kiro's sandbox let a witch's script read the home folder (D14).
  2. Custom agents inherit global steering by default.
  3. An untrusted IDE workspace silently disables hooks and steering. That is how a build chat once read a draft answer key (see `docs/QUALITY_REPORT.md`).
- **Bookkeeping isn't ambiguity.** Engines that disagree about which end of the deck is the top aren't finding a rules problem. Shared modelling conventions keep those false splits out.

## Accomplishments

- **A four-layer isolation design, each layer tested against real Kiro runs:** the sealed workspace, the guard, the sandbox and the permission model.
- **Every verdict in the Day 1 checks comes from evidence the model can't fake:** guard logs, a probe script, canary tokens and a local server.
- ⟦The first real split, in one sentence.⟧

## What we learned

⟦The owner writes this section.⟧

## What's next

- Hecate's verdicts and the fix loop in the hosted UI.
- The Hearts benchmark, with a blind text and the Hex reskin control.
- Live summoning on the hosted site.

## Video script (under 3:00)

Use only real footage from `docs/VIDEO_CAPTURE.md`. No logos, no publisher names, no copyrighted music.

| Time | Shot | Voice-over |
|---|---|---|
| 0:00–0:15 | The gallery's split screen: one cursed clause, two readings side by side. | "This sentence in our rulebook can be read two ways. No human tester had found it. Three AI witches did." |
| 0:15–0:40 | The three witch workspaces summoning, and an audit log scrolling. | "Three Kiro custom agents, from three model families, each implement the rules alone in a sealed workspace. None can see the others." |
| 0:40–1:05 | The trial: games counting up, clusters re-ranking. | "Then the Cauldron plays ⟦N⟧ games through all three engines in lockstep and records every disagreement." |
| 1:05–1:35 | The shortest replay, stepped through, showing the step where the engines split. | "Each disagreement shrinks to its shortest game and points at the clause behind it." |
| 1:35–2:00 | The `pnpm day1` table, and the fence refusing the answer key. | "Independence is the whole product, so we tested it: hooks, the sandbox, Node's permission model, and a fence on our own builder." |
| 2:00–2:25 | Promo: a receipt where one engine sells below cost. | "Same skeleton, second app: store promotions, ranked by the money at stake." |
| 2:25–2:50 | The repo: `.kiro/agents`, `.kiro/hooks`, steering and specs. | "Built with Kiro: custom agents, hooks, steering and specs. Open source." |
