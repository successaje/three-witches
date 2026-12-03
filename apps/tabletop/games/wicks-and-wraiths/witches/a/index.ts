import type { WitchEngine, Cited, PlayerId, Action, Observation, Config } from "../inputs/contract.ts";

// Types
type Suit = "amber" | "crimson" | "violet" | "green";
type Rank = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "wraith";

interface Card {
  suit: Suit;
  rank: Rank;
}

interface GameState {
  hands: Card[][]; // per seat
  lanes: Card[][]; // per seat
  path: Card[];
  bonfire: Card[];
  currentPlayer: PlayerId;
  phase: "main" | "bonus"; // main = normal turn, bonus = after matching color
  gameOver: boolean;
  finalTurnsRemaining: number | null; // null unless path depleted, then counts remaining players
}

interface Input {
  deck: Card[];
  dealer: PlayerId;
}

// Helper to create citations
function cite(clause: string, kind: "rule" | "choice" = "rule", note?: string): Cited<any>["cites"][0] {
  if (kind === "choice" && !note) {
    throw new Error("Choice citations require a note");
  }
  return kind === "rule" ? { clause, kind, note } : { clause, kind, note: note! };
}

// Helper to check if a card is a lantern
function isLantern(card: Card): boolean {
  return card.rank !== "wraith";
}

// Helper to get numeric value of a lantern rank
function rankValue(rank: Rank): number {
  if (rank === "wraith") return 0;
  return parseInt(rank, 10);
}

// Helper to get the last card of a lane
function laneEnd(lane: Card[]): Card | null {
  return lane.length > 0 ? lane[lane.length - 1] : null;
}

// Helper to deep clone state
function cloneState(state: GameState): GameState {
  return {
    hands: state.hands.map(h => [...h]),
    lanes: state.lanes.map(l => [...l]),
    path: [...state.path],
    bonfire: [...state.bonfire],
    currentPlayer: state.currentPlayer,
    phase: state.phase,
    gameOver: state.gameOver,
    finalTurnsRemaining: state.finalTurnsRemaining,
  };
}

// Helper to compare cards
function cardsEqual(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

const engine: WitchEngine<GameState> = {
  setup(config: Config, input: unknown): Cited<GameState> {
    const { deck, dealer } = input as Input;
    
    // {#c7} Deal cards starting with player after dealer, clockwise, 5 cards each
    const hands: Card[][] = [[], [], []];
    let cardIndex = 0;
    const firstPlayer = (dealer + 1) % 3;
    
    // Deal 5 cards to each player
    for (let round = 0; round < 5; round++) {
      for (let i = 0; i < 3; i++) {
        const seat = (firstPlayer + i) % 3;
        hands[seat].push(deck[cardIndex++]);
      }
    }
    
    // {#c8} Rest becomes the path
    const path = deck.slice(cardIndex);
    
    const state: GameState = {
      hands,
      lanes: [[], [], []],
      path,
      bonfire: [],
      currentPlayer: firstPlayer, // {#c9}
      phase: "main",
      gameOver: false,
      finalTurnsRemaining: null,
    };
    
    return {
      value: state,
      cites: [
        cite("c7", "rule"),
        cite("c8", "rule"),
        cite("c9", "rule"),
      ],
    };
  },

  toAct(state: GameState): PlayerId | null {
    return state.gameOver ? null : state.currentPlayer;
  },

  legal(state: GameState): Cited<Action[]> {
    const actions: Action[] = [];
    const cites: Cited<Action[]>["cites"] = [];
    
    if (state.gameOver) {
      return { value: [], cites: [] };
    }
    
    const hand = state.hands[state.currentPlayer];
    const lane = state.lanes[state.currentPlayer];
    const laneEndCard = laneEnd(lane);
    
    if (state.phase === "bonus") {
      // {#c16} {#c19} After matching color, may light one more or end turn
      cites.push(cite("c16", "rule"));
      cites.push(cite("c19", "rule"));
      
      // Can light lanterns that are higher than current lane end
      for (const card of hand) {
        if (isLantern(card) && laneEndCard && isLantern(laneEndCard)) {
          if (rankValue(card.rank) > rankValue(laneEndCard.rank)) {
            actions.push({ light: { card } });
          }
        }
      }
      
      // Can always end turn
      actions.push({ endTurn: {} });
    } else {
      // Main phase
      // {#c11} Light a lantern
      cites.push(cite("c11", "rule"));
      for (const card of hand) {
        if (isLantern(card)) {
          if (!laneEndCard) {
            // Empty lane, any lantern works
            actions.push({ light: { card } });
          } else if (isLantern(laneEndCard) && rankValue(card.rank) > rankValue(laneEndCard.rank)) {
            actions.push({ light: { card } });
          }
        }
      }
      
      // {#c12} {#c13} Send a wraith
      cites.push(cite("c12", "rule"));
      cites.push(cite("c13", "rule"));
      for (const card of hand) {
        if (card.rank === "wraith") {
          // Try each other player
          for (let target = 0; target < 3; target++) {
            if (target === state.currentPlayer) continue;
            
            const targetLaneEnd = laneEnd(state.lanes[target]);
            if (targetLaneEnd && isLantern(targetLaneEnd) && targetLaneEnd.suit === card.suit) {
              actions.push({ sendWraith: { card, target } });
            }
          }
        }
      }
      
      // {#c14} Feed the bonfire
      cites.push(cite("c14", "rule"));
      for (const card of hand) {
        actions.push({ feed: { card } });
      }
      
      // {#c15} If no actions available, turn ends
      if (actions.length === 0) {
        cites.push(cite("c15", "rule"));
        actions.push({ endTurn: {} });
      }
    }
    
    // Remove duplicates by JSON comparison
    const unique = actions.filter((a, i, arr) => 
      arr.findIndex(b => JSON.stringify(b) === JSON.stringify(a)) === i
    );
    
    return { value: unique, cites };
  },

  apply(state: GameState, action: Action): Cited<GameState> {
    const newState = cloneState(state);
    const cites: Cited<GameState>["cites"] = [];
    
    // {#c10} At start of turn (main phase only), draw from path
    if (newState.phase === "main" && newState.path.length > 0) {
      cites.push(cite("c10", "rule"));
      const drawn = newState.path.shift()!;
      newState.hands[newState.currentPlayer].push(drawn);
    }
    
    const hand = newState.hands[newState.currentPlayer];
    
    if ("endTurn" in action) {
      // End turn - advance to next player
      cites.push(cite("c9", "rule"));
      
      if (newState.phase === "bonus") {
        // {#c19} Ending bonus phase
        cites.push(cite("c19", "rule"));
      }
      
      newState.phase = "main";
      
      // Check game end conditions before advancing player
      // {#c21} Seven lanterns in any lane
      for (const lane of newState.lanes) {
        if (lane.filter(isLantern).length >= 7) {
          cites.push(cite("c21", "rule"));
          cites.push(cite("c21", "choice", "Interpreted 'seven lanterns' as >= 7"));
          newState.gameOver = true;
          return { value: newState, cites };
        }
      }
      
      // {#c22} Path depletion end game
      if (newState.finalTurnsRemaining !== null) {
        newState.finalTurnsRemaining--;
        if (newState.finalTurnsRemaining === 0) {
          cites.push(cite("c22", "rule"));
          newState.gameOver = true;
          return { value: newState, cites };
        }
      } else if (newState.path.length === 0) {
        // Path just ran out, give other players one more turn each
        cites.push(cite("c22", "rule"));
        cites.push(cite("c22", "choice", "Other players take turns clockwise after the player who drew the last card"));
        newState.finalTurnsRemaining = 2; // Two other players get one turn each
      }
      
      newState.currentPlayer = (newState.currentPlayer + 1) % 3;
      
    } else if ("light" in action) {
      // {#c11} Light a lantern
      cites.push(cite("c11", "rule"));
      
      const { card } = action.light as { card: Card };
      const cardIndex = hand.findIndex(c => cardsEqual(c, card));
      
      if (cardIndex === -1) {
        throw new Error("Card not in hand");
      }
      
      hand.splice(cardIndex, 1);
      const lane = newState.lanes[newState.currentPlayer];
      const laneEndCard = laneEnd(lane);
      lane.push(card);
      
      // {#c16} Check for matching color bonus (only in main phase)
      if (newState.phase === "main" && laneEndCard && isLantern(laneEndCard) && card.suit === laneEndCard.suit) {
        cites.push(cite("c16", "rule"));
        cites.push(cite("c17", "rule")); // Not first lantern
        newState.phase = "bonus";
      } else if (newState.phase === "bonus") {
        // {#c18} Bonus lantern never earns another bonus
        cites.push(cite("c18", "rule"));
        newState.phase = "main";
        
        // Check game end and advance player
        for (const l of newState.lanes) {
          if (l.filter(isLantern).length >= 7) {
            cites.push(cite("c21", "rule"));
            newState.gameOver = true;
            return { value: newState, cites };
          }
        }
        
        if (newState.finalTurnsRemaining !== null) {
          newState.finalTurnsRemaining--;
          if (newState.finalTurnsRemaining === 0) {
            cites.push(cite("c22", "rule"));
            newState.gameOver = true;
            return { value: newState, cites };
          }
        } else if (newState.path.length === 0) {
          cites.push(cite("c22", "rule"));
          newState.finalTurnsRemaining = 2;
        }
        
        newState.currentPlayer = (newState.currentPlayer + 1) % 3;
      } else {
        // Main phase, no bonus triggered
        newState.phase = "main";
        
        // Check game end and advance player  
        for (const l of newState.lanes) {
          if (l.filter(isLantern).length >= 7) {
            cites.push(cite("c21", "rule"));
            newState.gameOver = true;
            return { value: newState, cites };
          }
        }
        
        if (newState.finalTurnsRemaining !== null) {
          newState.finalTurnsRemaining--;
          if (newState.finalTurnsRemaining === 0) {
            cites.push(cite("c22", "rule"));
            newState.gameOver = true;
            return { value: newState, cites };
          }
        } else if (newState.path.length === 0) {
          cites.push(cite("c22", "rule"));
          newState.finalTurnsRemaining = 2;
        }
        
        newState.currentPlayer = (newState.currentPlayer + 1) % 3;
      }
      
    } else if ("sendWraith" in action) {
      // {#c12} Send wraith
      cites.push(cite("c12", "rule"));
      
      const { card, target } = action.sendWraith as { card: Card; target: PlayerId };
      
      const cardIndex = hand.findIndex(c => cardsEqual(c, card));
      if (cardIndex === -1) {
        throw new Error("Card not in hand");
      }
      
      hand.splice(cardIndex, 1);
      
      const targetLane = newState.lanes[target];
      const targetEnd = targetLane.pop()!; // Remove the blown-out lantern
      
      // Both go to bonfire
      newState.bonfire.push(targetEnd);
      newState.bonfire.push(card);
      
      newState.phase = "main";
      
      // Check game end and advance player
      for (const l of newState.lanes) {
        if (l.filter(isLantern).length >= 7) {
          cites.push(cite("c21", "rule"));
          newState.gameOver = true;
          return { value: newState, cites };
        }
      }
      
      if (newState.finalTurnsRemaining !== null) {
        newState.finalTurnsRemaining--;
        if (newState.finalTurnsRemaining === 0) {
          cites.push(cite("c22", "rule"));
          newState.gameOver = true;
          return { value: newState, cites };
        }
      } else if (newState.path.length === 0) {
        cites.push(cite("c22", "rule"));
        newState.finalTurnsRemaining = 2;
      }
      
      newState.currentPlayer = (newState.currentPlayer + 1) % 3;
      
    } else if ("feed" in action) {
      // {#c14} Feed the bonfire
      cites.push(cite("c14", "rule"));
      
      const { card } = action.feed as { card: Card };
      const cardIndex = hand.findIndex(c => cardsEqual(c, card));
      
      if (cardIndex === -1) {
        throw new Error("Card not in hand");
      }
      
      hand.splice(cardIndex, 1);
      newState.bonfire.push(card);
      newState.phase = "main";
      
      // Check game end and advance player
      for (const l of newState.lanes) {
        if (l.filter(isLantern).length >= 7) {
          cites.push(cite("c21", "rule"));
          newState.gameOver = true;
          return { value: newState, cites };
        }
      }
      
      if (newState.finalTurnsRemaining !== null) {
        newState.finalTurnsRemaining--;
        if (newState.finalTurnsRemaining === 0) {
          cites.push(cite("c22", "rule"));
          newState.gameOver = true;
          return { value: newState, cites };
        }
      } else if (newState.path.length === 0) {
        cites.push(cite("c22", "rule"));
        newState.finalTurnsRemaining = 2;
      }
      
      newState.currentPlayer = (newState.currentPlayer + 1) % 3;
    }
    
    return { value: newState, cites };
  },

  observe(state: GameState): Observation {
    return {
      hand: state.hands,
      lane: state.lanes,
      path: state.path,
      bonfire: state.bonfire,
      currentPlayer: state.currentPlayer,
      phase: state.phase,
      gameOver: state.gameOver,
      finalTurnsRemaining: state.finalTurnsRemaining,
    };
  },

  scores(state: GameState): Record<PlayerId, number> {
    const scores: Record<PlayerId, number> = {};
    
    if (!state.gameOver) {
      // {#c23} No scoring during the game
      for (let seat = 0; seat < 3; seat++) {
        scores[seat] = 0;
      }
      return scores;
    }
    
    for (let seat = 0; seat < 3; seat++) {
      let score = 0;
      
      // {#c24} Add up lantern numbers in lane
      for (const card of state.lanes[seat]) {
        if (isLantern(card)) {
          score += rankValue(card.rank);
        }
      }
      
      // {#c25} Wraiths in hand cost 5 points each
      for (const card of state.hands[seat]) {
        if (card.rank === "wraith") {
          score -= 5;
        }
      }
      
      scores[seat] = score;
    }
    
    return scores;
  },
};

export default engine;
