# Tabletop

Checks a card-game rulebook for sentences that can be read two ways, before blind playtests or a crowdfunding campaign. Built on [Coven](../../coven/).

**Status:** not built yet. Kiro builds it from the `tabletop` spec (seed in [docs/PRODUCT_REQUIREMENTS.md](../../docs/PRODUCT_REQUIREMENTS.md)).

## What's here now

- `games/hearts/grimoire.json`: the draft Hearts Grimoire, the nouns only.
- `games/wicks-and-wraiths/`: an original three-player lantern game, with its rulebook and Grimoire. It is the benchmark's third text.
- `scripts/reskin-hex.mjs`: builds `games/hex/` from `games/hearts/`. It swaps every Hearts name (suits, the queen of spades, "shoot the moon") and fails if any survives or if a sentence or clause ID changes. Run it with `pnpm reskin:hex`, and use `pnpm reskin:check` in CI.

The casual Hearts text, Hex and the Hearts answer key are committed together before the first trial, once the blind Hearts text is ready.
