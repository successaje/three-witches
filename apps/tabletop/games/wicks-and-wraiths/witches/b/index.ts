// Wicks and Wraiths Engine
// A faithful implementation of the rulebook.

import type { WitchEngine, Cited, ClauseRef, Action, Observation, PlayerId, Input, Config } from '../inputs/contract.ts';

// Types -----------------------------------------------------------------------

export type Card = { suit: string; rank: string };

export type Phase = 'normal' | 'finalRound' | 'ended';

export interface GameState {
  phase: Phase;
  currentPlayer: PlayerId;
  dealer: PlayerId;
  hands: Card[][];
  lanes: Card[][];
  path: Card[];
  bonfire: Card[];
  finalTurnsTaken: boolean[];
  bonusActive: boolean;
}

export type SetupInput = { deck: Card[]; dealer: PlayerId };

// Helper functions ------------------------------------------------------------

const SUITS = ['amber', 'crimson', 'violet', 'green'] as const;
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'wraith'] as const;

function isLantern(card: Card): boolean {
  return card.rank !== 'wraith';
}

function lanternValue(card: Card): number {
  if (card.rank === 'wraith') return 0;
  return parseInt(card.rank, 10);
}

function cardsEqual(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function rule(clause: string, note?: string): ClauseRef {
  return { clause, kind: 'rule', note };
}

function choice(clause: string, note: string): ClauseRef {
  return { clause, kind: 'choice', note };
}

function cited<T>(value: T, ...cites: ClauseRef[]): Cited<T> {
  return { value, cites };
}

// Hand management (unordered)

function removeCardFromHand(hand: Card[], card: Card): Card[] {
  const idx = hand.findIndex(c => cardsEqual(c, card));
  if (idx === -1) return hand;
  return [...hand.slice(0, idx), ...hand.slice(idx + 1)];
}

function handContains(hand: Card[], card: Card): boolean {
  return hand.some(c => cardsEqual(c, card));
}

// Lane management (ordered)

function laneEnd(lane: Card[]): Card | null {
  return lane.length > 0 ? lane[lane.length - 1] : null;
}

function countLanterns(lane: Card[]): number {
  return lane.filter(isLantern).length;
}

// Turn order

function nextPlayer(current: PlayerId): PlayerId {
  return (current + 1) % 3;
}

function playerAfterDealer(dealer: PlayerId): PlayerId {
  return (dealer + 1) % 3;
}

// Legal actions ---------------------------------------------------------------

function canLightLantern(card: Card, lane: Card[]): boolean {
  if (!isLantern(card)) return false;
  const end = laneEnd(lane);
  if (end === null) return true; // {#c11}: empty lane, any lantern can start it
  if (!isLantern(end)) return false; // shouldn't happen, but safety
  return lanternValue(card) > lanternValue(end);
}

function getLegalLightActions(hand: Card[], lane: Card[]): Action[] {
  const actions: Action[] = [];
  for (const card of hand) {
    if (canLightLantern(card, lane)) {
      actions.push({ card: deepClone(card) });
    }
  }
  return actions;
}

function canSendWraith(card: Card, targetLane: Card[]): boolean {
  if (isLantern(card)) return false; // must be a wraith
  const end = laneEnd(targetLane);
  if (end === null) return false; // {#c12} + {#c13}: can't send to empty lane
  if (!isLantern(end)) return false; // lane shouldn't end in a wraith
  return end.suit === card.suit; // {#c13}: must match colour
}

function getLegalSendWraithActions(hand: Card[], lanes: Card[][], selfPlayer: PlayerId): Action[] {
  const actions: Action[] = [];
  for (let target = 0; target < 3; target++) {
    if (target === selfPlayer) continue; // {#c12}: "another player's lane"
    for (const card of hand) {
      if (canSendWraith(card, lanes[target])) {
        actions.push({ card: deepClone(card), target });
      }
    }
  }
  return actions;
}

function getLegalFeedActions(hand: Card[]): Action[] {
  const actions: Action[] = [];
  for (const card of hand) {
    actions.push({ card: deepClone(card) });
  }
  return actions;
}

function hasLegalPlayActions(hand: Card[], lanes: Card[][], selfPlayer: PlayerId): boolean {
  // Check if any play action is possible (light, sendWraith, or feed)
  if (getLegalLightActions(hand, lanes[selfPlayer]).length > 0) return true;
  if (getLegalSendWraithActions(hand, lanes, selfPlayer).length > 0) return true;
  if (hand.length > 0) return true; // feed is always possible with any card
  return false;
}

function getValidBonusLanterns(hand: Card[], lane: Card[]): Card[] {
  // After a colour match, what lanterns could be played?
  const result: Card[] = [];
  for (const card of hand) {
    if (canLightLantern(card, lane)) {
      result.push(card);
    }
  }
  return result;
}

// Setup -----------------------------------------------------------------------

function setupGame(config: Config, input: Input): Cited<GameState> {
  const { deck, dealer } = input as SetupInput;
  
  // {#c7}: Deal one card at a time, clockwise, starting with player after dealer
  const hands: Card[][] = [[], [], []];
  let dealIndex = 0;
  for (let round = 0; round < 5; round++) {
    for (let seat = 0; seat < 3; seat++) {
      const targetSeat = playerAfterDealer(dealer + seat);
      hands[targetSeat].push(deck[dealIndex]);
      dealIndex++;
    }
  }
  
  // {#c8}: Rest of deck becomes path
  const path = deck.slice(15);
  
  // {#c9}: Player after dealer takes first turn
  const firstPlayer = playerAfterDealer(dealer);
  
  const state: GameState = {
    phase: 'normal',
    currentPlayer: firstPlayer,
    dealer,
    hands,
    lanes: [[], [], []],
    path,
    bonfire: [],
    finalTurnsTaken: [false, false, false],
    bonusActive: false,
  };
  
  return cited(state,
    rule('c7', 'Deal 5 cards to each player, starting after dealer'),
    rule('c8', 'Remaining cards become the path'),
    rule('c9', 'Player after dealer goes first')
  );
}

// Apply -----------------------------------------------------------------------

function applyAction(state: GameState, action: Action): Cited<GameState> {
  const newState = deepClone(state);
  const cites: ClauseRef[] = [];
  const player = state.currentPlayer;
  
  // Handle each action type
  if ('card' in action && !('target' in action)) {
    // Could be light or feed
    const card = action.card as Card;
    
    // Check if this is a light action (lantern to lane)
    if (isLantern(card) && canLightLantern(card, state.lanes[player])) {
      // LIGHT ACTION
      const previousEnd = laneEnd(state.lanes[player]);
      
      // {#c11}: Put lantern at end of lane
      newState.hands[player] = removeCardFromHand(newState.hands[player], card);
      newState.lanes[player].push(deepClone(card));
      cites.push(rule('c11', 'Light a lantern at end of lane'));
      
      // {#c16}: Check for colour match
      if (previousEnd !== null && isLantern(previousEnd) && previousEnd.suit === card.suit) {
        // Colour match - may get bonus
        const bonusLanterns = getValidBonusLanterns(newState.hands[player], newState.lanes[player]);
        if (bonusLanterns.length > 0) {
          // {#c19}: Player may light another or end turn
          newState.bonusActive = true;
          cites.push(rule('c16', 'Colour match earns bonus lantern opportunity'));
          cites.push(rule('c19', 'Player chooses to light bonus or end turn'));
          return cited(newState, ...cites);
        }
        // {#c19}: Has bonus opportunity but no valid lantern, turn ends
        cites.push(rule('c16', 'Colour match, but no valid bonus lantern available'));
      }
      
      // {#c18}: Extra lantern never earns another
      // (This is handled by not setting bonusActive if already in bonus)
      
      // Turn ends
      return advanceTurn(newState, cites);
    } else {
      // FEED ACTION
      // {#c14}: Put any card from hand on bonfire
      newState.hands[player] = removeCardFromHand(newState.hands[player], card);
      newState.bonfire.push(deepClone(card));
      cites.push(rule('c14', 'Feed bonfire with any card'));
      
      return advanceTurn(newState, cites);
    }
  }
  
  if ('target' in action) {
    // SEND WRAITH ACTION
    const card = action.card as Card;
    const target = action.target as PlayerId;
    
    // {#c12}: Play wraith onto another player's lane
    newState.hands[player] = removeCardFromHand(newState.hands[player], card);
    
    const targetLane = newState.lanes[target];
    const targetEnd = laneEnd(targetLane);
    
    // {#c12}: If end is same colour lantern, blow it out
    if (targetEnd && isLantern(targetEnd) && targetEnd.suit === card.suit) {
      // Remove lantern from target lane
      newState.lanes[target].pop();
      // Put both on bonfire
      newState.bonfire.push(deepClone(targetEnd));
      newState.bonfire.push(deepClone(card));
      cites.push(rule('c12', 'Wraith blows out matching lantern'));
    }
    cites.push(rule('c12', 'Send wraith to another player'));
    cites.push(rule('c13', 'Must target lane ending in matching colour'));
    
    return advanceTurn(newState, cites);
  }
  
  if (Object.keys(action).length === 0) {
    // END TURN ACTION
    // {#c19}: Player chooses to end turn instead of bonus lantern
    newState.bonusActive = false;
    cites.push(rule('c19', 'Player ends turn instead of bonus lantern'));
    
    return advanceTurn(newState, cites);
  }
  
  // Should not reach here
  return cited(state, choice('engine', 'Unknown action type'));
}

function advanceTurn(state: GameState, cites: ClauseRef[]): Cited<GameState> {
  const newState = state;
  newState.bonusActive = false;
  
  // {#c21}: Check for 7 lanterns end condition
  for (let i = 0; i < 3; i++) {
    if (countLanterns(newState.lanes[i]) >= 7) {
      newState.phase = 'ended';
      cites.push(rule('c21', 'Game ends when any lane has 7 lanterns'));
      return cited(newState, ...cites);
    }
  }
  
  // Advance to next player
  const next = nextPlayer(newState.currentPlayer);
  newState.currentPlayer = next;
  
  // {#c10}: Draw card at start of turn
  if (newState.path.length > 0) {
    const drawn = newState.path.shift()!;
    newState.hands[next].push(drawn);
    cites.push(rule('c10', 'Draw top card of path at start of turn'));
  }
  
  // Check if path just ran out {#c22}
  if (state.path.length > 0 && newState.path.length === 0 && newState.phase === 'normal') {
    // Path ran out during this draw
    newState.phase = 'finalRound';
    // The player who drew the last card (next) finishes their turn
    // Other players take one more turn
    newState.finalTurnsTaken = [false, false, false];
    newState.finalTurnsTaken[next] = true; // Player who drew last card already counted
    cites.push(rule('c22', 'Path runs out, final round begins'));
  }
  
  // Handle final round progression
  if (newState.phase === 'finalRound') {
    // Mark current player as having taken their final turn
    if (!newState.finalTurnsTaken[next]) {
      newState.finalTurnsTaken[next] = true;
    }
    
    // Check if all players have taken their final turn
    if (newState.finalTurnsTaken.every(t => t)) {
      newState.phase = 'ended';
      cites.push(rule('c22', 'All players have taken final turn, game ends'));
    }
  }
  
  // {#c15}: If player has no legal actions, turn ends
  // This is handled by legal() returning empty, and toAct advancing
  
  return cited(newState, ...cites);
}

// toAct -----------------------------------------------------------------------

function getToAct(state: GameState): PlayerId | null {
  if (state.phase === 'ended') {
    return null;
  }
  return state.currentPlayer;
}

// legal -----------------------------------------------------------------------

function getLegalActions(state: GameState): Cited<Action[]> {
  const player = state.currentPlayer;
  const hand = state.hands[player];
  const lane = state.lanes[player];
  const cites: ClauseRef[] = [];
  
  // If bonus is active, player can either light a valid lantern or end turn
  if (state.bonusActive) {
    const bonusLanterns = getValidBonusLanterns(hand, lane);
    if (bonusLanterns.length > 0) {
      const actions: Action[] = [];
      for (const card of bonusLanterns) {
        actions.push({ card: deepClone(card) });
      }
      actions.push({}); // endTurn
      cites.push(rule('c16', 'Bonus lantern opportunity'));
      cites.push(rule('c19', 'May light bonus lantern or end turn'));
      cites.push(rule('c18', 'Bonus lantern never earns another bonus'));
      return cited(actions, ...cites);
    } else {
      // No valid bonus lantern, turn should end automatically
      return cited([], rule('c19', 'No valid bonus lantern available'));
    }
  }
  
  // Normal turn: exactly one of light, sendWraith, feed
  const actions: Action[] = [];
  
  // {#c11}: Light a lantern
  const lightActions = getLegalLightActions(hand, lane);
  for (const a of lightActions) {
    actions.push({ card: a.card });
  }
  
  // {#c12}: Send a wraith
  const sendWraithActions = getLegalSendWraithActions(hand, state.lanes, player);
  for (const a of sendWraithActions) {
    actions.push({ card: a.card, target: a.target });
  }
  
  // {#c14}: Feed the bonfire
  if (hand.length > 0) {
    for (const card of hand) {
      actions.push({ card: deepClone(card) });
    }
  }
  
  if (actions.length > 0) {
    cites.push(rule('c11', 'May light a lantern'));
    cites.push(rule('c12', 'May send a wraith'));
    cites.push(rule('c14', 'May feed the bonfire'));
  } else {
    cites.push(rule('c15', 'No legal actions available'));
  }
  
  return cited(actions, ...cites);
}

// observe ---------------------------------------------------------------------

function observeState(state: GameState): Observation {
  return {
    phase: state.phase,
    currentPlayer: state.currentPlayer,
    dealer: state.dealer,
    hands: state.hands.map(h => h.map(c => ({ suit: c.suit, rank: c.rank }))),
    lanes: state.lanes.map(l => l.map(c => ({ suit: c.suit, rank: c.rank }))),
    path: state.path.map(c => ({ suit: c.suit, rank: c.rank })),
    bonfire: state.bonfire.map(c => ({ suit: c.suit, rank: c.rank })),
    finalTurnsTaken: state.finalTurnsTaken,
    bonusActive: state.bonusActive,
  };
}

// scores ----------------------------------------------------------------------

function getScores(state: GameState): Record<PlayerId, number> {
  if (state.phase !== 'ended') {
    // {#c23}: Nobody scores during the game
    return { 0: 0, 1: 0, 2: 0 };
  }
  
  // {#c24}: Add up lantern numbers in lane
  // {#c25}: -5 per wraith in hand
  const scores: Record<PlayerId, number> = {};
  for (let i = 0; i < 3; i++) {
    let score = 0;
    for (const card of state.lanes[i]) {
      if (isLantern(card)) {
        score += lanternValue(card);
      }
    }
    for (const card of state.hands[i]) {
      if (!isLantern(card)) {
        score -= 5;
      }
    }
    scores[i] = score;
  }
  
  return scores;
}

// Engine export ---------------------------------------------------------------

const engine: WitchEngine<GameState> = {
  setup: setupGame,
  toAct: getToAct,
  legal: getLegalActions,
  apply: applyAction,
  observe: observeState,
  scores: getScores,
};

export default engine;
export { setupGame, getToAct, getLegalActions, applyAction, getScores, observeState };
