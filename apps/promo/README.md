# Promo

Checks store promotion rules ("buy 2, get the cheapest free; can't combine with other offers") for ambiguity and money-losing exploits. Each cart is priced by three independent engines, and findings are ranked by dollar exposure. Built on [Coven](../../coven/).

**Status:** not built yet. Kiro builds it from the `promo` spec (seed in [docs/PRODUCT_REQUIREMENTS.md](../../docs/PRODUCT_REQUIREMENTS.md)).

## What's here now

- `stores/demo/`: Cobweb Corner, a Halloween shop. `catalog.csv` lists 22 products with price and unit cost; `promotions.md` has six October offers and the fine print; `grimoire.json` holds the nouns. Each cart is a zero-turn game: there are no actions, only a priced total.
- `benchmark/demo-answer-key.md`: the open questions in the offers and one exploit every reading agrees on. It is for humans only. Cells never contain it.
