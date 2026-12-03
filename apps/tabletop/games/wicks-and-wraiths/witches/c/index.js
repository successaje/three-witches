// Wicks and Wraiths - Game Engine
// Implements WitchEngine interface from contract.ts

/** @typedef {import("../inputs/contract.js").PlayerId} PlayerId */
/** @typedef {import("../inputs/contract.js").Action} Action */
/** @typedef {import("../inputs/contract.js").Observation} Observation */
/** @typedef {import("../inputs/contract.js").Input} Input */
/** @typedef {import("../inputs/contract.js").State} State */
/** @typedef {import("../inputs/contract.js").Config} Config */
/** @typedef {import("../inputs/contract.js").Cited} Cited */
/** @typedef {import("../inputs/contract.js").ClauseRef} ClauseRef */
/** @typedef {import("../inputs/contract.js").WitchEngine} WitchEngine */

// Types
/** @typedef {{ suit: "amber" | "crimson" | "violet" | "green"; rank: "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "wraith" }} Card */

/** @typedef {{
 *   hands: Record<PlayerId, Card[]>;
 *   lanes: Record<PlayerId, Card[]>;
 *   path: Card[];
 *   bonfire: Card[];
 *   currentPlayer: PlayerId;
 *   dealer: PlayerId;
 *   lastCardDrawn: boolean;
 *   turnsInEndSequence: number;
 *   gameOver: boolean;
 *   winner: PlayerId[] | null;
 *   extraLightPending: boolean;
 * }} GameState
 */

// Helper functions
/** @param {Card} card */
function isLantern(card) {
  return card.rank !== "wraith";
}

/** @param {Card} card */
function getLanternNumber(card) {
  return parseInt(card.rank, 10);
}

/** @param {Card} card */
function isWraith(card) {
  return card.rank === "wraith";
}

/** @param {PlayerId} seat */
function nextSeat(seat) {
  return (seat + 1) % 3;
}

/** @template T
 * @param {T} obj
 * @returns {T} */
function deepcopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/** @param {...ClauseRef} refs */
function cite(...refs) {
  return refs;
}

/** @param {string} clause
 * @param {string} [note] */
function rule(clause, note) {
  return { clause, kind: "rule", note };
}

// Engine implementation
/** @type {WitchEngine} */
const engine = {
  /** @param {Config} config
   * @param {Input} input
   * @returns {Cited<State>} */
  setup(config, input) {
    const inp = input;
    const deck = inp.deck;
    const dealer = inp.dealer;

    // Deal 5 cards to each player, clockwise from dealer's right
    /** @type {Record<PlayerId, Card[]>} */
    const hands = { 0: [], 1: [], 2: [] };
    let deckIndex = 0;

    // Deal 5 rounds
    for (let round = 0; round < 5; round++) {
      for (let i = 1; i <= 3; i++) {
        const seat = (dealer + i) % 3;
        hands[seat].push(deck[deckIndex]);
        deckIndex++;
      }
    }

    // Remaining cards become the path
    const path = deck.slice(deckIndex);

    // First player is the one after dealer
    const firstPlayer = nextSeat(dealer);

    /** @type {GameState} */
    const state = {
      hands,
      lanes: { 0: [], 1: [], 2: [] },
      path,
      bonfire: [],
      currentPlayer: firstPlayer,
      dealer,
      lastCardDrawn: false,
      turnsInEndSequence: 0,
      gameOver: false,
      winner: null,
      extraLightPending: false,
    };

    return { value: state, cites: cite(rule("c7"), rule("c8"), rule("c9")) };
  },

  /** @param {GameState} state
   * @returns {PlayerId | null} */
  toAct(state) {
    if (state.gameOver) {
      return null;
    }
    return state.currentPlayer;
  },

  /** @param {GameState} state
   * @returns {Cited<Action[]>} */
  legal(state) {
    const player = state.currentPlayer;
    const hand = state.hands[player];
    const lane = state.lanes[player];
    /** @type {Action[]} */
    const actions = [];

    // If extra light pending, only light or end turn
    if (state.extraLightPending) {
      const lastLantern = lane[lane.length - 1];
      
      for (const card of hand) {
        if (isLantern(card)) {
          // Must be higher than last lantern
          if (!lastLantern || getLanternNumber(card) > getLanternNumber(lastLantern)) {
            actions.push({ light: card });
          }
        }
      }
      
      // Can always end turn when extra light pending
      actions.push({ endTurn: {} });
      
      return { 
        value: actions.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), 
        cites: cite(rule("c19")) 
      };
    }

    // Normal turn actions

    // Light a lantern
    for (const card of hand) {
      if (isLantern(card)) {
        // If lane is empty, any lantern can start it
        // Otherwise, number must be higher
        if (lane.length === 0 || getLanternNumber(card) > getLanternNumber(lane[lane.length - 1])) {
          actions.push({ light: card });
        }
      }
    }

    // Send a wraith (to another player's lane)
    for (const card of hand) {
      if (isWraith(card)) {
        for (let target = 0; target < 3; target++) {
          if (target === player) continue; // Can't target self
          const targetLane = state.lanes[target];
          if (targetLane.length === 0) continue; // Can't target empty lane
          const lastCard = targetLane[targetLane.length - 1];
          if (lastCard.suit === card.suit) {
            actions.push({ sendWraith: { card, target } });
          }
        }
      }
    }

    // Feed the bonfire
    for (const card of hand) {
      actions.push({ feed: { card } });
    }

    // If no actions available, turn ends automatically (c15)
    // We still need to return a non-empty array, so add endTurn as fallback
    if (actions.length === 0) {
      actions.push({ endTurn: {} });
    }

    const sortedActions = actions.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return { 
      value: sortedActions, 
      cites: cite(rule("c11"), rule("c12"), rule("c13"), rule("c14"), rule("c15")) 
    };
  },

  /** @param {GameState} state
   * @param {Action} action
   * @returns {Cited<State>} */
  apply(state, action) {
    // Never mutate state
    let newState = deepcopy(state);
    let player = newState.currentPlayer;
    let hand = newState.hands[player];

    // Draw at start of turn (c10)
    if (newState.path.length > 0 && !newState.extraLightPending) {
      const drawnCard = newState.path.shift();
      newState.hands[player].push(drawnCard);
      
      // Check if this was the last card
      if (newState.path.length === 0) {
        newState.lastCardDrawn = true;
      }
    }

    // Handle extra light pending
    if (newState.extraLightPending) {
      if ("endTurn" in action) {
        // End turn after extra light opportunity
        newState.extraLightPending = false;
        newState.currentPlayer = nextSeat(player);
        
        // Check for end sequence
        if (newState.lastCardDrawn && newState.turnsInEndSequence === 0) {
          newState.turnsInEndSequence = 1;
        } else if (newState.lastCardDrawn && newState.turnsInEndSequence > 0) {
          newState.turnsInEndSequence++;
          if (newState.turnsInEndSequence >= 3) {
            newState.gameOver = true;
            newState.winner = calculateWinners(newState);
          }
        }
        
        checkSevenLanterns(newState);
        
        return { value: newState, cites: cite(rule("c19"), rule("c21"), rule("c22")) };
      }
      
      // Must be a light action
      const lightAction = action;
      const card = lightAction.light;
      
      // Remove from hand
      const cardIndex = hand.findIndex(c => c.suit === card.suit && c.rank === card.rank);
      hand.splice(cardIndex, 1);
      
      // Add to lane
      newState.lanes[player].push(card);
      
      // Extra light used, turn ends
      newState.extraLightPending = false;
      newState.currentPlayer = nextSeat(player);
      
      // Check for end sequence
      if (newState.lastCardDrawn && newState.turnsInEndSequence === 0) {
        newState.turnsInEndSequence = 1;
      } else if (newState.lastCardDrawn && newState.turnsInEndSequence > 0) {
        newState.turnsInEndSequence++;
        if (newState.turnsInEndSequence >= 3) {
          newState.gameOver = true;
          newState.winner = calculateWinners(newState);
        }
      }
      
      checkSevenLanterns(newState);
      
      return { value: newState, cites: cite(rule("c16"), rule("c18"), rule("c21"), rule("c22")) };
    }

    // Handle endTurn when not extra light (should not happen normally)
    if ("endTurn" in action) {
      newState.currentPlayer = nextSeat(player);
      
      if (newState.lastCardDrawn && newState.turnsInEndSequence === 0) {
        newState.turnsInEndSequence = 1;
      } else if (newState.lastCardDrawn && newState.turnsInEndSequence > 0) {
        newState.turnsInEndSequence++;
        if (newState.turnsInEndSequence >= 3) {
          newState.gameOver = true;
          newState.winner = calculateWinners(newState);
        }
      }
      
      checkSevenLanterns(newState);
      return { value: newState, cites: cite(rule("c15"), rule("c21"), rule("c22")) };
    }

    // Handle light
    if ("light" in action) {
      const lightAction = action;
      const card = lightAction.light;
      
      // Remove from hand
      const cardIndex = hand.findIndex(c => c.suit === card.suit && c.rank === card.rank);
      hand.splice(cardIndex, 1);
      
      // Check for matching colour (c16)
      const lane = newState.lanes[player];
      let earnedExtra = false;
      
      if (lane.length > 0) {
        const lastCard = lane[lane.length - 1];
        // c17: First lantern in empty lane doesn't earn extra (already checked lane.length > 0)
        // c16: Same colour earns extra
        if (lastCard.suit === card.suit && isLantern(lastCard)) {
          // c18: Extra lantern never earns another
          earnedExtra = true;
        }
      }
      
      // Add to lane
      lane.push(card);
      
      // If earned extra and have a valid extra lantern, set pending
      if (earnedExtra) {
        // Check if there's at least one valid extra lantern
        const lastLantern = lane[lane.length - 1];
        const hasValidExtra = hand.some(c => 
          isLantern(c) && getLanternNumber(c) > getLanternNumber(lastLantern)
        );
        
        if (hasValidExtra) {
          newState.extraLightPending = true;
          // Don't advance player yet
          return { value: newState, cites: cite(rule("c16"), rule("c17"), rule("c18")) };
        }
      }
      
      // Turn ends
      newState.currentPlayer = nextSeat(player);
      
      // Check for end sequence
      if (newState.lastCardDrawn && newState.turnsInEndSequence === 0) {
        newState.turnsInEndSequence = 1;
      } else if (newState.lastCardDrawn && newState.turnsInEndSequence > 0) {
        newState.turnsInEndSequence++;
        if (newState.turnsInEndSequence >= 3) {
          newState.gameOver = true;
          newState.winner = calculateWinners(newState);
        }
      }
      
      checkSevenLanterns(newState);
      
      return { value: newState, cites: cite(rule("c11"), rule("c16"), rule("c17"), rule("c18"), rule("c21"), rule("c22")) };
    }

    // Handle sendWraith
    if ("sendWraith" in action) {
      const wraithAction = action;
      const card = wraithAction.sendWraith.card;
      const target = wraithAction.sendWraith.target;
      
      // Remove wraith from hand
      const cardIndex = hand.findIndex(c => c.suit === card.suit && c.rank === card.rank);
      hand.splice(cardIndex, 1);
      
      // Add wraith to bonfire
      newState.bonfire.push(card);
      
      // Remove target lantern and add to bonfire
      const targetLane = newState.lanes[target];
      const lastLantern = targetLane.pop();
      if (lastLantern) {
        newState.bonfire.push(lastLantern);
      }
      
      // Turn ends
      newState.currentPlayer = nextSeat(player);
      
      // Check for end sequence
      if (newState.lastCardDrawn && newState.turnsInEndSequence === 0) {
        newState.turnsInEndSequence = 1;
      } else if (newState.lastCardDrawn && newState.turnsInEndSequence > 0) {
        newState.turnsInEndSequence++;
        if (newState.turnsInEndSequence >= 3) {
          newState.gameOver = true;
          newState.winner = calculateWinners(newState);
        }
      }
      
      checkSevenLanterns(newState);
      
      return { value: newState, cites: cite(rule("c12"), rule("c21"), rule("c22")) };
    }

    // Handle feed
    if ("feed" in action) {
      const feedAction = action;
      const card = feedAction.feed.card;
      
      // Remove from hand
      const cardIndex = hand.findIndex(c => c.suit === card.suit && c.rank === card.rank);
      hand.splice(cardIndex, 1);
      
      // Add to bonfire
      newState.bonfire.push(card);
      
      // Turn ends
      newState.currentPlayer = nextSeat(player);
      
      // Check for end sequence
      if (newState.lastCardDrawn && newState.turnsInEndSequence === 0) {
        newState.turnsInEndSequence = 1;
      } else if (newState.lastCardDrawn && newState.turnsInEndSequence > 0) {
        newState.turnsInEndSequence++;
        if (newState.turnsInEndSequence >= 3) {
          newState.gameOver = true;
          newState.winner = calculateWinners(newState);
        }
      }
      
      checkSevenLanterns(newState);
      
      return { value: newState, cites: cite(rule("c14"), rule("c21"), rule("c22")) };
    }

    // If no valid action, just advance player (should not happen)
    newState.currentPlayer = nextSeat(player);
    return { value: newState, cites: [] };
  },

  /** @param {GameState} state
   * @returns {Observation} */
  observe(state) {
    return {
      hands: state.hands,
      lanes: state.lanes,
      path: state.path,
      bonfire: state.bonfire,
      currentPlayer: state.currentPlayer,
      gameOver: state.gameOver,
      extraLightPending: state.extraLightPending,
    };
  },

  /** @param {GameState} state
   * @returns {Record<PlayerId, number>} */
  scores(state) {
    // During game: sum of lantern numbers in lane
    // At game end: sum of lane lanterns - 5 * wraiths in hand
    /** @type {Record<PlayerId, number>} */
    const result = {};
    
    for (let i = 0; i < 3; i++) {
      let score = 0;
      
      // Sum lanterns in lane
      for (const card of state.lanes[i]) {
        if (isLantern(card)) {
          score += getLanternNumber(card);
        }
      }
      
      // If game is over, subtract wraiths in hand
      if (state.gameOver) {
        for (const card of state.hands[i]) {
          if (isWraith(card)) {
            score -= 5;
          }
        }
      }
      
      result[i] = score;
    }
    
    return result;
  },
};

/** @param {GameState} state */
function checkSevenLanterns(state) {
  for (let i = 0; i < 3; i++) {
    if (state.lanes[i].length >= 7) {
      state.gameOver = true;
      state.winner = calculateWinners(state);
      return;
    }
  }
}

/** @param {GameState} state
 * @returns {PlayerId[]} */
function calculateWinners(state) {
  const scores = engine.scores(state);
  let maxScore = -Infinity;
  
  // Find max score
  for (let i = 0; i < 3; i++) {
    if (scores[i] > maxScore) {
      maxScore = scores[i];
    }
  }
  
  // Find all players with max score
  /** @type {PlayerId[]} */
  const winners = [];
  for (let i = 0; i < 3; i++) {
    if (scores[i] === maxScore) {
      winners.push(i);
    }
  }
  
  // If tie, use lantern count as tiebreaker (c27)
  if (winners.length > 1) {
    let maxLanterns = -1;
    for (const w of winners) {
      const lanternCount = state.lanes[w].filter(isLantern).length;
      if (lanternCount > maxLanterns) {
        maxLanterns = lanternCount;
      }
    }
    
    /** @type {PlayerId[]} */
    const finalWinners = [];
    for (const w of winners) {
      const lanternCount = state.lanes[w].filter(isLantern).length;
      if (lanternCount === maxLanterns) {
        finalWinners.push(w);
      }
    }
    return finalWinners;
  }
  
  return winners;
}

export default engine;
export { engine as engine };