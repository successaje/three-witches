# Reading of Wicks and Wraiths Rulebook

This document records my interpretation of each clause, and notes where the text left me to decide.

---

## {#c1} "There are 44 cards in four colours: amber, crimson, violet and green."

**Interpretation:** The deck has exactly 44 cards, divided into 4 suits (colours): amber, crimson, violet, green.

**Open points:** None.

---

## {#c2} "Each colour has ten lanterns, numbered 1 to 10, and one wraith."

**Interpretation:** Each of the 4 colours contains 10 lantern cards (ranks 1-10) plus 1 wraith card. Total per colour: 11 cards. Total deck: 44 cards (4 × 11).

**Open points:** None.

---

## {#c3} "Each player builds a row of lanterns in front of them, called their lane. Cards in a lane stay face up, in the order they were played, and the last card played is the end of the lane."

**Interpretation:** Each player has a lane (ordered zone). Cards are added to the end. The "end" is the most recently played card.

**Open points:** 
- The clause says "row of lanterns" but wraiths can also go to lanes per {#c12}. I interpret this as: lanes hold cards, not just lanterns. The wraith and lantern both go to bonfire immediately when a wraith successfully blows out a lantern, so the lane only ever contains lanterns in normal play.

---

## {#c4} "The path is the face-down pile you draw from. Cards are always drawn from the top."

**Interpretation:** The path is an ordered deck. Drawing takes from the front (top) of the deck.

**Open points:** 
- The Grimoire says `orderingOf: "deck"` for the input. Per the modelling conventions, an ordering input lists cards "from the top of the deck down." So index 0 is the top card.

---

## {#c5} "The bonfire is a face-up pile in the middle of the table. Cards that go on the bonfire are out of the game for good."

**Interpretation:** The bonfire is a discard pile. Cards placed there never return to play.

**Open points:** None.

---

## {#c6} "Choose a dealer at random."

**Interpretation:** The dealer is randomly selected from among the 3 players.

**Open points:** 
- The Grimoire specifies `dealer: { oneOf: "seat" }` as an input. The random choice is provided via setup input, not computed by the engine.

---

## {#c7} "The dealer shuffles the deck and deals one card at a time, clockwise, starting with the player after the dealer, until every player has five cards."

**Interpretation:** Deal order: start with the player clockwise from the dealer (seat (dealer+1) mod 3 in clockwise numbering). Deal one card at a time to each player in clockwise order. Each player ends up with 5 cards. Total dealt: 15 cards.

**Open points:**
- The Grimoire says the input is `deck: { orderingOf: "deck" }`. I interpret this as: the input provides the full deck ordering after shuffle. I deal from the top (index 0) of this ordering, following the deck-ordering convention.
- Dealing "one card at a time, clockwise" means: card 0 goes to player after dealer, card 1 to next player, card 2 to next player (wrapping), card 3 back to first player, etc.
- The phrase "shuffles the deck" is flavor since the shuffled order is provided as input.

---

## {#c8} "The rest of the deck, in the same order, becomes the path."

**Interpretation:** After dealing 15 cards, the remaining 29 cards become the path, preserving their order.

**Open points:**
- Since dealing consumed cards 0-14 from the deck ordering, cards 15-43 become the path (card 15 at the top).

---

## {#c9} "The player after the dealer, going clockwise, takes the first turn. Turns then go clockwise around the table."

**Interpretation:** First player is seat (dealer+1) mod 3. Turn order proceeds clockwise: 0 → 1 → 2 → 0 → ...

**Open points:** None.

---

## {#c10} "At the start of your turn, draw the top card of the path. If the path is empty, skip this step."

**Interpretation:** Before taking any action, the current player draws one card from the path (if available).

**Open points:**
- This is not a player action. It happens automatically in `apply` at the start of a turn, before the player chooses their action.
- When the path runs out during setup (impossible with standard deck), there would be nothing to draw.
- Choice: I track whether the path was empty when the last card was drawn, to determine the endgame condition in {#c22}.

---

## {#c11} "Light a lantern. Put a lantern from your hand at the end of your lane. Its number must be higher than the number of the lantern currently at the end of your lane. If your lane is empty, any lantern can start it."

**Interpretation:** This is the "light" action. Requirements:
- Card must be a lantern (rank 1-10, not wraith).
- If lane is empty: any lantern can be played.
- If lane is non-empty: the lantern's number must be greater than the number on the lantern at the end of the lane.
- The card goes to the end of the player's own lane.

**Open points:**
- The clause doesn't mention colour. A lantern of any colour can be played as long as the number is higher. Colour only matters for the bonus in {#c16}.

---

## {#c12} "Send a wraith. Play a wraith from your hand onto another player's lane. If the lantern at the end of that lane is the wraith's colour, the wraith blows it out: put both the lantern and the wraith on the bonfire."

**Interpretation:** This is the "sendWraith" action. Requirements:
- Card must be a wraith.
- Target must be another player (not yourself).
- If the target lane's end card is a lantern of the wraith's colour: both that lantern and the wraith go to bonfire.
- If the target lane's end card is a lantern of a different colour: prohibited by {#c13}.

**Open points:**
- What if the target lane is empty? {#c13} says "You can't send a wraith to a lane that ends in a lantern of a different colour." An empty lane doesn't end in a lantern at all. I interpret this as: you cannot send a wraith to an empty lane, because there's no lantern to blow out, and the rules don't provide for a wraith staying on an empty lane.

---

## {#c13} "You can't send a wraith to a lane that ends in a lantern of a different colour."

**Interpretation:** A wraith can only target a lane whose end card is a lantern of the same colour as the wraith.

**Open points:**
- Combined with {#c12}, this means: a wraith can only be sent if it would successfully blow out a lantern. The action is prohibited if it would fail.
- This implies you cannot send a wraith to an empty lane, or to a lane where the end card is a lantern of a different colour.

---

## {#c14} "Feed the bonfire. Put any one card from your hand on the bonfire."

**Interpretation:** This is the "feed" action. Any card (lantern or wraith) from your hand can be placed on the bonfire.

**Open points:** None.

---

## {#c15} "If you can't do any of these, your turn ends."

**Interpretation:** If a player has no legal actions (no cards in hand, or no valid plays), their turn ends automatically.

**Open points:**
- The Grimoire defines an `endTurn` action. This is used when the player has the option to end their turn (specifically for the bonus lantern situation in {#c19}).
- When a player has no legal actions at all, `legal` returns empty and `toAct` advances to the next player (or ends the game).
- But per {#c19}, the `endTurn` action is only offered when the player has a choice about whether to continue.

---

## {#c16} "When you light a lantern of the same colour as the lantern it was placed after, you may light one more lantern from your hand straight away. It follows the usual rule: its number must be higher than the lantern now at the end of your lane."

**Interpretation:** Bonus lantern rule. When you play a lantern that matches the colour of the previous lantern in your lane, you get the option to play one more lantern immediately (following the same number rule).

**Open points:**
- "You may light one more lantern" — this is optional. The player can choose to end their turn instead ({#c19}).
- "The lantern it was placed after" — this is the lantern that was at the end of the lane before this play.
- "Straight away" — this happens before the turn ends, as part of the same turn.

---

## {#c17} "The first lantern in an empty lane is not placed after anything, so it never earns an extra lantern."

**Interpretation:** If your lane was empty when you played a lantern, there is no "previous" lantern to match colours with, so no bonus.

**Open points:** None.

---

## {#c18} "An extra lantern never earns another extra lantern, even if it matches too."

**Interpretation:** The bonus lantern does not trigger another bonus, even if it also matches the colour of the lantern it was placed after.

**Open points:** None.

---

## {#c19} "If you have a lantern you could light this way, you choose whether to light it or end your turn."

**Interpretation:** When the bonus lantern condition is met, the player has a choice: play the bonus lantern (using "light" action) or end their turn (using "endTurn" action).

**Open points:**
- The `endTurn` action is only offered when the player has earned a bonus lantern opportunity. It is not offered at other times because normally a player must take exactly one action.
- What if the player earned a bonus but has no valid lantern to play? The clause says "If you have a lantern you could light this way" — if there's no valid lantern, the condition isn't met, and the turn ends without offering the choice.
- I interpret this as: after a colour match, check if the player has any lantern in hand that could legally be played (higher number than current end). If yes, offer both "light" (with valid lanterns) and "endTurn". If no, the turn ends automatically.

---

## {#c20} "There is no limit to how many cards you can hold."

**Interpretation:** Hand size is unlimited.

**Open points:** None.

---

## {#c21} "The game ends straight away if, at the end of any player's turn, any lane holds seven lanterns."

**Interpretation:** Endgame condition 1: if any player's lane has 7 lanterns at the end of a turn, the game ends immediately.

**Open points:**
- "Straight away" means before the next player's turn begins.
- "At the end of any player's turn" — this is checked after the turn ends, including after any bonus lantern plays.
- This is a "during play" condition that could trigger before the path is empty.

---

## {#c22} "Otherwise, the game ends when the path runs out. The player who draws the last card finishes their turn, then every other player takes one more turn, and then the game is over."

**Interpretation:** Endgame condition 2: when the path is depleted.
- The player who draws the last card completes their turn.
- Then each other player (in turn order) takes exactly one more turn.
- After all players have had their final turn, the game ends.

**Open points:**
- "When the path runs out" — I track when the last card is drawn. The path could become empty during setup (impossible with standard deck) or during any player's draw step.
- "The player who draws the last card finishes their turn" — this player is known; they get a full turn.
- "Every other player takes one more turn" — this means 2 more turns for a 3-player game (the other 2 players).
- Turn order: starting from the player after the one who drew the last card, continue clockwise until everyone has had one turn.
- Choice: I need to track game phase: "normal", "finalRound", or "ended". In "finalRound", I track which players have had their final turn.

---

## {#c23} "Nobody scores during the game. All scoring happens once the game is over."

**Interpretation:** Scores are only calculated at the end. During play, scores are 0.

**Open points:**
- The `scores` method returns 0 during play, and calculated scores after game end.

---

## {#c24} "Add up the numbers on the lanterns in your lane."

**Interpretation:** Score component 1: sum of lantern numbers in each player's lane.

**Open points:** None.

---

## {#c25} "Each wraith still in your hand costs you 5 points. Lanterns left in your hand are worth nothing."

**Interpretation:** Score component 2: -5 points per wraith in hand. Lanterns in hand: 0 points.

**Open points:** None.

---

## {#26} "The player with the highest score wins."

**Interpretation:** Winner determination: highest score wins.

**Open points:** None.

---

## {#c27} "If players tie, the one with more lanterns in their lane wins. If they are still tied, they share the win."

**Interpretation:** Tiebreaker 1: more lanterns in lane wins. Tiebreaker 2: shared win.

**Open points:**
- This is for determining a winner at game end. The engine doesn't need to determine a winner during play.
- "More lanterns" means count of lanterns (not wraiths, which wouldn't be in lanes anyway).

---

## Summary of Choices

1. **Empty lane + wraith:** You cannot send a wraith to an empty lane. {#c12} and {#c13} together imply a wraith can only target a lane where it would blow out a lantern.

2. **Bonus lantern with no valid play:** If a player matches colours but has no lantern that can legally follow, the turn ends automatically without offering `endTurn`.

3. **Game phase tracking:** I track `phase: "normal" | "finalRound" | "ended"` and `finalTurnsRemaining: Set<PlayerId>` for endgame.

4. **EndTurn action:** Only offered when the player has earned a bonus lantern opportunity and has at least one valid lantern to play.

5. **Wraith target:** Player cannot send a wraith to themselves (must be "another player's lane" per {#c12}).

---

## Action Shapes

Per the Grimoire:
- `light`: `{ card: { suit: string, rank: string } }` — play a lantern to your lane
- `sendWraith`: `{ card: { suit: string, rank: string }, target: number }` — send wraith to another player
- `feed`: `{ card: { suit: string, rank: string } }` — discard a card to bonfire
- `endTurn`: `{}` — end turn (only offered during bonus lantern opportunity)

---

## State Structure

```
{
  phase: "normal" | "finalRound" | "ended",
  currentPlayer: number,         // seat whose turn it is
  dealer: number,                 // who dealt
  hands: Card[][],               // per-seat hands (unordered)
  lanes: Card[][],               // per-seat lanes (ordered, last = end)
  path: Card[],                  // ordered, index 0 = top
  bonfire: Card[],               // ordered
  lastCardDrawn: boolean,        // has the last card been drawn?
  finalTurnsTaken: boolean[],    // in finalRound, who has taken their final turn
  bonusLanternEarned: boolean,   // after a colour match, does player have bonus?
  lanternsInLane: number[],      // count of lanterns per lane (for endgame check)
}
```
