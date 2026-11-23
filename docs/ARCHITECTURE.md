# Architecture

```text
 designer ──► rulebook.md + grimoire.json
                    │
                    ▼
            ┌──── summon ────┐  one sealed cell per witch (coven/cell/README.md)
            ▼        ▼       ▼
        witch A   witch B  witch C     kiro-cli, three model families
            │        │       │         each writes READING.md, engine, tests
            └──── conformance ───┘     determinism, purity, liveness, schema, termination
                    │
                    ▼
               the Cauldron            lockstep trials in workers; no model calls
                    │                  fingerprint → cluster → shrink → count; coverage
                    ▼
              citation test            each witch in a split quotes its sentence (in its cell)
                    │
                    ▼
                 Hecate                in its own cell; never sees code; shuffled labels
                    │
        ┌───────────┴────────────┐
   witch-bug                 ambiguity / gap / contradiction / vocabulary gap
   fix request to one witch       question + readings + rewrites to the designer
                                   │
                         designer picks a reading
                                   │
                    Hecate writes the clause; diff goes to every witch
                                   │
                  replay the shortest case, then a full trial
```

## Parts

| Part | Where | What it does |
|---|---|---|
| Contract | `coven/src/contract.ts` | The interface every engine implements. It is copied into each cell. |
| Grimoire | `coven/src/grimoire-schema.ts` | The meta-schema for the shared nouns. It rejects any field where a rule could hide. |
| Summon | `coven/scripts/summon` | Creates the cells, runs `kiro-cli` in each, copies the engines back, deletes the cells. |
| Isolation guard | `coven/scripts/isolation.mjs` | A PreToolUse hook inside each cell. It fails closed and logs every block. Already built and tested. |
| Conformance | `coven/src/conformance` | Property tests an engine must pass before it can join a trial. |
| Cauldron | `coven/src/cauldron` | Lockstep trials, splits, clusters, shrinking, coverage, policies and scenarios. |
| Hecate runner | `coven/src/hecate` | Builds Hecate's cell, validates the verdict, and routes fix requests and questions. |
| UI kit | `coven/ui` | Shared React components and tokens (see `docs/DESIGN_SYSTEM.md`). |
| Tabletop | `apps/tabletop` | Card-game screens and the deck-order input generator. |
| Promo | `apps/promo` | Promotion screens, the cart generator, and money checks (price below cost, the loss limit). |

## Isolation

The product's single claim, that three model families read the same text independently, is only as good as its isolation. So every agent session runs in a cell: a fresh temporary Kiro workspace, outside the repo and the home folder, containing only the rulebook, the Grimoire, the contract and the agent's own folder. Four layers guard the cell's edge:

1. **Nothing else is in the cell.**
2. **The isolation guard** blocks tool calls that leave the cell, write outside the agent's folder, or use the web, MCP or sub-agents. It allows only a short list of shell programs.
3. **Kiro's command sandbox** blocks the network for every command. It doesn't limit file reads (D14).
4. **Node's permission model.** Witch code runs only through the cell's npm scripts, which let it read the cell and write only `engine/` (D14).

The guard's block log is copied to `reports/guard/`. It is evidence that isolation held, and it can make a demo moment.

Why not a shared workspace with deny rules? Deny rules filter what an agent asks for. A cell removes what it shouldn't find. See `docs/DECISIONS.md`, D3.

## Data

All trial output is JSON under each subject's `reports/`:

- `clusters/<id>.json`: the signature, the shortest replay with its seed, each witch's observation at the split, citations, and frequency.
- `verdicts/<id>.json`: Hecate's verdict, in the format in `.kiro/prompts/hecate.md`.
- `coverage.json`: citation counts per clause and per witch, with `rule` and `choice` kept separate.
- `history.json`: the agreement rate after each round of fixes.
- `guard/*.log`: the isolation guard's block logs.

The web apps read only these files. In gallery mode they ship with the site, and trials re-run in the visitor's browser from the stored engine bundles.

## Hosting

- **Gallery mode (default):** a static site on S3 and CloudFront, or on Amplify Hosting. Engines summoned ahead of time are bundled with esbuild, and trials run in Web Workers. A watchdog ends any worker that reports no progress for 2 seconds. Running it costs us nothing per judge.
- **Live mode (cut on Nov 23, D12; returns only if the build is ahead):** a Lambda function calls Bedrock (Converse API) behind an access code, with a rate limit per code and an AWS Budgets alarm. Generated engines still run only in the browser.

## Where Kiro does the work

| Kiro feature | Job in this product |
|---|---|
| Custom agents | Three witches pinned to three model families, and Hecate. |
| Hooks | The isolation guard (PreToolUse, inline in each cell agent). Others are created during the build: run the coven-core tests after each spec task, and queue a rulebook diff when an agent edits `rulebook.md`. |
| Specs and property-based testing | coven-core, tabletop and promo are built from specs, with properties linked to requirements. Each witch also writes its own reading of the rules (`READING.md`). |
| Requirements Analysis | Run on the coven-core spec before design. It is also the closest existing analogue to the product, which makes for a good write-up angle. |
| Steering | `product`, `tech` and `structure` always load; `coven` and `design` load only for matching files. The cell agents get no project steering at all. |
| Headless CLI and sandbox | Every summon, citation test and Hecate run. |
| Powers and MCP | Coven packaged as a power, with a Cauldron MCP server exposing run_trial, list_clusters, get_replay and coverage to the builder's own sessions. Never inside cells. |
| Workflows | Optional: chain a full benchmark run (summon, conformance, trial, Hecate) as one workflow. |
