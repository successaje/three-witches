# Hackathon compliance

Source: [Kiroween 2026 official rules](https://kiroween.devpost.com/rules), read Nov 19, 2026. The rules win over anything here.

## Hard requirements

| Requirement (rules wording, shortened) | Status | Evidence or next step |
|---|---|---|
| A working software application "built using Kiro (IDE, CLI, Web, and/or Kiro Crew)". "Insufficient use of Kiro will result in disqualification." | In progress | Kiro wrote the product code (D2). coven-core was written in Kiro IDE (Nov 24–25). The run commands and the Promo trial were written by Kiro CLI (Dec 3), with specs in `.kiro/specs/`. Custom agents, hooks, steering, headless CLI and the sandbox are part of the product (see `docs/ARCHITECTURE.md`). |
| Newly created after Oct 30, 2026, 9:00 PT; disclose any pre-existing code. | OK | Repo created Nov 19, 2026. No pre-existing code. Third-party libraries are standard dependencies. |
| Public repo with an open-source license, visible in GitHub's About section. | Partly | MIT `LICENSE` is committed. The repo is **private** until you choose to make it public, which must happen before you submit. |
| `/.kiro` at the repo root, not in `.gitignore`. | OK | `.kiro/agents`, `.kiro/prompts` and `.kiro/steering` are committed. `.gitignore` doesn't mention `.kiro`. |
| All source code, assets and instructions needed to run it. | Ongoing | README setup steps; each app gets its own README. |
| A working URL, free to test through judging. | Ready, not live | The gallery (`site/`) deploys to GitHub Pages through `.github/workflows/pages.yml`. It goes live once the repo is public and Pages is set to GitHub Actions: https://successaje.github.io/three-witches/ |
| Demo video under 3 minutes, with no third-party trademarks or copyrighted music. | Planned | The script is in the build spec. Hearts is a traditional game, but keep publisher names and logos out of the video. Use original or licence-free music. |
| A write-up on how Kiro was used: surfaces, custom agents, hooks, specs vs vibe coding, steering, MCP, powers. | Planned | See the evidence map below. |
| Skeleton Crew: a template plus two apps in separate folders. | Planned | `coven/` is the template. `apps/tabletop/` and `apps/promo/` are the apps. |
| Hackathon credits requested by Tue Dec 1, 12:00 PT. | **To do** | Request on Day 1. Approval takes up to 48 business hours. |

## Bonus prizes

- **Blog post:** published during the submission period on a third-party platform, saying it was written for Kiroween 2026.
- **Social post:** must start with `#KiroweenHackathon26` and is judged partly on "original thoughts vs AI writing". Write it yourself.
- **Best Kiro Crew App:** needs a separate public repo with a Crew app. Cut on Nov 23 (D12).

## Evidence map for the Kiro write-up

| Prompt on the submission page | What we'll point to |
|---|---|
| IDE, CLI, Web, Crew | IDE for spec-driven building and in-spec property tests. Headless CLI V3 for every witch, citation test and Hecate run. |
| Custom agents | `.kiro/agents/`: three witches pinned to three model families, plus Hecate. They are the product's engine, not helpers. |
| Agent hooks | The inline PreToolUse isolation guard in every cell (tested, fails closed, keeps an audit log). The workspace PreToolUse builder fence, which keeps Kiro's own build sessions away from the answer keys and the frozen benchmark, alongside `.kiroignore`. Plus hooks Kiro creates during the build: tests after each spec task, and rulebook diffs. |
| Spec-driven development | coven-core, tabletop and promo specs from `docs/PRODUCT_REQUIREMENTS.md`, with Requirements Analysis run first. Each witch writes its own reading of the rules. |
| Steering | Always-on product, tech and structure; file-matched coven and design. Cells deliberately get no project steering (D3). |
| MCP | A Cauldron MCP server for the builder's sessions: run_trial, list_clusters, get_replay, coverage. |
| Powers | Coven packaged as a power, with summon and judge skills. |
| Experimentation | The sandbox inside cells, cross-family model pinning, and Requirements Analysis compared with the product's own findings. |

## What Claude Code wrote

Disclose this in the write-up (D2). Kiro wrote everything not listed here.

**Kiro CLI sessions driven by Claude Code (Dec 3–4).** With the deadline a day away, the owner asked Claude Code to drive Kiro CLI for the rest of the build. Claude Code wrote each task brief, ran `kiro-cli chat` in the repo with the builder fence on, reviewed the result, and committed it. Each of those commits says it was written by Kiro and carries no Claude co-author line. The briefs asked Kiro to write a spec first, which is why `.kiro/specs/run-commands/` and `.kiro/specs/promo-trial/` exist.

| Path | What it is |
|---|---|
| `.kiro/agents/*.json`, `.kiro/prompts/*.md` | Agent profiles and prompts |
| `.kiro/steering/*.md` | Steering files |
| `coven/scripts/isolation.mjs` and its tests, `coven/scripts/profiles.test.mjs` | Isolation guard (with its audit log) and profile checks |
| `coven/scripts/day1.mjs` and its tests | The Day 1 check script, which tests Kiro against the cell design |
| `.kiro/hooks/builder-fence.json`, `coven/scripts/builder-fence.mjs` and its tests, `.kiroignore` | The builder fence |
| `coven/src/cauldron/normalize.ts` and its test; the behaviour compare mode in `coven/src/cauldron/compare.ts` and `index.ts`; the `oneOf` input in `coven/src/grimoire-schema.ts`; the two-engine, warning and report changes in `coven/src/trial-command.ts` | Written after the Kiro account reached its monthly usage limit (Dec 3), so Kiro couldn't make these fixes (D15) |
| `site/` | The gallery site and its data builder, written after the usage limit |
| `coven/ui/icons/` | The four Hex suit icons |
| `coven/cell/` | Cell template and its contract |
| `apps/tabletop/scripts/reskin-hex.mjs`, `apps/tabletop/games/hearts/grimoire.json` | Hex reskin script and draft Hearts Grimoire |
| `apps/tabletop/games/wicks-and-wraiths/` | Original benchmark game: rulebook and Grimoire, drafted for the owner |
| `apps/promo/stores/demo/`, `apps/promo/benchmark/demo-answer-key.md` | Demo store catalog, offers and Grimoire, and its answer key |
| `docs/*` | Vision, architecture, design system, requirement seeds, plans, decisions |
| `docs/design/` | Screenshots of a Claude-made design preview (sample data), a description of each screen, and the suit icon contact sheet. The preview's code is not in the repo. |
| `README.md`, `LICENSE`, `.gitignore`, root `package.json` | Repo scaffolding |

## Scorecard, Nov 19 (plan only, nothing built)

Equal weights, per the rules. These scores are honest: they judge a plan, not a product.

| Criterion | Now | Why | What raises it most |
|---|---|---|---|
| Potential impact | 3/5 | Real, documented pain for designers and promo teams, but no user has tried it. | One real designer runs their rulebook through it before Dec 2. |
| Technological implementation (Kiro) | 2/5 | The config is thoughtful, but no Kiro run has happened yet. | Pass the Day 1 checks; build through specs; show the guard log in the video. |
| Design | 1/5 | A design system exists; no screens do. | The split screen and manuscript view built to the system, and screenshot-reviewed. |
| Innovation | 4/5 | Disagreement between independent implementations as the product, executed rather than formalized. | Show a hidden ambiguity found through confessions, not only through splits. |
| Presentation | 1/5 | No video or write-up yet. | Open the video on a real Hearts finding with the commit hash visible. |

**Disqualification risks to watch:**
- Insufficient Kiro use. The product code must come from Kiro.
- Repo not public at submission.
- Video over 3 minutes or containing trademarks.
- Credits not requested in time.
