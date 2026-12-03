# Tasks: Run Commands

## 1. Input Generator
- [ ] Write `coven/src/inputs.ts` with `generateInput(grimoire, seed)` function
- [ ] Implement seeded PRNG (xorshift32)
- [ ] Handle `orderingOf` (Fisher-Yates shuffle of deck cards)
- [ ] Handle `oneOf` (pick one seat)
- [ ] Handle `perSeat` (array of default values)
- [ ] Handle `listOf` (array of items)
- [ ] Handle scalar types and component references
- [ ] Write `coven/src/inputs.test.ts` covering determinism and all input shapes

## 2. Summon Command
- [ ] Write `coven/src/summon-command.ts`
- [ ] Parse `<subjectPath>` argument
- [ ] Create `reports/summons/` directory if needed
- [ ] For each witch (a, b, c), create cell, run Kiro, copy back, log
- [ ] Run witches in parallel with `Promise.all`
- [ ] Print exit status, timeout, and engine existence per witch
- [ ] Save run output to `reports/summons/<subject>-<letter>-<timestamp>.log`

## 3. Trial Command
- [ ] Write `coven/src/trial-command.ts`
- [ ] Parse `--games N` flag (default 1000)
- [ ] Load and validate `grimoire.json`
- [ ] Dynamically import three engines from `witches/<letter>/index.ts`
- [ ] Run conformance on each engine with 10 generated inputs
- [ ] Filter to passing engines, error if fewer than 2
- [ ] Generate N inputs with seeds 1..N
- [ ] Run `runCauldron` with passing engines and inputs
- [ ] Create `reports/trials/` directory if needed
- [ ] Write `reports/trials/<subject>-<timestamp>.json`
- [ ] Print summary: games, splits, agreement %, ranked clusters

## 4. CLI Dispatcher
- [ ] Write `coven/src/cli.ts` as erasable TypeScript
- [ ] Parse `process.argv[2]` for command (`summon` or `trial`)
- [ ] Route to appropriate command module
- [ ] Add `"coven": "node coven/src/cli.ts"` to root `package.json` scripts
- [ ] Handle unknown commands and missing arguments

## 5. Verification
- [ ] Run `pnpm test` and ensure all tests pass
- [ ] Verify input generator produces deterministic outputs
- [ ] Verify CLI can be invoked as `pnpm coven summon <path>`
- [ ] Verify CLI can be invoked as `pnpm coven trial <path> --games 10`
