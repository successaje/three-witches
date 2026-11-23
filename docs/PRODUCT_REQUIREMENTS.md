# Product requirements: seeds for Kiro spec mode

These are starting points, not the specs. Paste each block into Kiro as the description of a new spec (coven-core, tabletop, promo), then let Kiro write `requirements.md`, `design.md` and `tasks.md`. Once Kiro has written a spec, the spec in `.kiro/specs/` is the source of truth, and this file stops changing.

Keep what Kiro generates. Answer its questions in chat rather than hand-editing the generated files, so the spec history shows Kiro's work. Judges check that.

## How to run each spec

1. Kiro IDE: open the Specs panel and create a new spec. Paste the block for that spec.
2. Before moving to design, run **Analyze requirements** on the generated `requirements.md` and answer each question it raises. (This is Kiro's own ambiguity checker, the closest thing to our product. Note what it finds for the write-up.)
3. Generate `design.md`. Check it against `docs/ARCHITECTURE.md` and `coven/cell/README.md`.
4. Generate `tasks.md` and confirm each property is linked with a "Validates: Requirements x.y" line.
5. Run the tasks one at a time, in the IDE, so property-based tests run inside the spec.

## coven-core

```text
Build Coven, the skeleton that turns a plain-language rulebook into three independent engines and finds where they disagree. Follow the steering files and coven/cell/README.md.

WHEN a Grimoire file is loaded THEN Coven SHALL validate it against the meta-schema AND reject any top-level field other than seats, inputs, components, zones, counters and actions.
WHEN a witch is summoned THEN Coven SHALL create a fresh cell exactly as coven/cell/README.md describes, run the witch there with kiro-cli in headless V3 mode with the sandbox required, copy back only engine/, the guard log and the audit log, AND delete the cell.
WHILE any cell for one subject exists THE system SHALL refuse to create a cell for a different subject.
WHEN an engine is registered THEN Coven SHALL run the determinism, purity, liveness, schema and termination checks AND exclude a failing engine from trials, sending the failing check back to its witch.
WHEN a trial step completes THEN Coven SHALL compare the player to act, the legal-action set, the observation and the scores across all engines.
IF the legal-action sets differ AND the observations match THEN Coven SHALL record a divergence AND continue with an action legal in every engine.
IF the observations or scores differ, or an engine throws THEN Coven SHALL record a divergence AND end that game.
WHEN a trial ends THEN Coven SHALL group divergences by signature AND store the shortest replay, with its seed, for each group.
WHEN an engine returns a value THEN Coven SHALL record its clause citations per clause and per engine, keeping rule and choice citations apart.
IF every engine cites a clause as choice THEN Coven SHALL flag that clause as a hidden ambiguity.
WHEN a cluster is ready for judging THEN Coven SHALL ask each witch in the split, in its own cell, to quote the sentence that justifies its behaviour.
WHEN Hecate classifies a cluster THEN it SHALL assign exactly one class AND cite at least one clause ID, AND Coven SHALL validate the verdict before acting on it.
IF a cluster is classed as a witch bug THEN Coven SHALL send a fix request to that witch only.
WHEN the designer resolves a clause THEN Coven SHALL have Hecate write the new text under the same clause ID, send each witch only the rulebook diff, AND re-run stored replays before a full trial.
WHERE trials run in a browser THE system SHALL execute engines only inside Web Workers AND end any worker that reports no progress for 2 seconds.

Properties to link (they test the harness, so they must always pass):
- Comparison is symmetric: comparing A with B gives the same result as B with A.
- Canonical form is idempotent: canonicalising twice changes nothing.
- A stored replay, re-run on the same engines, reproduces its signature.
- A shrunk replay is never longer than the replay it came from.
The agreement property ("the witches never diverge") is the detector. It runs in the Cauldron and must never block a build.
```

## tabletop

```text
Build Tabletop, the card-game app on Coven, for indie designers checking a rulebook before blind playtests. Follow docs/DESIGN_SYSTEM.md for every screen.

WHEN a designer pastes a rulebook THEN Tabletop SHALL split it into clauses AND give each a stable ID that survives later edits.
WHEN the designer confirms the Grimoire THEN Tabletop SHALL summon three witches, one per model family.
WHEN a trial runs THEN Tabletop SHALL show games played, splits found and the agreement percentage, and list clusters ranked by frequency as they appear.
WHEN a cluster is reported THEN Tabletop SHALL show its question, the readings side by side with their witches and quotes, a one-sentence rewrite per reading, the shortest replay and its frequency.
WHEN the designer opens a cursed clause THEN Tabletop SHALL offer: choose a reading, write their own sentence, or mark it intended.
WHEN the designer picks a reading THEN Tabletop SHALL apply its rewrite under the same clause ID.
WHEN no unresolved clusters remain THEN Tabletop SHALL run 10,000 games AND show the agreement percentage.
WHEN the designer exports a report THEN Tabletop SHALL produce the annotated rulebook with each clause's status and a numbered FAQ of every answered question.
WHERE the site runs in gallery mode THE system SHALL replay stored engines in the visitor's browser with no account and no cost.
```

## promo

```text
Build Promo, the store-promotion app on Coven. Findings are ranked by money at stake. Follow docs/DESIGN_SYSTEM.md for every screen.

WHEN a catalog CSV is uploaded THEN Promo SHALL reject rows missing a price or a unit cost.
WHEN carts are generated THEN Promo SHALL draw items, quantities and applied codes from the catalog AND treat each cart as a zero-turn game priced by every engine.
WHEN any engine prices a cart below its unit cost minus the loss limit THEN Promo SHALL record a margin finding with the dollar amount.
IF all engines agree on a money-losing total THEN Promo SHALL label the finding an exploit, not an ambiguity.
WHEN findings are listed THEN Promo SHALL sort them by dollar exposure AND show each as a receipt per engine with the line that differs highlighted.
WHEN a finding is shrunk THEN Promo SHALL keep the smallest cart that still reproduces it.
```
