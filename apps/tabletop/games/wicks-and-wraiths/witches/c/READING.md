# READING.md - My Interpretation of the Rulebook

## Clause-by-Clause Analysis

### What's in the deck (c1-c2)

- **c1**: "There are 44 cards in four colours: amber, crimson, violet and green."
  - Interpretation: The deck has exactly 44 cards total.
  - **Choice**: How to order suits within the deck - no specification, treat as any order.

- **c2**: "Each colour has ten lanterns, numbered 1 to 10, and one wraith."
  - Interpretation: 10 lantern cards per suit (ranks 1-10), 1 wraith per suit. Total: 4 × 11 = 44 cards.

### The table (c3-c5)

- **c3**: "Each player builds a row of lanterns in front of them, called their lane. Cards in a lane stay face up, in the order they were played, and the last card played is the end of the lane."
  - Interpretation: Lane is an ordered list, last element is "end of the lane".
  - **Choice**: How to represent "face up" - not relevant for engine state since we track all cards.

- **c4**: "The path is the face-down pile you draw from. Cards are always drawn from the top."
  - Interpretation: Path is an ordered list, drawing takes from index 0.

- **c5**: "The bonfire is a face-up pile in the middle of the table. Cards that go on the bonfire are out of the game for good."
  - Interpretation: Bonfire is an ordered list, cards removed from play.

### Setting up (c6-c9)

- **c6**: "Choose a dealer at random."
  - Interpretation: Dealer is chosen randomly via setup input.

- **c7**: "The dealer shuffles the deck and deals one card at a time, clockwise, starting with the player after the dealer, until every player has five cards."
  - Interpretation: Deals 5 cards to each player (15 total), in clockwise order starting from dealer's right (next seat).

- **c8**: "The rest of the deck, in the same order, becomes the path."
  - Interpretation: Remaining 29 cards form the path in dealing order (first dealt was from top, so remaining are after those).

- **c9**: "The player after the dealer, going clockwise, takes the first turn. Turns then go clockwise around the table."
  - Interpretation: First player is dealer's right (seat + 1 mod 3), then clockwise.

### Your turn (c10-c15)

- **c10**: "At the start of your turn, draw the top card of the path. If the path is empty, skip this step."
  - Interpretation: Draw one card from path if path.length > 0. Add to player's hand.

- **c11**: "Light a lantern. Put a lantern from your hand at the end of your lane. Its number must be higher than the number of the lantern currently at the end of your lane. If your lane is empty, any lantern can start it."
  - Interpretation: Valid light action requires: (a) card is a lantern (rank 1-10), (b) if lane not empty, lantern.number > lane[-1].number.

- **c12**: "Send a wraith. Play a wraith from your hand onto another player's lane. If the lantern at the end of that lane is the wraith's colour, the wraith blows it out: put both the lantern and the wraith on the bonfire."
  - Interpretation: Valid sendWraith: (a) card is wraith, (b) target lane's last card has same suit as wraith. Effect: remove last lantern from target lane and the wraith, add both to bonfire.

- **c13**: "You can't send a wraith to a lane that ends in a lantern of a different colour."
  - Interpretation: Enforces c12's constraint - only same-colour lanes are valid targets.

- **c14**: "Feed the bonfire. Put any one card from your hand on the bonfire."
  - Interpretation: Valid feed action - any card from hand to bonfire.

- **c15**: "If you can't do any of these, your turn ends."
  - Interpretation: If no legal actions (light, sendWraith, feed), player must end turn (but actually no action is needed - turn just ends).

### Matching colours (c16-c19)

- **c16**: "When you light a lantern of the same colour as the lantern it was placed after, you may light one more lantern from your hand straight away. It follows the usual rule: its number must be higher than the lantern now at the end of your lane."
  - Interpretation: After a successful light, check if colour matches previous lantern. If yes, player gets optional extra immediate action to light again.

- **c17**: "The first lantern in an empty lane is not placed after anything, so it never earns an extra lantern."
  - Interpretation: First lantern (lane was empty before) doesn't trigger extra lantern.

- **c18**: "An extra lantern never earns another extra lantern, even if it matches too."
  - Interpretation: Only one extra lantern per turn, regardless of colour matches.

- **c19**: "If you have a lantern you could light this way, you choose whether to light it or end your turn."
  - Interpretation: After matching colour, player can choose extra lantern or end turn. This is an explicit choice point.

### No hand limit (c20)

- **c20**: "There is no limit to how many cards you can hold."
  - Interpretation: Hand can hold any number of cards.

### Ending the game (c21-c22)

- **c21**: "The game ends straight away if, at the end of any player's turn, any lane holds seven lanterns."
  - Interpretation: Check after each turn ends. If any lane.length >= 7, game over.

- **c22**: "Otherwise, the game ends when the path runs out. The player who draws the last card finishes their turn, then every other player takes one more turn, and then the game is over."
  - Interpretation: Game ends when path is empty AND last player finished their turn AND all other players had one more turn. Need to track: was the last card drawn? If so, current player finishes, then we cycle through other players once.

### Scoring (c23-c27)

- **c23**: "Nobody scores during the game. All scoring happens once the game is over."
  - Interpretation: scores() returns current scores (probably all zeros during game), but final scoring only at game end.

- **c24**: "Add up the numbers on the lanterns in your lane."
  - Interpretation: Score = sum of lantern ranks in lane.

- **c25**: "Each wraith still in your hand costs you 5 points. Lanterns left in your hand are worth nothing."
  - Interpretation: Final score = sum(lane lanterns) - 5 * count(wraiths in hand).

- **c26**: "The player with the highest score wins."
  - Interpretation: Compare scores.

- **c27**: "If players tie, the one with more lanterns in their lane wins. If they are still tied, they share the win."
  - Interpretation: Tiebreaker1 = lane.length, Tiebreaker2 = shared win.

---

## Points the Text Leaves Open (Choices)

1. **Dealer choice**: c6 says "choose at random" - this arrives via setup input, so no choice needed in engine.

2. **Action ordering for legal**: When multiple actions are legal, the order doesn't matter for the engine, but the harness compares sorted JSON strings.

3. **Path empty detection**: When does "path runs out" trigger? After a draw attempt when path is empty, or when path becomes empty after the draw? The text says "The player who draws the last card finishes their turn" - so we need to track if the last card was drawn. **Choice**: Track `lastCardDrawn` boolean - when a player draws and path becomes empty, set this flag. The current player finishes, then remaining players get one turn each.

4. **7 lanterns mid-turn**: Does the game end immediately when 7th lantern is placed, or at end of turn? Text says "at the end of any player's turn". So we check after the turn fully ends (including any extra lantern).

5. **Extra lantern timing**: When player gets extra lantern (c16), can they choose to end turn instead? Yes (c19). But what if they have no valid extra lantern - does turn end automatically? **Choice**: Yes, if they can't legally light an extra lantern, turn ends.

6. **Wraith targeting self**: Can you send a wraith to your own lane? Text says "another player's lane" in c12, so no. **Choice**: Exclude self from valid targets.

7. **Empty lane wraith target**: Can you send a wraith to an empty lane? Text says "the lantern at the end of that lane" - if lane is empty, there's no lantern. **Choice**: Cannot send wraith to empty lane.

8. **Scoring during game**: What should scores() return during the game? Text says "Nobody scores during the game" (c23). **Choice**: Return current lane sums (not final scores) during game, or return zeros. I'll return lane sums as "current standing" but not final scores.

9. **Game over detection order**: Check for 7 lanterns first, then path-empty-end-sequence. **Choice**: Check 7 lanterns at end of every turn, then check if we're in the end-sequence.

---

## Implementation Notes

- 3 seats numbered 0, 1, 2 (clockwise)
- Dealer's seat comes from input (random)
- First player = (dealer + 1) % 3
- Clockwise order: (seat + 1) % 3

### State Structure
```typescript
interface GameState {
  hands: Map<PlayerId, Card[]>;
  lanes: Map<PlayerId, Card[]>;
  path: Card[];
  bonfire: Card[];
  currentPlayer: PlayerId;
  dealer: PlayerId;
  lastCardDrawn: boolean;  // true if last draw emptied the path
  turnInEndSequence: number;  // 0 = normal play, 1+ = counting extra turns
  gameOver: boolean;
  winner: PlayerId[] | null;
}
```

### Card Representation
```typescript
interface Card {
  suit: "amber" | "crimson" | "violet" | "green";
  rank: "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "wraith";
}
```