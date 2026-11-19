---
inclusion: always
---

# Structure

```text
.kiro/
  agents/      witch-a, witch-b, witch-c, hecate (cell agents; they only work inside cells)
  prompts/     the system prompts those agents load
  steering/    this guidance
  specs/       Kiro specs: coven-core, tabletop, promo
coven/         the skeleton any domain reuses
  src/         contract.ts, grimoire schema, cauldron/ (trials), hecate/ (judging), policies
  ui/          shared React components and tokens.css
  cell/        cell template and its contract (README.md)
  scripts/     summon, isolation guard, conformance, and their tests
apps/
  tabletop/    card-game rulebooks: web app plus games/<name>/
  promo/       store promotions: web app plus stores/<name>/
docs/          vision, architecture, design system, decisions, progress
```

## A subject folder

Each game (`apps/tabletop/games/<name>/`) or store (`apps/promo/stores/<name>/`) has the same shape:

- `rulebook.md`, or `promotions.md` plus `catalog.csv`: the input text.
- `grimoire.json`: the nouns, confirmed by the designer.
- `witches/a|b|c/`: each witch's `READING.md`, engine and tests, copied out of its cell. Never edit these by hand.
- `reports/`: trial output as JSON (clusters, replays, coverage, verdicts, agreement history, guard logs). The web apps read only from here.

## Conventions

- **Clause IDs.** Every clause ends with `{#cN}`. IDs never change when text is reworded. A new clause takes the next unused number, and a deleted clause's number is never reused.
- **Witch labels.** In code and storage, witches are `a`, `b` and `c`. The UI shows them by model family. Hecate sees them as A, B and C, shuffled for each cluster.
- **Naming.** Use kebab-case for files and camelCase for TypeScript. Put tests next to their code as `*.test.ts`.
- **Reports.** Write JSON that a person can diff: stable key order and two-space indent. Store seeds with everything, so any finding can be reproduced exactly.
- **Benchmark.** `apps/tabletop/benchmark/` holds the answer key. Agents never read it, and code never imports it.
