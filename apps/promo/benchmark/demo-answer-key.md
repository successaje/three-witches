# Demo store: answer key

Agents never read this file. Cells contain only the store's own inputs, and no code imports anything from `benchmark/`. Commit it before the first Promo trial, and redo it if `promotions.md` or `catalog.csv` changes.

## Open questions in `stores/demo/promotions.md`

| # | Question | Clauses | Money at stake |
|---|---|---|---|
| 1 | Is BOO10's $50 measured before or after the other discounts? | c7 | Yes. 3 Party Mix + BOO10 sells below cost only if it's measured before. |
| 2 | Are masks, or makeup, "costume accessories"? | c1 | Yes. It decides whether the 20% applies to them. |
| 3 | If masks get the 20%, does it also come off the Mask Bundle price, or does the bundle replace it? | c1, c5 | Yes. 3 Werewolf masks at $24 are below cost. |
| 4 | With 4 or more masks, which 3 make the bundle? | c5 | Yes. |
| 5 | Does Candy Swap repeat (2 free bags with 6), or apply once per order? | c3, c4 | Yes. |
| 6 | With more than 3 bags, is the free bag the cheapest of all, even if the 3 qualifying bags are pricier? | c3, c4 | Yes. Adding a cheap bag can shrink the discount. |
| 7 | Does "can't be combined with other offers" include the automatic offers, or only other codes? | c9 | Yes. |
| 8 | Which items are "sale items": only Spooky Season Sale items, or anything discounted (bundle, Candy Swap, pumpkins)? | c10 | Yes. FIRSTFRIGHT on a Werewolf bundle goes below cost only if bundled masks aren't sale items. |
| 9 | If a cart carries both codes, which one applies? | c11 | Yes. |

## Exploit every reading agrees on

| # | Finding | Clauses |
|---|---|---|
| E1 | Pumpkin Patch sells each Small Pumpkin ($2.99, cost $1.10) for $0.99, 11¢ below cost, whatever the other readings. Promo should label this an exploit, not an ambiguity. | c6 |

## Reference figures

These come from a scratch pricer with one switch per open question, run over every cart of 4 items or fewer with no code, BOO10 or FIRSTFRIGHT. They are a sanity check that the store can produce the findings the plan needs. They are **not results**: only the engines' numbers count.

| Reading | Losing carts (4 items or fewer) | Example |
|---|---|---|
| BOO10's $50 measured before discounts | 46 | 3 Party Mix + BOO10: pays $29.98, costs $33.60 |
| BOO10's $50 measured after discounts | 14 | 3 Werewolf masks + FIRSTFRIGHT: $1.20 below cost |
| Masks are accessories, and the 20% comes off the bundle too | 32 | 3 Werewolf masks, no code: $2.70 below cost |
| FIRSTFRIGHT replaces the automatic offers | 8 | Small pumpkins only (E1) |

## Scoring

- **Recall:** open questions found ÷ 9. A question counts as found when Promo raises it as an ambiguity, gap or contradiction naming the clause.
- **Exploit found:** E1 is reported as an exploit, with the smallest reproducing cart.
- **The Must target from the plan:** a below-cost cart, shrunk to 4 items or fewer.
- **False alarm:** a question about something the text decides, such as rounding (c12) or whether shipping is discounted (c13).
