// build-data.ts — turn the repo's real reports into the gallery's data file.
//
// Run from the repo root: pnpm site:data
// It runs under Node's permission model: it reads the repo, loads the witches'
// engines to replay the shortest split games, and writes only site/data/.
// Nothing here invents a number: every figure comes from reports/ or from
// replaying a stored game through the committed engines.

import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeEngine } from "../coven/src/cauldron/normalize.ts";
import type { WitchEngine, Action } from "../coven/src/contract.ts";

const REPO = fileURLToPath(new URL("../", import.meta.url));
const WICKS = join(REPO, "apps/tabletop/games/wicks-and-wraiths");
const STORE = join(REPO, "apps/promo/stores/demo");
const OUT = join(REPO, "site/data");

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const newest = (dir: string, prefix: string) => {
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => f.startsWith(prefix)).sort();
  return files.length ? join(dir, files[files.length - 1]) : null;
};

// ---------------------------------------------------------------- clauses
interface Clause { id: string; text: string; section: string }
function parseClauses(markdown: string): { title: string; intro: string; clauses: Clause[] } {
  const clauses: Clause[] = [];
  let title = "";
  let intro = "";
  let section = "";
  let pending = "";
  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^(#+)\s+(.*)$/);
    if (heading) {
      if (heading[1].length === 1) title = heading[2];
      else section = heading[2];
      pending = "";
      continue;
    }
    if (!/\{#c\d+\}/.test(line)) {
      if (!clauses.length && !section) intro = line.replace(/^\*|\*$/g, "");
      else pending += (pending ? " " : "") + line;
      continue;
    }
    const parts = line.split(/\{#(c\d+)\}/);
    for (let i = 0; i + 1 < parts.length; i += 2) {
      const text = (pending + " " + parts[i]).replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
      pending = "";
      clauses.push({ id: parts[i + 1], text, section });
    }
  }
  return { title, intro, clauses };
}

// ---------------------------------------------------------------- witches
const MODELS: Record<string, { model: string; family: string }> = {};
for (const l of ["a", "b", "c"]) {
  const p = readJson(join(REPO, ".kiro/agents", `witch-${l}.json`));
  MODELS[l] = { model: p.model, family: (p.description.match(/\(([^)]+)\)/) ?? [])[1] ?? "" };
}

function readingNotes(letter: string, clauseIds: string[]): string[] {
  const p = join(WICKS, "witches", letter, "READING.md");
  if (!existsSync(p)) return [];
  const lines = readFileSync(p, "utf8").split("\n");
  const re = new RegExp(`\\b(${clauseIds.join("|")})\\b`);
  const notes: string[] = [];
  for (let i = 0; i < lines.length && notes.length < 4; i++) {
    if (!re.test(lines[i])) continue;
    const block = [lines[i]];
    for (let j = i + 1; j < lines.length && block.length < 4; j++) {
      if (!lines[j].trim() || /^#/.test(lines[j])) break;
      block.push(lines[j]);
    }
    const text = block.join(" ").replace(/^#+\s*/, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
    if (text && !notes.some((n) => n.includes(text.slice(0, 40)))) notes.push(text.slice(0, 420));
    i += block.length - 1;
  }
  return notes;
}

const cellPath = /\/(private\/)?var\/folders\/[^\s"]*?coven-cell-[a-z]-[A-Za-z0-9]+\/?/g;
function guardSummary(letter: string) {
  const dir = join(REPO, "reports/guard");
  const audits = existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(`${letter}-`) && f.endsWith(".audit.log")).sort() : [];
  const audit = audits.length ? join(dir, audits[audits.length - 1]) : null;
  const lines = audit ? readFileSync(audit, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const blocked = lines.filter((e) => e.decision === "block").map((e) => ({
    tool: e.tool,
    reason: String(e.reason).replace(cellPath, "<cell>/").replace(/\s+/g, " ").slice(0, 120),
  }));
  const times = lines.map((e) => Date.parse(e.at)).filter(Number.isFinite);
  return {
    toolCalls: lines.length,
    blocked: blocked.length,
    blockedExamples: blocked.slice(0, 4),
    minutes: times.length > 1 ? Math.round((Math.max(...times) - Math.min(...times)) / 6000) / 10 : null,
    sample: lines.slice(0, 8).map((e) => ({
      tool: e.tool,
      decision: e.decision,
      what: String(e.command ?? (e.paths ?? []).join(" ")).replace(cellPath, "<cell>/").slice(0, 90),
    })),
  };
}

function summonOutcome(letter: string) {
  const dir = join(REPO, "reports/summons");
  const logs = existsSync(dir) ? readdirSync(dir).filter((f) => f.includes(`-${letter}-`)).sort() : [];
  if (!logs.length) return null;
  const text = readFileSync(join(dir, logs[logs.length - 1]), "utf8");
  if (/UsageLimitReached/.test(text)) return "Stopped before it finished: the Kiro account reached its monthly usage limit.";
  if (/agent "witch-[abc]" not found/.test(text)) return "Stopped early: Kiro lost track of the agent.";
  return "Finished its build (Kiro exited 0).";
}

// ---------------------------------------------------------------- replays
async function loadEngine(letter: string, actions: Record<string, Record<string, unknown>>): Promise<WitchEngine> {
  const mod = await import(join(WICKS, "witches", letter, "index.ts"));
  return normalizeEngine(mod.default as WitchEngine, actions, { rewrites: {} });
}

type Card = { suit: string; rank: string };
function tableView(obs: Record<string, unknown>) {
  const hands = (obs.hand as Card[][]) ?? [];
  const lanes = (obs.lane as Card[][]) ?? [];
  const path = (obs.path as Card[]) ?? [];
  const bonfire = (obs.bonfire as Card[]) ?? [];
  return {
    hands: hands.map((h) => h.length),
    lanes,
    path: path.length,
    bonfireTop: bonfire.length ? bonfire[bonfire.length - 1] : null,
    bonfire: bonfire.length,
  };
}

async function replayCluster(cluster: any, engines: Record<string, WitchEngine>, letters: string[]) {
  const { seed, input, steps } = cluster.shortestReplay;
  const states: Record<string, unknown> = {};
  for (const l of letters) states[l] = engines[l].setup({}, structuredClone(input)).value;
  const frames = [];
  for (let i = 0; i <= steps.length; i++) {
    const toAct: Record<string, number | null> = {};
    for (const l of letters) toAct[l] = engines[l].toAct(states[l]);
    const view = tableView(engines[letters[0]].observe(states[letters[0]]) as Record<string, unknown>);
    const step = steps[i];
    frames.push({ toAct, view, action: step ? { seat: step.seat, action: step.action } : null });
    if (!step) break;
    for (const l of letters) states[l] = engines[l].apply(states[l], step.action as Action).value;
  }
  const atSplit: Record<string, { toAct: number | null; legal: unknown[] }> = {};
  for (const l of letters) {
    const seat = engines[l].toAct(states[l]);
    atSplit[l] = { toAct: seat, legal: seat === null ? [] : engines[l].legal(states[l]).value };
  }
  return { seed, frames, atSplit };
}

// ---------------------------------------------------------------- main
async function main() {
  mkdirSync(OUT, { recursive: true });
  const wicksBook = parseClauses(readFileSync(join(WICKS, "rulebook.md"), "utf8"));
  const grimoire = readJson(join(WICKS, "grimoire.json"));
  const reportPath = newest(join(REPO, "reports/trials"), "wicks-and-wraiths-");
  const report = reportPath ? readJson(reportPath) : null;

  let wicksTrial = null;
  if (report) {
    const letters: string[] = report.engines;
    const engines: Record<string, WitchEngine> = {};
    for (const l of letters) engines[l] = await loadEngine(l, grimoire.actions);
    const clusters = [];
    for (const c of report.clusters) {
      const replay = await replayCluster(c, engines, letters);
      clusters.push({
        id: c.id,
        frequency: c.frequency,
        games: Math.round(c.frequency * report.totalGames),
        kind: c.signature.kind,
        pattern: c.signature.splitPattern,
        clauseIds: c.signature.clauseIds,
        replay,
      });
    }
    const shared = clusters.reduce<string[] | null>((acc, c) => (acc ? acc.filter((x) => c.clauseIds.includes(x)) : [...c.clauseIds]), null) ?? [];
    const cited = new Set(Object.keys(report.coverage?.rule ?? {}).filter((id) => letters.some((l) => (report.coverage.rule[id]?.[l] ?? 0) > 0)));
    wicksTrial = {
      report: reportPath!.replace(REPO, ""),
      date: report.date,
      totalGames: report.totalGames,
      gamesDiverged: report.gamesDiverged,
      agreementRate: report.agreementRate,
      engines: letters,
      excluded: report.excluded ?? {},
      warnings: report.warnings ?? {},
      actionRewrites: report.actionRewrites ?? {},
      compare: report.compare,
      clusters,
      cursed: shared,
      involved: [...new Set(clusters.flatMap((c) => c.clauseIds))].filter((id) => !shared.includes(id)),
      cited: [...cited],
      citations: report.coverage?.rule ?? {},
    };
  }

  const witches = ["a", "b", "c"].map((l) => ({
    letter: l,
    ...MODELS[l],
    built: existsSync(join(WICKS, "witches", l, "index.ts")),
    excluded: wicksTrial?.excluded?.[l] ?? null,
    warnings: wicksTrial?.warnings?.[l] ?? null,
    rewrites: wicksTrial?.actionRewrites?.[l] ?? null,
    notes: readingNotes(l, wicksTrial?.cursed?.length ? wicksTrial.cursed : ["c16", "c19"]),
    summon: summonOutcome(l),
    guard: guardSummary(l),
  }));

  const store = parseClauses(readFileSync(join(STORE, "promotions.md"), "utf8"));
  const catalogRows = readFileSync(join(STORE, "catalog.csv"), "utf8").trim().split("\n").length - 1;
  const promoReport = newest(join(REPO, "reports/trials"), "demo-");

  const data = {
    generatedAt: new Date().toISOString(),
    wicks: { ...wicksBook, players: grimoire.seats.count, trial: wicksTrial, witches },
    promo: {
      ...store,
      products: catalogRows,
      trial: promoReport ? readJson(promoReport) : null,
    },
  };
  writeFileSync(join(OUT, "site.json"), JSON.stringify(data));
  console.log(`site/data/site.json: ${wicksBook.clauses.length} Wicks clauses, ${wicksTrial?.clusters.length ?? 0} clusters, ${store.clauses.length} Promo clauses`);
}

await main();
