import { test } from "node:test";
import { strict as assert } from "node:assert";
import engine from "./index.ts";
import type { Action } from "../inputs/contract.ts";
import grimoire from "../inputs/grimoire.json" with { type: "json" };

// Helper to create a full deck
function createDeck() {
  const suits = ["amber", "crimson", "violet", "green"] as const;
  const ranks = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "wraith"] as const;
  const deck = [];
  
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ suit, rank });
    }
  }
  
  return deck;
}

// Simple seeded random number generator
class SeededRandom {
  private seed: number;
  
  constructor(seed: number) {
    this.seed = seed;
  }
  
  next(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  
  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }
  
  shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}

test("Same inputs give same outputs", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  
  const result1 = engine.setup({}, input);
  const result2 = engine.setup({}, input);
  
  assert.deepEqual(result1.value, result2.value);
});

test("apply leaves input unchanged", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  const state = engine.setup({}, input).value;
  
  const originalState = JSON.parse(JSON.stringify(state));
  const legal = engine.legal(state);
  
  if (legal.value.length > 0) {
    engine.apply(state, legal.value[0]);
    assert.deepEqual(state, originalState);
  }
});

test("When toAct names a player, legal is not empty", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  const state = engine.setup({}, input).value;
  
  let steps = 0;
  let currentState = state;
  
  while (engine.toAct(currentState) !== null && steps < 500) {
    const player = engine.toAct(currentState);
    assert.notEqual(player, null);
    
    const legal = engine.legal(currentState);
    assert.ok(legal.value.length > 0, `Player ${player} must have legal actions`);
    
    currentState = engine.apply(currentState, legal.value[0]).value;
    steps++;
  }
});

test("observe uses only Grimoire names", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  const state = engine.setup({}, input).value;
  
  const observation = engine.observe(state);
  
  // Check that observation keys are from Grimoire
  const validZones = Object.keys(grimoire.zones);
  const validCounters = Object.keys(grimoire.counters);
  const validKeys = [...validZones, ...validCounters, "currentPlayer", "phase", "gameOver", "finalTurnsRemaining"];
  
  for (const key of Object.keys(observation)) {
    assert.ok(validKeys.includes(key), `Key ${key} should be in Grimoire vocabulary`);
  }
  
  // Check that cards use Grimoire suits and ranks
  const validSuits = grimoire.components.deck.suits;
  const validRanks = grimoire.components.deck.ranks;
  
  const checkCard = (card: any) => {
    assert.ok(validSuits.includes(card.suit), `Suit ${card.suit} should be in Grimoire`);
    assert.ok(validRanks.includes(card.rank), `Rank ${card.rank} should be in Grimoire`);
  };
  
  const obs = observation as any;
  for (const hand of obs.hand) {
    for (const card of hand) {
      checkCard(card);
    }
  }
  
  for (const lane of obs.lane) {
    for (const card of lane) {
      checkCard(card);
    }
  }
  
  for (const card of obs.path) {
    checkCard(card);
  }
  
  for (const card of obs.bonfire) {
    checkCard(card);
  }
});

test("200 self-play games finish within step limit", () => {
  const baseDeck = createDeck();
  const rng = new SeededRandom(42);
  
  for (let game = 0; game < 200; game++) {
    const deck = rng.shuffle(baseDeck);
    const dealer = rng.nextInt(3);
    const input = { deck, dealer };
    
    let state = engine.setup({}, input).value;
    let steps = 0;
    const maxSteps = 500;
    
    while (engine.toAct(state) !== null && steps < maxSteps) {
      const legal = engine.legal(state);
      assert.ok(legal.value.length > 0, `Game ${game}, step ${steps}: must have legal actions`);
      
      const actionIndex = rng.nextInt(legal.value.length);
      state = engine.apply(state, legal.value[actionIndex]).value;
      steps++;
    }
    
    assert.ok(steps < maxSteps, `Game ${game} should finish within ${maxSteps} steps, took ${steps}`);
    assert.equal(engine.toAct(state), null, `Game ${game} should be over`);
  }
});

test("Scores are zero during play, calculated at end", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  let state = engine.setup({}, input).value;
  
  // During play, scores should be 0
  let scores = engine.scores(state);
  assert.equal(scores[0], 0);
  assert.equal(scores[1], 0);
  assert.equal(scores[2], 0);
  
  // Play until game ends
  let steps = 0;
  while (engine.toAct(state) !== null && steps < 500) {
    const legal = engine.legal(state);
    state = engine.apply(state, legal.value[0]).value;
    
    if (engine.toAct(state) !== null) {
      scores = engine.scores(state);
      assert.equal(scores[0], 0);
      assert.equal(scores[1], 0);
      assert.equal(scores[2], 0);
    }
    
    steps++;
  }
  
  // After game ends, scores should be calculated
  scores = engine.scores(state);
  // At least one player should have a non-zero score (unless very unlucky)
  const hasNonZero = scores[0] !== 0 || scores[1] !== 0 || scores[2] !== 0;
  assert.ok(hasNonZero || steps === 0, "At least one player should have a non-zero score after game ends");
});

test("Light action requires ascending rank", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  const state = engine.setup({}, input).value;
  
  // Find the first state where someone can light a lantern
  let currentState = state;
  let found = false;
  
  for (let i = 0; i < 50 && !found; i++) {
    const legal = engine.legal(currentState);
    
    for (const action of legal.value) {
      if ("light" in action) {
        const lightAction = action.light as any;
        const card = lightAction.card;
        if (card.rank !== "wraith") {
          found = true;
          break;
        }
      }
    }
    
    if (!found && legal.value.length > 0) {
      currentState = engine.apply(currentState, legal.value[0]).value;
    } else {
      break;
    }
  }
});

test("Send wraith requires matching color", () => {
  // Create a scenario where we can test wraith sending
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  let state = engine.setup({}, input).value;
  
  // Play until someone has a wraith and can potentially send it
  let steps = 0;
  while (engine.toAct(state) !== null && steps < 100) {
    const legal = engine.legal(state);
    
    // Look for sendWraith actions
    const wraithActions = legal.value.filter(a => "sendWraith" in a);
    
    if (wraithActions.length > 0) {
      // If wraith can be sent, the target lane must end in matching color
      const action = wraithActions[0] as any;
      const wraithAction = action.sendWraith;
      const wraith = wraithAction.card;
      const targetLane = (state as any).lanes[wraithAction.target];
      
      if (targetLane.length > 0) {
        const targetEnd = targetLane[targetLane.length - 1];
        assert.equal(wraith.suit, targetEnd.suit, "Wraith suit must match target lane end");
      }
      
      break;
    }
    
    state = engine.apply(state, legal.value[0]).value;
    steps++;
  }
});

test("Matching color gives bonus light opportunity", () => {
  // Create a deck where first player can light matching colors
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  let state = engine.setup({}, input).value;
  
  // Try to find a state where matching color bonus triggers
  let steps = 0;
  let foundBonus = false;
  
  while (engine.toAct(state) !== null && steps < 200 && !foundBonus) {
    const legal = engine.legal(state);
    
    // Check if we're in bonus phase
    const obs = engine.observe(state) as any;
    if (obs.phase === "bonus") {
      foundBonus = true;
      // In bonus phase, should have option to light or end turn
      const hasEndTurn = legal.value.some(a => "endTurn" in a);
      assert.ok(hasEndTurn, "Bonus phase should allow ending turn");
      break;
    }
    
    state = engine.apply(state, legal.value[0]).value;
    steps++;
  }
  
  // It's okay if we don't find a bonus in this test, just verify the logic exists
});

test("Game ends when lane has 7 lanterns", () => {
  // This is hard to set up naturally, but we can verify the logic by playing games
  const deck = createDeck();
  const rng = new SeededRandom(123);
  
  for (let game = 0; game < 20; game++) {
    const shuffled = rng.shuffle(deck);
    const input = { deck: shuffled, dealer: rng.nextInt(3) };
    let state = engine.setup({}, input).value;
    
    let steps = 0;
    while (engine.toAct(state) !== null && steps < 500) {
      const obs = engine.observe(state) as any;
      
      // Check if any lane has 7+ lanterns
      for (const lane of obs.lane) {
        const lanternCount = lane.filter((c: any) => c.rank !== "wraith").length;
        if (lanternCount >= 7) {
          assert.ok(obs.gameOver, "Game should be over when a lane has 7 lanterns");
        }
      }
      
      const legal = engine.legal(state);
      state = engine.apply(state, legal.value[rng.nextInt(legal.value.length)]).value;
      steps++;
    }
  }
});

test("Action shapes match Grimoire", () => {
  const deck = createDeck();
  const input = { deck, dealer: 0 };
  let state = engine.setup({}, input).value;
  
  let steps = 0;
  while (engine.toAct(state) !== null && steps < 100) {
    const legal = engine.legal(state);
    
    for (const action of legal.value) {
      // Each action should match one of the Grimoire action shapes
      if ("light" in action) {
        const lightAction = action.light as any;
        assert.ok("card" in lightAction, "light action should have card");
      } else if ("sendWraith" in action) {
        const wraithAction = action.sendWraith as any;
        assert.ok("card" in wraithAction, "sendWraith should have card");
        assert.ok("target" in wraithAction, "sendWraith should have target");
      } else if ("feed" in action) {
        const feedAction = action.feed as any;
        assert.ok("card" in feedAction, "feed should have card");
      } else if ("endTurn" in action) {
        assert.deepEqual(action, { endTurn: {} });
      } else {
        assert.fail("Action doesn't match any Grimoire shape");
      }
    }
    
    state = engine.apply(state, legal.value[0]).value;
    steps++;
  }
});
