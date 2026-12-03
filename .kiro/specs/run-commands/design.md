# Design: Run Commands

## Architecture

```
pnpm coven summon|trial <args>
  ↓
coven/src/cli.ts (dispatcher)
  ↓
├─ summon → coven/src/summon-command.ts
│            uses coven/src/summon/index.ts
│            writes reports/summons/*.log
│
└─ trial → coven/src/trial-command.ts
            uses coven/src/inputs.ts
            uses coven/src/conformance/index.ts
            uses coven/src/cauldron/index.ts
            writes reports/trials/*.json
```

## Components

### coven/src/inputs.ts

Deterministic input generator. Given a validated Grimoire and an integer seed, returns one Input matching the Grimoire's `inputs` schema.

**Key design decisions:**

- Implements a simple seeded PRNG (xorshift32) for determinism, no `Math.random`.
- Recursively handles input shapes: `orderingOf` (Fisher-Yates shuffle), `oneOf` (pick one seat), `perSeat` (array of values), `listOf` (array of items), scalars, and component references.
- For cards decks, `orderingOf: "deck"` produces a full deck order: `[{suit, rank}, ...]`.
- Defaults: `perSeat` uses the `default` value from the Grimoire if present, else 0.

### coven/src/summon-command.ts

Runs the `summon` command. For each witch (a, b, c):

1. Check subject lock with `assertSubjectLock`.
2. Create cell with `createCell` (witch role, `reSummon: false` for first summon).
3. Run `disableInheritedResources`.
4. Run `runKiroInCell` with `SUMMON_MESSAGES.firstSummon`, 40-minute timeout.
5. Copy back with `copyBackAndDeleteCell`, writing guard logs to `reports/guard/`.
6. Write stdout+stderr to `reports/summons/<subject>-<letter>-<timestamp>.log`.

Witches run in parallel with `Promise.all`.

### coven/src/trial-command.ts

Runs the `trial` command:

1. Parse `--games N` (default 1000).
2. Load `grimoire.json` and validate it.
3. Dynamically import the three engines from `<subjectPath>/witches/<letter>/index.ts`.
4. Run `runConformance` on each engine with 10 generated inputs.
5. Filter to engines that pass all checks. If fewer than two, exit with error.
6. Generate N inputs with seeds 1..N using `inputs.ts`.
7. Run `runCauldron` with the passing engines, inputs, and `shrink: true`.
8. Write `reports/trials/<subject>-<timestamp>.json`.
9. Print summary: games, divergences, agreement %, clusters ranked by frequency.

### coven/src/cli.ts

Dispatcher. Parses `process.argv`, routes to `summon-command.ts` or `trial-command.ts`, exits with appropriate codes.

## Data Formats

### reports/trials/<subject>-<timestamp>.json

```json
{
  "date": "2026-11-24T10:30:00Z",
  "subject": "apps/tabletop/games/hex",
  "engines": ["a", "b", "c"],
  "totalGames": 1000,
  "gamesDiverged": 42,
  "agreementRate": 0.958,
  "clusters": [
    {
      "id": "c1-abcd1234",
      "signature": {
        "kind": "observation",
        "splitPattern": "A vs BC",
        "actionType": "play",
        "clauseIds": ["c12", "c18"]
      },
      "shortestReplay": {
        "seed": 42,
        "input": {...},
        "steps": [...]
      },
      "frequency": 0.023,
      "totalGames": 1000,
      "observations": {...},
      "citations": {...}
    }
  ],
  "coverage": {
    "clauses": {
      "c1": { "a": 1000, "b": 1000, "c": 1000 },
      "c2": { "a": 42, "b": 42, "c": 0 }
    }
  }
}
```

## Error Handling

- **Subject lock violation:** Print the active subject and the requested one, exit 1.
- **Conformance failures:** Print which engines failed which checks, include reason.
- **Missing engines:** If `<subjectPath>/witches/<letter>/index.ts` doesn't exist, treat as failed summon.
- **Invalid Grimoire:** Print zod validation error, exit 1.
- **Fewer than 2 passing engines:** Print "Need at least 2 engines, only N passed", exit 1.
