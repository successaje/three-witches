# Three Witches

**Find the sentence in your rules that can be read two ways, before your players or customers do.**

[![Clause c16 of Wicks and Wraiths, underlined as cursed: two witches split over it in 38.6% of 1,000 games.](site/og.png)](https://three-witches.vercel.app)

**[Open the live gallery →](https://three-witches.vercel.app)** · **[Watch the demo (2:53) →](https://youtu.be/p3fRzEz0YAs)** · Built with [Kiro](https://kiro.dev) for [Kiroween 2026](https://kiroween.devpost.com/), Skeleton Crew category · MIT licensed

---

## What it does

You give Three Witches a rulebook written in plain language.

1. **Summon.** Three AI agents, the *witches*, each turn the rules into a game engine on their own. Each comes from a different model family and runs in a sealed workspace, so none can see the others' work.
2. **Trial.** The *Cauldron* plays a thousand seeded games through the engines in lockstep and records the first moment they disagree.
3. **Read the split.** Every disagreement comes back as the clauses behind it, each witch's own notes on those clauses, and the shortest game that triggers it, ready to replay step by step.

A disagreement between independent engines means the text allowed more than one reading. That is the bug you want to find before a playtester, a backer or a customer does.

## The first finding

[Wicks and Wraiths](apps/tabletop/games/wicks-and-wraiths/rulebook.md) is our own three-player card game: 27 clauses, written to be clear. On Dec 3, 2026, three witches built engines for it:

| Witch | Model | Outcome |
|---|---|---|
| ▲ A | Claude Sonnet 4.5 (Anthropic) | Passed conformance |
| ● B | GLM-5 (Zhipu) | Excluded: at step 42 it names a player to act but offers no legal moves |
| ◆ C | MiniMax M2.5 (MiniMax) | Passed conformance |

Over **1,000 games**, A and C agreed to the end in **60.7%**. Every disagreement traces to the same two clauses:

> When you light a lantern of the same colour as the lantern it was placed after, **you may light one more lantern** from your hand straight away. It follows the usual rule: its number must be higher than the lantern now at the end of your lane. *{#c16}*
>
> If you have a lantern you could light this way, you choose whether to light it or end your turn. *{#c19}*

- **In 386 games,** a player earns the extra lantern but holds none they could light. A keeps the turn open and offers only "end turn"; C passes the turn to the next player. The rulebook never says which is right.
- **In 7 games,** the same bonus comes at the very end of the path, and A and C disagree about whether the game is over.

The engines, each witch's notes, the audit logs and the trial report are all committed. See them in [`witches/`](apps/tabletop/games/wicks-and-wraiths/witches/), [`reports/guard/`](reports/guard/) and [`reports/trials/`](reports/trials/). Every number on this page comes from those files.

## Why you can trust a split

A split only means something if the engines really were written independently. Four layers keep each witch to itself:

1. **A sealed cell.** Each witch runs in a fresh temporary workspace holding only the rulebook, the vocabulary file (the *Grimoire*) and the engine contract.
2. **An isolation guard.** A PreToolUse hook blocks any tool call that reaches outside the cell. It fails closed and logs every call, allowed or blocked.
3. **Kiro's sandbox,** which blocks the network.
4. **Node's permission model.** Code a witch writes can read its cell and write only its own folder.

All four were tested against live Kiro with `pnpm day1`, which judges only on evidence the model can't fake ([report](reports/day1/2026-11-23-day1-report.json)). The builder is fenced too: Kiro's own build sessions can't read the benchmark answer keys.

Engines can also differ in ways that have nothing to do with the rules, such as how they lay out their game state or spell a move. So the Cauldron compares **behaviour**: whose turn it is and the exact legal moves at every step, and the scores at the end. It records every move it has to re-spell ([D15](docs/DECISIONS.md)).

## Built with Kiro

| Kiro feature | Where |
|---|---|
| **Custom agents:** three witches pinned to three model families, plus Hecate, the judge | [`.kiro/agents/`](.kiro/agents/) |
| **Headless CLI (V3):** every witch runs with `kiro-cli chat --v3 --no-interactive --sandbox`, one cell at a time | [`coven/src/summon/`](coven/src/summon/) |
| **Agent hooks:** the inline isolation guard, the workspace builder fence, and a tests-after-task hook | [`coven/scripts/`](coven/scripts/), [`.kiro/hooks/`](.kiro/hooks/) |
| **Specs** with requirements, design and tasks | [`.kiro/specs/`](.kiro/specs/) |
| **Steering** for product, tech, structure, the skeleton and design | [`.kiro/steering/`](.kiro/steering/) |
| **Kiro IDE** built coven-core: the contract, the Grimoire schema, conformance, the Cauldron and summoning | [`coven/src/`](coven/src/) |

## Two apps on one skeleton

- **[`coven/`](coven/)** is the skeleton: the engine contract, the Grimoire schema, summoning, conformance checks and the Cauldron.
- **[`apps/tabletop/`](apps/tabletop/)** checks card-game rulebooks. Demo: Wicks and Wraiths.
- **[`apps/promo/`](apps/promo/)** checks store promotion rules. Every cart is a zero-turn game, and findings are ranked by the money at stake. Its demo store, Cobweb Corner, is built and tested, but its witches haven't been summoned yet: the Kiro account behind this demo reached its monthly usage limit.

## Run it

Requirements: Node 24, pnpm 10, and [Kiro CLI](https://kiro.dev) for summoning.

```bash
pnpm install
pnpm test                                                   # skeleton, Promo and isolation tests
pnpm day1                                                   # check Kiro honours the cell design
pnpm coven summon apps/tabletop/games/wicks-and-wraiths     # three witches, one cell each
pnpm coven trial apps/tabletop/games/wicks-and-wraiths --games 1000
pnpm site:data                                              # rebuild the gallery's data from reports/
```

The gallery in [`site/`](site/) is a static page; serve the folder with any static server. With Kiro CLI 3.5.0, summon witches one at a time: a witch stops if another Kiro process ends while it runs.

## Repo map

```text
.kiro/       the witches and Hecate, their prompts, steering, hooks and specs
coven/       the skeleton: contract, Cauldron, summoning, cell template, isolation guard
apps/        tabletop/ and promo/, each with its texts and, once summoned, its witches
reports/     summon logs, guard and audit logs, trial reports, Day 1 checks
site/        the gallery
docs/        vision, architecture, design system, decisions, plans, compliance
```

## Docs

- [Vision](docs/PROJECT_VISION.md): the problem, who it's for, how it could fail
- [Architecture](docs/ARCHITECTURE.md): the parts, the data and the isolation layers
- [Decisions](docs/DECISIONS.md): what we chose and why, D1 to D15
- [Quality report](docs/QUALITY_REPORT.md): every test run, failure and fix, in order
- [Design system](docs/DESIGN_SYSTEM.md) and the [approved screens](docs/design/README.md)
- [Hackathon compliance](docs/HACKATHON_COMPLIANCE.md), including what was written outside Kiro

## License

[MIT](LICENSE)
