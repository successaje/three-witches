// contract.ts — the interface every witch engine must implement.
//
// This file is copied verbatim into every witch cell as inputs/contract.ts.
// Keep it self-contained: no imports. Comments are part of what a witch reads.
//
// TYPES -----------------------------------------------------------------------

/** A reference to the clause that decided a value. */
export type ClauseRef =
  | { clause: string; kind: "rule"; note?: string }
  | { clause: string; kind: "choice"; note: string };

/**
 * A value paired with the clauses that produced it.
 *
 * - Use `kind: "rule"` when you could quote the sentence that says it.
 * - Use `kind: "choice"` with a `note` when the text is silent, unclear or
 *   self-contradictory. An honest `choice` is more useful than a wrong `rule`.
 */
export type Cited<T> = { value: T; cites: ClauseRef[] };

/** A seat identifier. The Grimoire's numbering convention applies. */
export type PlayerId = number;

/**
 * An action is a plain JSON object whose shape matches one of the action
 * shapes in the Grimoire. The harness compares actions as canonical JSON
 * strings, so field order must be stable.
 */
export type Action = Record<string, unknown>;

/**
 * The state as the Grimoire describes it: zones, counters, whose turn it is,
 * and any other Grimoire-vocabulary fields the engine tracks.
 *
 * The harness stores states as opaque JSON blobs. It never compares blobs
 * directly — only what `observe()` returns.
 */
export type Observation = Record<string, unknown>;

/**
 * The setup input. Tabletop: an ordered array of card-ordering arrays, one
 * per hand. Promo: a cart (list of line items). The Grimoire's `inputs` field
 * describes its shape exactly.
 */
export type Input = unknown;

/**
 * Any value the engine holds internally between `setup` and `toAct`. Must be
 * serialisable to JSON without losing information.
 */
export type State = unknown;

/** Configuration the harness passes at setup. Currently unused; reserved for future use. */
export type Config = Record<string, never>;

// ENGINE INTERFACE ------------------------------------------------------------

/**
 * The contract every witch engine implements.
 *
 * Rules:
 * - All methods are pure. Never mutate arguments, call Math.random, read the
 *   clock, or do any I/O.
 * - `State` must round-trip through JSON without data loss.
 * - `apply` must return a new state; it must never mutate the state it receives.
 * - `observe` must use only names from the Grimoire.
 * - Actions must use the Grimoire's action shapes and component IDs exactly.
 * - Every return value is `Cited`: carry the clauses that decided it.
 *
 * The engine's entry point is `engine/index.ts` (inside a cell). Export the
 * object that implements this interface as the default export.
 */
export interface WitchEngine<S = State> {
  /**
   * Initialise the state from the given input.
   * Tabletop: `input` is an array of deck orderings, one per hand.
   * Promo: `input` is a cart.
   */
  setup(config: Config, input: Input): Cited<S>;

  /**
   * Return the seat that must act next, or `null` when the game is over.
   * Never return `null` while there are still actions to take.
   */
  toAct(state: S): PlayerId | null;

  /**
   * Return every legal action available to the player `toAct` names.
   * Must be non-empty whenever `toAct` is not `null`.
   * Actions must be in a stable canonical form (the harness compares them as
   * sorted JSON strings).
   */
  legal(state: S): Cited<Action[]>;

  /**
   * Apply `action` to `state` and return the new state.
   * Never mutate `state`. The result must be a fresh value.
   */
  apply(state: S, action: Action): Cited<S>;

  /**
   * Describe `state` in Grimoire vocabulary.
   * The harness uses this to compare engines and to show splits to the designer.
   */
  observe(state: S): Observation;

  /**
   * Return each player's current score.
   * The harness compares scores after every step.
   */
  scores(state: S): Record<PlayerId, number>;
}
