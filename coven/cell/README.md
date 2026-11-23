# Cells

A cell is a throwaway Kiro workspace that holds only what one agent is allowed to see. Every witch and every Hecate session runs in its own cell. The rest of the repo, including other witches' engines, other games, reports, docs and the benchmark answer key, simply isn't there.

This file is the contract for the summon script. Kiro builds that script; it has to follow this layout exactly, because the agent profiles, the isolation guard and the prompts all assume it.

## Why cells

The product's claim is that three model families read the same text independently. If a witch can see another witch's code, the Hearts text while working on Hex, or the answer key, its findings are worthless. Hooks and permission rules in a shared workspace can only filter what an agent asks for. A cell removes everything it shouldn't see, then three more layers guard the edge:

1. **The cell itself.** It's created with `mkdtemp` under the system temp folder, never inside the repo or the home folder.
2. **The isolation guard** (`.kiro/guard/isolation.mjs`, a PreToolUse hook in each profile). It blocks any tool call that reaches outside the cell, writes outside the agent's own folder, uses the web, MCP or sub-agents, or runs a shell program that isn't on its list. It fails closed and logs every block to `.kiro/guard.log`. It also writes one line per tool call, allowed or blocked, to `.kiro/audit.log`: the tool, the decision, and the command or the paths named, never file contents.
3. **Kiro's command sandbox** (`.kiro/settings/sandbox.json`, plus `--sandbox` on the command line). It blocks the network for every command the agent runs. It does **not** limit file reads. Day 1 (Nov 23) showed that a sandboxed script could list the home folder and read a sibling cell, despite the profile's `fs_read` deny rules.
4. **Node's permission model.** Code the agent writes runs only through the cell's own npm scripts: `npm test`, and `npm run node -- engine/<file>`. Both start node with `--permission --allow-fs-read=. --allow-fs-write=./engine`, so that code can read the cell and write only `engine/`. The guard blocks plain `node`, `NODE_*` and `npm_*` variables, extra npm options, and `sed`, `rg` and `jq`, whose scripts could read or write files the guard can't see. The agent can't edit `package.json`. Tests run with `--test-isolation=none`, because the permission model forbids the child processes the test runner otherwise starts.

## Layout

```text
<tmp>/coven-cell-<letter>-<random>/     Hecate: coven-cell-h-<random>
├── .kiro/
│   ├── agents/witch-<letter>.json       from .kiro/agents/ in the repo
│   ├── prompts/witch.md                 from .kiro/prompts/ (Hecate: hecate.md)
│   ├── guard/isolation.mjs              from coven/scripts/isolation.mjs
│   ├── settings/sandbox.json            from coven/cell/sandbox.json
│   └── coven-cell.json                  written last; see below
├── inputs/                              read-only for the agent
│   ├── rulebook.md                      Promo: promotions.md and catalog.csv
│   ├── grimoire.json
│   ├── contract.ts                      from coven/src/contract.ts
│   └── scenario-schema.json             Hecate cells only, from coven/src
├── engine/                              witch cells only; the witch's only writable folder
├── cluster/                             Hecate cells only: cluster.json, answers.json
├── out/                                 Hecate cells only; Hecate's only writable folder
└── package.json                         from coven/cell/package.json (witch cells)
```

`coven-cell.json` is the marker the guard looks for. With no marker the guard blocks every call, so a witch profile started any other way can't do anything.

```json
{ "role": "witch", "letter": "a", "subject": "apps/tabletop/games/hex", "createdAt": "2026-11-21T10:00:00Z" }
```

`role` is `witch` or `hecate`. The other fields are for logs only.

## Summon steps

1. Make sure no other subject's cells exist. Cells for one subject (one game or one store) may run in parallel; cells for two subjects must not, so a Hex witch can never find a Hearts cell next to it.
2. Create the cell with `mkdtemp(join(tmpdir(), "coven-cell-<letter>-"))`.
3. Copy in the files above. For a re-summon after a rulebook change, copy the witch's previous `witches/<letter>/` folder from the repo into `engine/` first.
4. In the cell, run `kiro-cli settings --workspace chat.disableInheritingDefaultResources true`, so global steering and skills from the user's machine don't reach the agent. (Verify the key on Day 1 with `kiro-cli settings list`.) Global hooks in `~/.kiro/hooks/` are a separate risk: Kiro CLI V3 loads them in every workspace, cells included. `pnpm day1` lists any it finds.
5. Start the agent with the cell as the working directory and a time limit:
   `kiro-cli chat --v3 --no-interactive --sandbox --trust-all-tools --trust-workspace --agent witch-<letter> "<message>"`
   The profile pins the model. `--sandbox` makes the run fail rather than start without the sandbox. In CLI 3.5.0 it's a hidden flag: it doesn't appear in `kiro-cli chat --help`, but the CLI accepts it. `--trust-all-tools` is needed because inside a cell the guard and the sandbox are the boundary, and tool prompts would only stall a headless run. `--trust-workspace` is needed because, since CLI 3.x, a folder's agents and hooks load only once the folder is trusted. A headless run can't answer that prompt, and without the hook there's no guard. The flag trusts the cell for this one launch only, and the summon script made the cell, so that's safe.
   Remove `NODE_TEST_CONTEXT` from the environment you pass to `kiro-cli`. If the summon runs inside a `node --test` process, that variable reaches the witch's `npm test`, which then skips every file and still exits 0.
6. Copy `engine/` back to `witches/<letter>/` in the repo, and `.kiro/guard.log` and `.kiro/audit.log` to `reports/guard/<letter>-<timestamp>.guard.log` and `.audit.log`.
7. Delete the cell.

## Messages the summon script sends

Keep these exact, so every witch gets the same instruction.

**First summon**

> Build your engine for the rulebook in inputs/. Follow your instructions: write engine/READING.md first, then the engine and tests, and finish when npm test passes.

**Rulebook changed** (followed by the unified diff of `rulebook.md` only)

> The rulebook changed. Here is the diff. Update engine/READING.md first, then the engine and tests, and finish when npm test passes.

**Citation test** (one per witch in a split, in its existing engine cell)

> At the state below it was {player}'s turn and your engine {allowed|refused} this action: {action}. Quote the rulebook sentence, with its clause ID, that decides this. If no sentence decides it, say it was your choice and why. Answer only; don't change any files.
> {observation as JSON}

**Fix request** (to one witch, after Hecate classes a cluster as a witch bug)

> Your engine contradicts this rule: "{sentence}" {#{clause}}. {request} Fix the engine to follow it without changing any other behaviour, and finish when npm test passes.

Hecate's messages are in `.kiro/prompts/hecate.md`.
