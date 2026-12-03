# Tasks: Promo Trial

## Task 1: Fix createCell for Promo stores
- [ ] Read coven/src/summon/index.ts
- [ ] Change rulebook.md copy to conditional (only if file exists)
- [ ] Ensure promotions.md and catalog.csv are copied when present
- [ ] Add test case for promo structure in summon/index.test.ts
- [ ] Verify test passes

## Task 2: Implement cart generator
- [ ] Create apps/promo/src/carts.ts
- [ ] Export SeededRng or reuse from coven/src/inputs.ts
- [ ] Implement generateCartInput(grimoire, catalogRows, seed)
  - [ ] Parse catalog rows from CSV
  - [ ] Generate 1-4 cart items with random skus and qty 1-6
  - [ ] Generate 0-2 codes from grimoire
  - [ ] Generate random firstOrder boolean
- [ ] Add carts.test.ts
  - [ ] Test determinism (same seed → same output)
  - [ ] Test output matches grimoire.inputs shape
  - [ ] Test all skus are from catalog
  - [ ] Test qty in range 1-6
  - [ ] Test codes from grimoire

## Task 3: Add input generator discovery to trial command
- [ ] Read trial-command.ts
- [ ] Implement generator discovery logic
  - [ ] Check for <subject>/../../src/carts.ts
  - [ ] Import and wrap it if found
  - [ ] Fall back to coven/src/inputs.ts
- [ ] For promo generator, load and parse catalog.csv
- [ ] Update input generation loop to use discovered generator

## Task 4: Implement margin check
- [ ] Create coven/src/cauldron/margin-check.ts
- [ ] Implement MarginFinding interface
- [ ] Implement checkMargins function
  - [ ] Run each engine to completion for each input
  - [ ] Extract final total from engine state/observation
  - [ ] Compute cost from catalog
  - [ ] Classify: exploit vs ambiguity
  - [ ] Keep smallest cart per finding
- [ ] Add margin-check.test.ts
- [ ] Export from cauldron/index.ts
- [ ] Integrate into trial-command.ts result
- [ ] Add marginFindings to report JSON

## Task 5: Reorganize log paths
- [ ] Read summon-command.ts
- [ ] Find repo root from coven package location
- [ ] Change guardPath to <repo>/reports/guard/
- [ ] Change summonsPath to <repo>/reports/summons/
- [ ] Verify .gitignore covers reports/guard/*.log

## Task 6: Run tests
- [ ] Run `pnpm test` in coven workspace
- [ ] Fix any failures
- [ ] Verify all tests pass
