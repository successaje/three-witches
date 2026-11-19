# Quality report

Claude Code reviews each milestone before the next one starts and records the results here. The newest entry goes first. A test is listed as passing only if it ran and passed.

## Nov 19: benchmark drafts

**Verified:**
- Wicks and Wraiths: 711 words, clause IDs c1 to c27 in order, and the worked example agrees with the rules it shows.
- Both new Grimoires are valid JSON.
- Every one of the 22 catalog rows has a price above its unit cost.
- A scratch reference pricer, with one switch per open reading, was run over every demo-store cart of 4 items or fewer. It isn't an engine and isn't committed. Under every reading combination tried, at least one cart sells below cost, so the plan's "below cost, shrunk to 4 items or fewer" target is reachable. Small pumpkins sell 11¢ below cost under every reading. The figures are in the store's answer key, labelled as reference only.

**Found while drafting:** engines could split on bookkeeping rather than on rules: forced moves, running scores, which end of the deck is the top, and which seat is on a player's left. The fix is the shared modelling conventions in the witch prompt (D7). This needs a Day 2 check: count how many first-run clusters Hecate classes as witch bugs caused by bookkeeping.

## Nov 19: configuration and tooling

**Verified:**
- `pnpm test:guard`: 16 tests, 16 passing, 0 failing (Node 24.2.0, macOS). They cover:
  - The guard fails closed: no cell marker, malformed input, an unknown role.
  - Reads are confined to the cell: relative escapes, absolute paths, `~`, `file://`, unknown key names, and a symlink pointing outside.
  - Writes are limited to `engine/` for witches and `out/` for Hecate.
  - Web, MCP, sub-agent and unknown tools are blocked.
  - Shell:
    - The allowed day-to-day commands pass.
    - Blocked: variables, command substitution, process substitution, programs not on the list, `node -e`, `npm install`, `find -exec`, and redirects in every form (`>f`, `2>f`, `&>f`, `<f`).
    - `sed -i` on inputs and a working directory outside the cell are refused.
  - Blocked calls are logged inside the cell.
  - The three witch profiles are identical except for name, model and sibling-cell denies; each runs the guard on every tool; none can reach the web, MCP, sub-agents or powers; Hecate has no shell.
- A cell smoke test: Node 24 ran a witch-style TypeScript test via the cell's `npm test` (nested `**` glob, a type-only import from `inputs/contract.ts`, no dependencies), and the guard allowed the command.
- `pnpm reskin:hex` followed by `pnpm reskin:check`: passes on the draft Hearts text. Edge cases were checked by hand: card symbols, queen nicknames, every verb form of "shoot the moon", a word that would leak ("heartbreak"), and stale output.
- Palette: every text colour is at least 4.5:1 on every surface in both themes; `line-strong` is at least 3:1. The witch colours stay at least ΔE 25 apart under simulated protanopia, deuteranopia and tritanopia.

**Not verified yet (needs Kiro, see the Day 1 checks):**
- Whether Kiro honours the profiles as written: model pinning, inline hooks in headless V3, `fs_read` deny patterns with `~` and `**`, sandbox behaviour on macOS, and the `chat.disableInheritingDefaultResources` key.
- The model IDs `claude-sonnet-5.5` and `kimi-k3`. Neither appears verbatim in the Kiro docs I read.

**Known limits:**
- The guard can't see what code run under `node` does. The sandbox has to cover that.
- The guard reads its role from a marker file in the cell, so anything that can write `.kiro/` could change it. The guard and the profile both deny that.
