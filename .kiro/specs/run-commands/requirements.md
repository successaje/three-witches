# Requirements: Run Commands

## Overview

Two CLI commands that run the Three Witches product end-to-end on a subject folder (a game or store).

## Functional Requirements

### REQ-1: Summon Command
**When** the user invokes `pnpm coven summon <subjectPath>`,
**the system shall** summon witches a, b, and c in parallel, each in its own isolated cell.

### REQ-2: Cell Isolation
**When** summoning witches,
**the system shall** enforce the cell contract in `coven/cell/README.md` exactly: creating cells with `mkdtemp`, copying inputs, disabling inherited resources, running with `--sandbox`, and copying back engines and guard logs.

### REQ-3: Summon Output
**When** a summon completes,
**the system shall** print each witch's exit status, timeout status, and whether `index.ts` exists, and save run logs to `reports/summons/<subject>-<letter>-<timestamp>.log`.

### REQ-4: Trial Command
**When** the user invokes `pnpm coven trial <subjectPath> --games N`,
**the system shall** load the three witch engines, run conformance checks, and execute N trials through passing engines.

### REQ-5: Conformance Gate
**When** running trials,
**if** fewer than two engines pass conformance,
**the system shall** stop with a clear message stating which engines failed.

### REQ-6: Trial Output
**When** a trial run completes,
**the system shall** write `reports/trials/<subject>-<timestamp>.json` containing the date, engines used, total games, divergences, clusters with their signatures and shortest replays, and clause coverage.

### REQ-7: Trial Summary
**When** a trial run completes,
**the system shall** print a summary showing total games, splits, agreement percentage, and clusters ranked by frequency.

### REQ-8: Input Generation
**When** generating inputs for trials,
**the system shall** produce deterministic inputs from integer seeds that match the validated Grimoire's `inputs` section, handling `orderingOf`, `oneOf`, `perSeat`, and `listOf` shapes.

## Non-Functional Requirements

### REQ-9: Determinism
**Where** inputs are generated from seeds,
**the system shall** produce identical inputs for identical seeds across runs.

### REQ-10: CLI Ergonomics
**When** the user runs either command,
**the system shall** use erasable TypeScript with no build step, invoked through `pnpm coven <command>`.
