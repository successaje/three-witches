# Video capture list

Some of the best moments for the demo video happen once, during the build, and can't honestly be staged again. Record each one as it happens. The video script itself is in the build spec. This list makes sure its raw footage exists by Wed Dec 2.

## Before you record

- **Hide personal details:**
  - Turn on Do Not Disturb.
  - Close mail and chat.
  - Check that no email address, account name, API key or token is on screen. That includes Kiro's account menu, terminal prompts, `env` output and `.env` files.
- **No third-party trademarks** (a contest rule): no browser bookmarks bar, no website logos, no publisher names next to Hearts. Show commit hashes in the terminal (`git log --oneline`) rather than on a website. Kiro's own interface is fine.
- **Record the screen** with Cmd+Shift+5, at full resolution, with the default macOS dark or light appearance and nothing else on screen. Raise the terminal font to 18pt or more so it reads at 1080p.
- **Store clips outside the repo,** for example in `~/Movies/three-witches/`. Never commit video files.

## The moments

Record these in build-step order. After each clip, add a row to the log below.

| # | When | What to capture | Why it matters |
|---|---|---|---|
| 1 | Day 1 checks | The `pnpm day1` table finishing with passes. | Evidence that the witches really are sealed off. |
| 2 | Day 1, step 6 | Kiro refusing to read the Hearts answer key, and the builder fence blocking an edit to a benchmark rulebook. | Shows the builder was fenced too. It takes 5 seconds and makes the benchmark believable. |
| 3 | Build step 1 | `git log --oneline` showing the commit with the blind Hearts text, Hex and the answer key, made before any summon. | The video opens on a Hearts finding, so its timeline needs this proof. |
| 4 | Build step 1 | Kiro's **Analyze requirements** on the coven-core spec, and the questions it raises. | Kiro's own ambiguity checker, next to ours. Judges know it. |
| 5 | Build step 1 | Kiro writing `design.md` and `tasks.md`, and a task running with the tests-after-task hook firing. | Spec-driven development and hooks, both on the write-up checklist. |
| 6 | Build step 2 | The first summon: three witches working at once, one per model family. Show terminals or the summon log, and an `audit.log` scrolling. | The heart of the product: three model families reading one text on their own. |
| 7 | Build step 2 | Any guard block in a real witch run (from `guard.log`). | Rare and convincing. Capture the log line even if the live moment is missed. |
| 8 | Build step 2 | The first real split, shown by the bare lockstep comparison (Gate 1). | The first finding. Keep the raw output, even if it's ugly. |
| 9 | Build step 3 | A trial with the cluster list growing and re-ranking. | The "live" feel of the product. |
| 10 | Build step 4 | Hecate's verdict on the first cluster, and a witch quoting its clause in the citation test. | Shows that findings are explained, not just detected. |
| 11 | Build step 4 or 6 | A clause resolved: pick a reading, the witches re-summon, the replay passes, and the clause turns cleansed. | The loop closes. This is the video's ending. |
| 12 | Build step 8 | The same finding appearing on Hex. | The control that rules out memorised rules. |
| 13 | Build step 7 | A Promo receipt where one engine sells below cost, ranked by dollars. | The second app, and real money at stake. |

If a moment is missed, don't restage it. Show the artifact it left behind instead (the log line, the commit, the stored replay), and say on screen that it's a replay. Every number in the video must come from a real run (product rule 5).

## Log

| Clip file | Moment # | Date and time | Commit | Notes |
|---|---|---|---|---|
