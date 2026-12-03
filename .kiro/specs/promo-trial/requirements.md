# Requirements: Promo Trial

## Overview

Enable the Promo app to run end-to-end trials on store promotions, finding both ambiguities in promotion text and exploits where the final total is below cost.

## Context

- Promo stores have `promotions.md` and `catalog.csv` instead of `rulebook.md`
- Each cart is one "game" that progresses from setup (empty cart) to final total
- Engines calculate subtotal → apply promotions → return final total
- A cart with `total < cost` is a margin finding (money lost)

## Requirements

1. **Fix summon for Promo stores**
   - `createCell` must handle stores with `promotions.md` + `catalog.csv` instead of `rulebook.md`
   - Don't crash when `rulebook.md` doesn't exist
   - Copy Promo input files when they exist

2. **Cart input generator**
   - Deterministic: same seed → same cart
   - No `Math.random` calls
   - Produces carts with 1-4 line items, qty 1-6 per item
   - Zero to two promo codes from the Grimoire's `code` component
   - Random `firstOrder` boolean
   - Skus must come from `catalog.csv`

3. **Domain-specific input generator selection**
   - Trial command detects the input generator from the subject folder structure
   - If `<subject>/../../src/carts.ts` exports a generator, use it
   - Otherwise fall back to `coven/src/inputs.ts`

4. **Margin finding detection**
   - For each game, compute `cost = sum(catalog unit_cost × qty)` for all cart lines
   - Read each engine's final `total` counter (integer cents)
   - A margin finding is any cart where `total < cost`
   - If all three engines agree on the losing total: **exploit**
   - If engines disagree on the total: **ambiguity**
   - Report as `marginFindings` in the trial output, sorted by dollar exposure (cost - total)
   - Keep only the smallest cart per distinct finding kind

5. **Reorg logs**
   - Write guard and audit logs to `<repo-root>/reports/guard/`
   - Write summon logs to `<repo-root>/reports/summons/`
   - Find repo root from the coven package location, not cwd
   - Only `*.log` files in `reports/guard/` are gitignored

## Success criteria

- `pnpm coven summon apps/promo/stores/demo` completes without crash
- `pnpm coven trial apps/promo/stores/demo --games 100` runs and produces a report
- Margin findings are computed and reported correctly
- Tests pass
