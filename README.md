# Three Witches

**Find the sentences in your rules that can be read two ways, before your players or customers do.**

You give Three Witches a rulebook in plain language. Three AI agents from three different model families, the witches, each turn it into code on their own, without seeing each other's work. A harness plays thousands of games through all three engines in lockstep. Wherever they disagree, a judge agent, Hecate, traces the split back to the sentence that allowed it. You get the question in plain words, each reading with a one-line rewrite that would settle it, and the shortest replay that triggers it.

Built with [Kiro](https://kiro.dev) for [Kiroween 2026](https://kiroween.devpost.com/), in the Skeleton Crew category:

- **[`coven/`](coven/)** is the skeleton: the contract, the Grimoire, cells, the trial harness and the judge.
- **[`apps/tabletop/`](apps/tabletop/)** checks card-game rulebooks before blind playtests.
- **[`apps/promo/`](apps/promo/)** checks store promotion rules and ranks findings by money at stake.

## Status

Early. As of Nov 19, 2026, the repo holds the Kiro configuration, the isolation guard (built and tested), the design system, the plans and the benchmark tooling. Kiro builds coven-core and both apps next, from the specs (see [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)). Nothing in this README claims a result that hasn't been measured.

## How it stays honest

Three engines only reveal ambiguity if they really were written independently. So every agent session runs in a **cell**: a temporary Kiro workspace holding only the rulebook, the Grimoire, the contract and that agent's own folder. A fail-closed guard, Kiro's sandbox and Node's permission model keep the agent and its code inside it. See [coven/cell/README.md](coven/cell/README.md).

The builder is fenced too. Kiro's own build sessions can't read the benchmark answer keys, so the product can't be tuned to known answers. They also can't edit the benchmark texts, the witches' engines or the isolation setup. See [.kiroignore](.kiroignore) and [coven/scripts/builder-fence.mjs](coven/scripts/builder-fence.mjs).

Two more checks catch what disagreement alone can't:
- Witches must mark every decision the text didn't make as a `choice`. A clause where all three made a choice is flagged even when they agree.
- **Hex** is the Hearts text with every Hearts word swapped out. It tests whether findings come from reading the text or from remembering the game.

## Repo map

```text
.kiro/       agents (three witches and Hecate), their prompts, steering, specs
coven/       the skeleton: src/, ui/, cell/, scripts/
apps/        tabletop/ and promo/
docs/        vision, architecture, design system, decisions, plans, compliance
```

## Getting started

Requirements: Node 24, pnpm 10, [Kiro IDE and Kiro CLI](https://kiro.dev).

```bash
pnpm test:guard      # isolation guard, agent profile and Day 1 script tests
pnpm day1            # check that Kiro honours the cell design (needs kiro-cli)
pnpm reskin:hex      # build games/hex/ from games/hearts/
pnpm reskin:check    # fail if games/hex/ is out of date
```

The two reskin commands need `games/hearts/rulebook.md`. It is committed together with the rest of the benchmark, before the first trial.

To build the product with Kiro, start with the Day 1 checks in [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), then create the three specs from [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md).

## Docs

- [Vision](docs/PROJECT_VISION.md): the problem, who it's for, how it could fail
- [Architecture](docs/ARCHITECTURE.md): parts, data and isolation
- [Design system](docs/DESIGN_SYSTEM.md): tokens, type, layout and states
- [Decisions](docs/DECISIONS.md) and [Progress](docs/PROGRESS.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md) and the [video capture list](docs/VIDEO_CAPTURE.md)
- [Hackathon compliance](docs/HACKATHON_COMPLIANCE.md), including what was written outside Kiro

## License

[MIT](LICENSE)
