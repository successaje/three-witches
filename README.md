# Three Witches

**Find the sentences in your rules that can be read two ways, before your players or customers do.**

You give Three Witches a rulebook in plain language. Three AI agents from three different model families, the witches, each turn it into code on their own, without seeing each other's work. A harness, the Cauldron, plays thousands of games through the engines in lockstep. Wherever they disagree, you get the clauses behind the split, each witch's own notes on them, and the shortest game that triggers it.

**See it:** [the gallery](https://successaje.github.io/three-witches/) shows the real results below, with every split replayable step by step.

Built with [Kiro](https://kiro.dev) for [Kiroween 2026](https://kiroween.devpost.com/), in the Skeleton Crew category:

- **[`coven/`](coven/)** is the skeleton: the contract, the Grimoire, cells, the trial harness and the judge.
- **[`apps/tabletop/`](apps/tabletop/)** checks card-game rulebooks before blind playtests.
- **[`apps/promo/`](apps/promo/)** checks store promotion rules and ranks findings by money at stake.

## Results so far

Measured, not estimated. Every file named here is committed.

- **Summon, Dec 3, 2026.** Three witches built engines for [Wicks and Wraiths](apps/tabletop/games/wicks-and-wraiths/rulebook.md), our original three-player card game:
  - A, on Claude Sonnet 4.5 (Anthropic);
  - B, on GLM-5 (Zhipu);
  - C, on MiniMax M2.5 (MiniMax).

  The engines and each witch's notes are in [`witches/`](apps/tabletop/games/wicks-and-wraiths/witches/); their audit logs are in [`reports/guard/`](reports/guard/).
- **Conformance.** B was excluded: at step 42 it names a player to act but offers no legal moves. Its witch was cut off mid-fix when the Kiro account reached its monthly usage limit. A and C passed.
- **Trial.** Over 1,000 games, A and C agree to the end in **60.7%**. Every disagreement is about whose turn it is after a same-colour lantern earns c16's extra lantern:
  - in 386 games, a player has earned the extra lantern but holds none they could light;
  - in 7 more, the same bonus comes at the very end of the path.

  Report: [`reports/trials/`](reports/trials/).
- **Promo.** The app is built and tested (cart generator and money check), but its witches haven't been summoned yet, for the same usage-limit reason.

## How it stays honest

Three engines only reveal ambiguity if they really were written independently. So every agent session runs in a **cell**: a temporary Kiro workspace holding only the rulebook, the Grimoire, the contract and that agent's own folder. A fail-closed guard, Kiro's sandbox and Node's permission model keep the agent and its code inside it. See [coven/cell/README.md](coven/cell/README.md).

The builder is fenced too. Kiro's own build sessions can't read the benchmark answer keys, so the product can't be tuned to known answers. They also can't edit the benchmark texts, the witches' engines or the isolation setup. See [.kiroignore](.kiroignore) and [coven/scripts/builder-fence.mjs](coven/scripts/builder-fence.mjs).

Two more checks catch what disagreement alone can't:
- Witches must mark every decision the text didn't make as a `choice`. A clause where all three made a choice is flagged even when they agree.
- **Hex** is the Hearts text with every Hearts word swapped out. It tests whether findings come from reading the text or from remembering the game.

## Repo map

```text
.kiro/       agents (three witches and Hecate), their prompts, steering, hooks, specs
coven/       the skeleton: src/ (contract, Cauldron, summon), cell/, scripts/, ui/
apps/        tabletop/ and promo/, each with its texts and, once summoned, witches/
reports/     summon, guard, audit and trial outputs
site/        the static gallery
docs/        vision, architecture, design system, decisions, plans, compliance
```

## Getting started

Requirements: Node 24, pnpm 10, [Kiro IDE and Kiro CLI](https://kiro.dev).

```bash
pnpm install
pnpm test            # coven-core, Promo, the isolation guard and the Day 1 script
pnpm day1            # check that Kiro honours the cell design (needs kiro-cli)
pnpm coven summon apps/tabletop/games/wicks-and-wraiths   # three witches, one cell each (needs kiro-cli)
pnpm coven trial apps/tabletop/games/wicks-and-wraiths --games 1000
pnpm site:data       # rebuild the gallery's data from reports/
npx serve site       # or any static server, to view the gallery locally
pnpm reskin:hex      # build games/hex/ from games/hearts/
pnpm reskin:check    # fail if games/hex/ is out of date
```

With Kiro CLI 3.5.0, summon witches one at a time. A witch stops with "agent not found" if another Kiro process ends while it runs (see [docs/QUALITY_REPORT.md](docs/QUALITY_REPORT.md)).

The reskin commands need `games/hearts/rulebook.md`, which is committed with the rest of the Hearts benchmark before its first trial.

## Docs

- [Vision](docs/PROJECT_VISION.md): the problem, who it's for, how it could fail
- [Architecture](docs/ARCHITECTURE.md): parts, data and isolation
- [Design system](docs/DESIGN_SYSTEM.md): tokens, type, layout and states
- [Decisions](docs/DECISIONS.md) and [Progress](docs/PROGRESS.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md) and the [video capture list](docs/VIDEO_CAPTURE.md)
- [Hackathon compliance](docs/HACKATHON_COMPLIANCE.md), including what was written outside Kiro

## License

[MIT](LICENSE)
