# Decisions

Newest first. Each entry says what was decided, why, and what would change it.

## D6. The blind Hearts text replaces the drafted one (Nov 19)

The first casual Hearts text was drafted by someone who had already seen Pagat's list of open questions, so it wasn't blind. It also settled 7 of the 9 open questions. A person who hasn't seen the list will write the benchmark text instead. The draft, the Hex output made from it, and its answer key stay out of git history. That way the committed history shows only the blind text, committed before any trial.

## D5. Witch engines are dependency-free erasable TypeScript (Nov 19)

Cells have no `node_modules`. A symlinked `node_modules` would point outside the cell, and installing packages needs network access. Node 24 runs erasable TypeScript directly, and `node:test` covers the witches' self-play tests. The harness runs the fast-check conformance properties in the repo, not in the cell.

## D4. The isolation guard fails closed (Nov 19)

Kiro lets a tool call through when a PreToolUse hook exits with any code other than 2. So every error path in `coven/scripts/isolation.mjs` exits 2, including malformed input, a missing cell marker and unknown tools. The guard allows a fixed list of shell programs rather than blocking a list of dangerous ones.

## D3. Every agent session runs in a sealed cell (Nov 19)

**Decision:** witches and Hecate run in fresh temporary Kiro workspaces outside the repo (see `coven/cell/README.md`), not in the repo with deny rules.

**Why:**
- Custom agents inherit every workspace steering file by default, so product context would reach the witches. Under the old plan that included the fact that Hex is a reskinned Hearts.
- Workspace hooks also run in the builder's own sessions.
- Permission rules can't be scoped to one game per run.
- A cell removes the material instead of filtering requests for it.

**Cost:** summoning is a script around `kiro-cli` rather than a Kiro workflow with parallel steps. A workflow can still chain the benchmark run.

**Would change if:** Kiro adds per-session workspace scoping for custom agents.

## D2. Kiro writes the product code; Claude Code supports (Nov 19)

**Decision:** Kiro builds coven-core and both apps from specs. Claude Code (Anthropic) handles research, the design system, steering, agent and hook configuration, the isolation guard and the benchmark tooling, and reviews and tests what Kiro builds.

**Why:**
- The official rules require a project "built using Kiro" and allow disqualification for "insufficient use of Kiro".
- Kiro usage is also a fifth of the score.

What Claude Code wrote is listed in `docs/HACKATHON_COMPLIANCE.md`, so the write-up can disclose it.

## D1. Three Witches, entered in Skeleton Crew (Nov 19)

Chosen from a scan of the hackathon's criteria and of what Kiro's team values (its formal-methods and property-testing work). Coven is the skeleton. Tabletop and Promo are the two apps, which is what the category requires.
