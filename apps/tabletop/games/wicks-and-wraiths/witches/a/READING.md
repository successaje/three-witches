# Reading of Wicks and Wraiths

This document records my interpretation of each clause in the rulebook and any choices I made where the text was ambiguous.

## Clause-by-clause interpretation

### {#c1} - Deck composition colors
"There are 44 cards in four colours: amber, crimson, violet and green."

**Interpretation:** The deck contains exactly 44 cards divided among four suits (colors). The Grimoire defines these suits as ["amber", "crimson", "violet", "green"].

**Open points:** None.

---

### {#c2} - Cards per color
"Each colour has ten lanterns, numbered 1 to 10, and one wraith."

**Interpretation:** Each of the four colors contains:
- 10 lantern cards with ranks "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"
- 1 wraith card with rank "wraith"

This gives 11 cards per color × 4 colors = 44 cards total.

**Open points:** None.

---

### {#c3} - Lane structure
"Each player builds a row of lanterns in front of them, called their lane. Cards in a lane stay face up, in the order they were played, and the last card played is the end of the lane."

**Interpretation:** Each player has a lane (ordered zone per seat). Cards are added to the end. The "end of the lane" is the most recently added card.

**Open points:** 
- **Choice:** "row of lanterns" suggests only lanterns go in lanes, but {#c12} shows wraiths can be "played onto" a lane. I interpret that wraiths briefly touch the lane to trigger their effect but don't stay there - they go to the bonfire along with the blown-out lantern.

---

### {#c4} - Drawing from path
"The path is the face-down pile you draw from. Cards are always drawn from the top."

**Interpretation:** The path is a face-down deck. Drawing always takes from the top (index 0 in the ordering).

**Open points:** None.

---

### {#c5} - Bonfire is permanent discard
"The bonfire is a face-up pile in the middle of the table. Cards that go on the bonfire are out of the game for good."

**Interpretation:** The bonfire is a discard pile. Cards placed there never return to play.

**Open points:** None.

---

### {#c6} - Random dealer selection
"Choose a dealer at random."

**Interpretation:** The dealer is selected randomly and provided via the input (grimoire specifies `dealer: { oneOf: "seat" }`).

**Open points:** None.

---

### {#c7} - Dealing cards
"The dealer shuffles the deck and deals one card at a time, clockwise, starting with the player after the dealer, until every player has five cards."

**Interpretation:** Starting with seat (dealer + 1) % 3, deal one card at a time clockwise until each player has 5 cards. With 3 players, that's 15 cards dealt total.

The dealing order for dealer = 0 would be:
- Cards 0-4: seats 1, 2, 0, 1, 2
- Cards 5-9: seats 0, 1, 2, 0, 1
- Cards 10-14: seats 2, 0, 1, 2, 0

**Open points:**
- **Choice:** "The dealer shuffles" - since the input provides the deck ordering, I interpret this as already-shuffled. The dealing algorithm distributes cards from the ordered input.

---

### {#c8} - Forming the path
"The rest of the deck, in the same order, becomes the path."

**Interpretation:** After dealing 15 cards, the remaining 29 cards form the path in their original order from the input.

**Open points:** None.

---

### {#c9} - Turn order
"The player after the dealer, going clockwise, takes the first turn. Turns then go clockwise around the table."

**Interpretation:** First player is (dealer + 1) % 3. After each turn, the next player is (current + 1) % 3.

**Open points:** None.

---

### {#c10} - Drawing at turn start
"At the start of your turn, draw the top card of the path. If the path is empty, skip this step."

**Interpretation:** Before taking an action, draw from the path if it's not empty. This happens automatically in `apply`.

**Open points:** 
- **Choice:** Whether the draw is an action the player takes. Per conventions, only Grimoire action shapes are actions. Drawing is automatic in `apply`.

---

### {#c11} - Lighting a lantern
"Put a lantern from your hand at the end of your lane. Its number must be higher than the number of the lantern currently at the end of your lane. If your lane is empty, any lantern can start it."

**Interpretation:** A light action is legal if:
1. The card is a lantern (rank is "1" through "10")
2. The lane is empty OR the card's rank number > the last card's rank number

**Open points:**
- **Choice:** How to compare rank numbers. I parse string ranks "1"-"10" as integers for comparison.
- **Choice:** Can you light a lantern if your lane ends with a wraith? The text says "the lantern at the end" implying only lanterns matter. But {#c3} and my reading of {#c12} suggest wraiths don't stay in lanes. So this shouldn't arise.

---

### {#c12} - Sending a wraith
"Play a wraith from your hand onto another player's lane. If the lantern at the end of that lane is the wraith's colour, the wraith blows it out: put both the lantern and the wraith on the bonfire."

**Interpretation:** A sendWraith action requires:
1. The card is a wraith
2. The target is another player (not yourself)
3. The target's lane ends with a lantern of the wraith's color

If legal, both the wraith and the target's last lantern go to the bonfire.

**Open points:**
- **Choice:** "another player's lane" - does this mean a different player than the current player? I interpret yes.
- **Choice:** What if the target lane is empty? {#c13} says you can't send to a lane ending in a different color, which implies you can't send to an empty lane (no matching lantern).

---

### {#c13} - Wraith color matching requirement
"You can't send a wraith to a lane that ends in a lantern of a different colour."

**Interpretation:** This reinforces {#c12} - the wraith's suit must match the target lane's last lantern's suit.

**Open points:**
- **Choice:** Combined with {#c12}, I interpret that you can only send a wraith to a lane that (a) is non-empty and (b) ends with a lantern of the wraith's color.

---

### {#c14} - Feed the bonfire
"Put any one card from your hand on the bonfire."

**Interpretation:** You can discard any card (lantern or wraith) from your hand to the bonfire.

**Open points:** None.

---

### {#c15} - Forced pass when no actions available
"If you can't do any of these, your turn ends."

**Interpretation:** If no light, sendWraith, or feed actions are legal, the turn ends immediately.

**Open points:**
- **Choice:** How to model this. Per conventions, I offer an `endTurn` action only when the player could choose to end their turn. When forced to pass, I offer only an `endTurn` action to advance the turn.

---

### {#c16} - Matching color bonus
"When you light a lantern of the same colour as the lantern it was placed after, you may light one more lantern from your hand straight away. It follows the usual rule: its number must be higher than the lantern now at the end of your lane."

**Interpretation:** After lighting a lantern, if it matches the color of the previous lantern in the lane, the player may light one more lantern following the ascending rule.

**Open points:**
- **Choice:** The state after lighting needs to track that we're in a "bonus" phase where the player can choose to light one more or end their turn.

---

### {#c17} - First lantern doesn't earn bonus
"The first lantern in an empty lane is not placed after anything, so it never earns an extra lantern."

**Interpretation:** Lighting into an empty lane never triggers the matching color bonus.

**Open points:** None.

---

### {#c18} - No chaining bonuses
"An extra lantern never earns another extra lantern, even if it matches too."

**Interpretation:** Only the first lantern of a turn can trigger a bonus. The bonus lantern cannot trigger another bonus.

**Open points:** None.

---

### {#c19} - Bonus is optional
"If you have a lantern you could light this way, you choose whether to light it or end your turn."

**Interpretation:** When in the bonus phase, the player can choose to light an eligible lantern or end their turn.

**Open points:**
- **Choice:** How to model this. I'll offer both legal light actions (for the bonus) and an `endTurn` action.

---

### {#c20} - No hand limit
"There is no limit to how many cards you can hold."

**Interpretation:** Hand size is unlimited.

**Open points:** None.

---

### {#c21} - Seven lanterns ends game
"The game ends straight away if, at the end of any player's turn, any lane holds seven lanterns."

**Interpretation:** After a player's turn completes, check all lanes. If any lane has 7 or more lanterns, the game ends.

**Open points:**
- **Choice:** "at the end of any player's turn" - does this include bonus lanterns? I interpret yes - check after all parts of the turn including bonus.
- **Choice:** "seven lanterns" - exactly 7 or at least 7? I interpret "holds seven lanterns" as >= 7.

---

### {#c22} - Path depletion end game
"Otherwise, the game ends when the path runs out. The player who draws the last card finishes their turn, then every other player takes one more turn, and then the game is over."

**Interpretation:** When the path becomes empty after a draw, that player finishes their turn, then each other player gets one final turn.

**Open points:**
- **Choice:** "every other player takes one more turn" - in what order? I interpret this as continuing clockwise from the player who drew the last card, until all other players have had their final turn.
- **Choice:** Does the player who drew the last card count as having taken their "final turn"? I interpret yes - they finish their turn, then the other 2 players each get one more turn.

---

### {#c23} - Scoring timing
"Nobody scores during the game. All scoring happens once the game is over."

**Interpretation:** Scores are calculated only when the game ends, not during play.

**Open points:**
- **Choice:** The `scores()` method is called at every step per the contract. I'll return 0 for all players until the game ends, then calculate final scores.

---

### {#c24} - Scoring lanterns
"Add up the numbers on the lanterns in your lane."

**Interpretation:** Sum the numeric values of all lantern cards in your lane. Parse "1" through "10" as integers.

**Open points:** None.

---

### {#c25} - Wraith penalty and hand value
"Each wraith still in your hand costs you 5 points. Lanterns left in your hand are worth nothing."

**Interpretation:** 
- For each wraith in hand at game end: -5 points
- Lanterns in hand: 0 points (don't add to score)

**Open points:** None.

---

### {#c26} - Win condition
"The player with the highest score wins."

**Interpretation:** The player with the highest final score wins.

**Open points:**
- **Choice:** How to represent winners. The `scores()` method returns scores; determining winners happens outside the engine.

---

### {#c27} - Tiebreakers
"If players tie, the one with more lanterns in their lane wins. If they are still tied, they share the win."

**Interpretation:** 
1. First tiebreaker: most lanterns in lane
2. Second tiebreaker: shared win

**Open points:**
- **Choice:** Since the engine only returns scores, not winners, I'll document this but won't implement winner determination in the engine itself.

---

## Summary of key choices

1. **Wraiths in lanes:** Wraiths are played "onto" a lane but immediately go to the bonfire with the blown-out lantern. They don't remain in lanes.

2. **Action modeling:** Only Grimoire actions are player actions. Drawing is automatic in `apply`, not a player action.

3. **Bonus light phase:** After lighting a matching-color lantern, the player enters a bonus phase where they can light one more lantern or end their turn. Modeled as offering both legal light actions and `endTurn`.

4. **Forced pass:** When no actions are legal except passing, offer only `endTurn`.

5. **Game end after path depletes:** The player who draws the last card finishes their turn, then the next 2 players (clockwise) each get exactly one more turn.

6. **Seven lanterns:** Interpreted as "7 or more" lanterns in a lane.

7. **Scoring timing:** Return 0 for all players during play, calculate final scores only when game is over.

8. **Turn structure:** Each turn consists of: (1) auto-draw if path non-empty, (2) one main action (light/sendWraith/feed/endTurn if forced), (3) possibly a bonus light or endTurn if the main action was a matching-color light.
