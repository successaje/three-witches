// Three Witches gallery. Renders real results from data/site.json, which
// site/build-data.ts builds from the repo's reports. No sample data.

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (n) => Number(n).toLocaleString("en-US");
const pct = (x, digits = 1) => `${(x * 100).toFixed(digits)}%`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ---------------- theme ---------------- */
const root = document.documentElement;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
function paintThemeBtn() {
  const dark = isDark();
  $("#themeLabel").textContent = dark ? "Midnight" : "Vellum";
  $("#themeIcon").textContent = dark ? "☾" : "☀";
  $("#themeBtn").setAttribute("aria-label", dark ? "Switch to the light Vellum theme" : "Switch to the dark Midnight theme");
}
paintThemeBtn();
$("#themeBtn").addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  const apply = () => { root.dataset.theme = next; paintThemeBtn(); };
  if (document.startViewTransition && !reduced) document.startViewTransition(apply); else apply();
  store.set("tw-theme", next);
});
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", paintThemeBtn);

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3600);
}

/* ---------------- witches and cards ---------------- */
const GLYPH = { a: "▲", b: "●", c: "◆" };
let W = {};
const badge = (k, withFamily) =>
  `<span class="wb wb-${k}"><i>${GLYPH[k]}</i>${k.toUpperCase()}${withFamily && W[k] ? ` <small>${esc(W[k].family)}</small>` : ""}</span>`;

const card = (c, size) => {
  if (!c) return "";
  const wraith = c.rank === "wraith";
  return `<span class="pc wk wk-${esc(c.suit)}${size ? " " + size : ""}" title="${esc(c.suit)} ${wraith ? "wraith" : esc(c.rank)}">${wraith ? "" : `<span class="r">${esc(c.rank)}</span>`}<span class="s">${wraith ? "✦" : "●"}</span></span>`;
};
const cardName = (c) => (c ? `${c.suit} ${c.rank === "wraith" ? "wraith" : c.rank}` : "a card");

function describeAction(a) {
  if (!a) return "";
  const [kind] = Object.keys(a);
  const p = a[kind] ?? {};
  if (kind === "light") return `lights the ${cardName(p.card)} lantern`;
  if (kind === "feed") return `feeds the ${cardName(p.card)} to the bonfire`;
  if (kind === "sendWraith") return `sends the ${cardName(p.card)} to seat ${p.target}'s lane`;
  if (kind === "endTurn") return "ends the turn";
  return esc(JSON.stringify(a));
}

/* ---------------- questions, written from the replays ---------------- */
// The trial finds where the engines split; these sentences describe each split
// in plain words. Every fact in them is checked against the replay data below.
function questionFor(cluster, trial) {
  const [x, y] = trial.engines;
  const sx = cluster.replay.atSplit[x];
  const sy = cluster.replay.atSplit[y];
  const last = cluster.replay.frames.at(-2)?.action;
  const actor = last?.seat;
  const onlyEnd = (s) => s.legal.length === 1 && "endTurn" in s.legal[0];
  if (sx.toAct === actor && onlyEnd(sx) && sy.toAct !== actor && sy.toAct !== null) {
    return {
      q: "You've earned the extra lantern, but you hold none you could light. Does your turn end on its own?",
      readings: {
        [x]: { head: `No. Seat ${actor} still has the turn, and its only move is to end it.`, seat: sx.toAct },
        [y]: { head: `Yes. The turn passes straight to seat ${sy.toAct}.`, seat: sy.toAct },
      },
    };
  }
  if (sy.toAct === null && sx.toAct !== null) {
    return {
      q: "Near the end of the path, right after a bonus lantern: is the game over, or does play go on?",
      readings: {
        [x]: { head: `Play goes on: seat ${sx.toAct} takes a turn.`, seat: sx.toAct },
        [y]: { head: "The game is over.", seat: null },
      },
    };
  }
  return {
    q: `Whose turn is it at this point?`,
    readings: {
      [x]: { head: sx.toAct === null ? "The game is over." : `Seat ${sx.toAct}'s.`, seat: sx.toAct },
      [y]: { head: sy.toAct === null ? "The game is over." : `Seat ${sy.toAct}'s.`, seat: sy.toAct },
    },
  };
}

/* ---------------- screens ---------------- */
function homeScreen(d) {
  const t = d.wicks.trial;
  const c16 = d.wicks.clauses.find((c) => c.id === "c16");
  const top = t?.clusters[0];
  const q = top ? questionFor(top, t) : null;
  const phrase = "you may light one more lantern";
  const c16html = c16 ? esc(c16.text).replace(phrase, `<span class="cursed-words">${phrase}<svg viewBox="0 0 200 9" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5 Q 8 0 14 5 T 26 5 T 38 5 T 50 5 T 62 5 T 74 5 T 86 5 T 98 5 T 110 5 T 122 5 T 134 5 T 146 5 T 158 5 T 170 5 T 182 5 T 198 5"/></svg></span>`) : "";
  const [x, y] = t?.engines ?? ["a", "c"];
  return `
  <section class="screen" data-screen="home" aria-labelledby="h-home">
    <div class="hero">
      <div>
        <p class="eyebrow">For game designers and anyone who writes rules</p>
        <h1 id="h-home">Find the sentence that can be read <em>two ways</em>, before your players do.</h1>
        <p class="lede">Three AI witches, from three different model families, each build your rules as code without seeing each other's work. Wherever their games disagree, you get the sentence that allowed it, and the shortest game that proves it.</p>
        <div class="row">
          <a class="btn btn-primary" href="#split">Open the finding</a>
          <a class="btn btn-secondary" href="#trial">See the trial</a>
        </div>
      </div>
      ${top ? `
      <figure class="specimen" id="specimen" style="margin:0">
        <figcaption class="eyebrow"><span>${esc(d.wicks.title)} · our original game</span><span class="mono">{#c16}</span></figcaption>
        <p class="specimen-text">${c16html}</p>
        <div class="margin-q">
          <span class="st st-cursed">✶ Cursed · ${t.cursed.join(", ")}</span>
          <p class="q">${esc(q.q)}</p>
          <div class="split">
            <span>${badge(x)} says ${esc(q.readings[x].head.split(".")[0].toLowerCase())}</span>
            <span>${badge(y)} says ${esc(q.readings[y].head.split(".")[0].toLowerCase())}</span>
            <span>in ${pct(top.frequency)} of ${fmt(t.totalGames)} games</span>
          </div>
        </div>
      </figure>` : `<div class="notice">No trial has run yet.</div>`}
    </div>

    <div class="screen" style="gap:16px">
      <div class="section-head"><h2 class="title" style="font-size:30px">How it works</h2></div>
      <div class="steps">
        <article class="step">
          <span class="n">1 · Summon</span>
          <svg viewBox="0 0 240 72" aria-hidden="true">
            <rect x="4" y="10" width="68" height="52" rx="8" fill="none" stroke="var(--witch-a)" stroke-width="1.5"/>
            <rect x="86" y="10" width="68" height="52" rx="8" fill="none" stroke="var(--witch-b)" stroke-width="1.5"/>
            <rect x="168" y="10" width="68" height="52" rx="8" fill="none" stroke="var(--witch-c)" stroke-width="1.5"/>
            <text x="38" y="42" text-anchor="middle" fill="var(--witch-a)" font-size="16">▲</text>
            <text x="120" y="42" text-anchor="middle" fill="var(--witch-b)" font-size="16">●</text>
            <text x="202" y="42" text-anchor="middle" fill="var(--witch-c)" font-size="16">◆</text>
          </svg>
          <h3>Three witches, three sealed cells</h3>
          <p>Each Kiro agent reads only your rulebook and writes its own engine, in a throwaway workspace guarded by a hook, a sandbox and Node's permission model.</p>
        </article>
        <article class="step">
          <span class="n">2 · Trial</span>
          <svg viewBox="0 0 240 72" aria-hidden="true">
            <path d="M4 18 H236" stroke="var(--witch-a)" stroke-width="1.5"/>
            <path d="M4 36 H120 C 150 36 160 50 236 52" stroke="var(--witch-c)" stroke-width="1.5" fill="none"/>
            <circle cx="120" cy="36" r="5" fill="var(--cursed)"/>
          </svg>
          <h3>Thousands of games in lockstep</h3>
          <p>The engines play the same deals side by side. The moment they disagree about whose turn it is or what's legal, the Cauldron keeps the shortest replay.</p>
        </article>
        <article class="step">
          <span class="n">3 · Read the split</span>
          <svg viewBox="0 0 240 72" aria-hidden="true">
            <text x="4" y="40" fill="var(--text-muted)" font-size="15" font-family="Newsreader, Georgia, serif">…you may light one more.</text>
            <path d="M84 48 q 4 -5 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0" fill="none" stroke="var(--cursed)" stroke-width="1.5"/>
          </svg>
          <h3>The sentence, the game, both readings</h3>
          <p>Each split points at the clauses the engines cited, with each witch's own notes on them, and a replay you can step through.</p>
        </article>
      </div>
    </div>

    <div class="screen" style="gap:16px">
      <div class="section-head">
        <h2 class="title" style="font-size:30px">In the coven</h2>
        <p style="color:var(--text-muted);font-size:14px">Texts from the repo, with what has really run on them.</p>
      </div>
      <div class="gallery">
        <a class="subject" href="#trial">
          <div class="meta"><span>Card game · ${d.wicks.players} players</span><span class="pill live">Trial run</span></div>
          <h3>${esc(d.wicks.title)}</h3>
          <p>${esc(d.wicks.intro)}</p>
          <div class="meta"><span class="mono">${d.wicks.clauses.length} clauses</span><span>${t ? `${fmt(t.totalGames)} games · ${t.clusters.length} splits` : "Not run"}</span></div>
        </a>
        <a class="subject" href="#promo">
          <div class="meta"><span>Store offers</span><span class="pill">${d.promo.trial ? "Trial run" : "Not summoned"}</span></div>
          <h3>Cobweb Corner</h3>
          <p>October offers from a Halloween shop, to be priced cart by cart.</p>
          <div class="meta"><span class="mono">${d.promo.clauses.length} clauses · ${d.promo.products} products</span><span>Promo</span></div>
        </a>
        <div class="subject">
          <div class="meta"><span>Card game · 4 players</span><span class="pill">Waiting for text</span></div>
          <h3>Hearts and Hex</h3>
          <p>A casual Hearts text written blind, and its reskin with every Hearts word swapped out.</p>
          <div class="meta"><span class="mono">—</span><span>Benchmark</span></div>
        </div>
      </div>
    </div>
  </section>`;
}

function summonScreen(d) {
  const stages = (w) => {
    const conf = w.excluded ? "fail" : w.built ? "done" : "";
    const tests = w.summon?.startsWith("Finished") ? "done" : w.built ? "fail" : "";
    return [["Reading", w.built ? "done" : ""], ["Engine", w.built ? "done" : ""], ["Tests", tests], ["Conformance", conf]];
  };
  const cell = (w) => `
    <article class="cell" style="--wc: var(--witch-${w.letter})">
      <div class="cell-head">${badge(w.letter, true)}<span class="model">${esc(w.model)}</span></div>
      <div class="track">${stages(w).map(([n, s]) => `<span class="${s === "done" ? "done" : ""}"${s === "fail" ? ' style="color:var(--cursed)"' : ""}>${n}${s === "fail" ? " ✗" : ""}</span>`).join("")}</div>
      <ul class="log">
        <li><b>${esc(w.summon ?? "No summon log.")}</b></li>
        ${w.guard.toolCalls ? `<li>${fmt(w.guard.toolCalls)} tool calls in about ${w.guard.minutes} minutes, ${w.guard.blocked} blocked by the guard.</li>` : ""}
        ${w.guard.sample.map((e) => `<li class="${e.decision === "block" ? "blocked" : ""}">${esc(e.tool)} ${esc(e.what)}</li>`).join("")}
        ${w.guard.blockedExamples.map((e) => `<li class="blocked">blocked ${esc(e.tool)}: ${esc(e.reason)}</li>`).join("")}
        ${w.excluded ? `<li class="blocked">Excluded from the trial: ${esc(w.excluded.join("; "))}</li>` : w.built ? `<li class="ok">Passed conformance${w.warnings ? " with a warning: " + esc(w.warnings.join("; ")) : ""}.</li>` : ""}
      </ul>
    </article>`;
  return `
  <section class="screen" data-screen="summon" aria-labelledby="h-summon" hidden>
    <div class="section-head">
      <div>
        <p class="eyebrow">${esc(d.wicks.title)} · summoned Dec 3, 2026</p>
        <h2 class="title" id="h-summon">Three witches, working alone</h2>
        <p class="lede" style="margin-top:10px">Each witch ran in a sealed cell holding only the rulebook, the Grimoire and the contract. These are their real outcomes and a few lines from each one's audit log.</p>
      </div>
    </div>
    <div class="cells">${d.wicks.witches.map(cell).join("")}</div>
    <div class="guard-note"><span class="st st-cursed" aria-hidden="true">⛨</span><p>The isolation guard logs every tool call a witch makes, allowed or blocked, and the logs are committed with the reports. They are the evidence that no witch saw another's work or any text but its own.</p></div>
  </section>`;
}

function trialScreen(d) {
  const t = d.wicks.trial;
  if (!t) return `<section class="screen" data-screen="trial" hidden><div class="notice">No trial has run yet.</div></section>`;
  const names = t.engines.map((l) => l.toUpperCase()).join(" and ");
  const rows = t.clusters.map((c, i) => {
    const q = questionFor(c, t);
    return `
    <li class="cluster linked">
      <span class="clause">${esc(t.cursed.join(" · "))}</span>
      <div>
        <a class="stretch" href="#split/${i + 1}"><span class="q">${esc(q.q)}</span></a>
        <div class="sub"><span class="pattern">${t.engines.map((l) => badge(l)).join('<span class="vs">vs</span>')}</span><span>whose turn it is</span><span class="st st-cursed">✶ Cursed</span></div>
      </div>
      <div class="freq"><b>${pct(c.frequency)}</b><div class="freqbar"><span style="width:${Math.max(2, c.frequency * 100)}%;background:var(--cursed)"></span></div><span style="font-size:12px;color:var(--text-faint)">${fmt(c.games)} games</span></div>
    </li>`;
  }).join("");
  const excluded = Object.entries(t.excluded);
  const rewrites = Object.entries(t.actionRewrites);
  return `
  <section class="screen" data-screen="trial" aria-labelledby="h-trial" hidden>
    <div class="section-head">
      <div>
        <p class="eyebrow">${esc(d.wicks.title)} · trial of ${new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
        <h2 class="title" id="h-trial">${fmt(t.totalGames)} games, one deal at a time</h2>
      </div>
    </div>
    <div class="trial-top">
      <div class="gauge">
        <span class="eyebrow">Games where ${names} agreed to the end</span>
        <div class="big num">${(t.agreementRate * 100).toFixed(1)}<small>%</small></div>
        <div class="bar"><span style="width:100%"></span></div>
        <span style="font-size:13px;color:var(--text-muted)">Compared at every step: whose turn it is and the exact legal moves. Scores compared at the end.</span>
      </div>
      <div class="stats">
        <div class="stat"><b class="num">${fmt(t.totalGames)}</b><span>games played</span></div>
        <div class="stat"><b class="num">${fmt(t.gamesDiverged)}</b><span>games with a split</span></div>
        <div class="stat"><b class="num">${t.clusters.length}</b><span>distinct splits to judge</span></div>
        <div class="stat"><b class="num">${excluded.length}</b><span>engine${excluded.length === 1 ? "" : "s"} excluded by conformance</span></div>
      </div>
    </div>
    ${excluded.length || rewrites.length ? `<div class="notice">
      ${excluded.map(([l, why]) => `<span>${badge(l, true)} was left out of this trial: ${esc(why.join("; "))}. Its witch was cut off mid-fix when the Kiro account reached its usage limit.</span>`).join("")}
      ${rewrites.map(([l, r]) => `<span>${badge(l)} wrote some moves without the Grimoire's field name, e.g. <span class="mono">{"light": {"suit", "rank"}}</span>. The Cauldron read them in the Grimoire's spelling ${fmt(Object.values(r).reduce((a, b) => a + b, 0))} times.</span>`).join("")}
    </div>` : ""}
    <div class="screen" style="gap:12px">
      <div class="section-head"><h3 style="font:500 22px/1.2 var(--font-read)">Splits, most frequent first</h3><span style="font-size:13px;color:var(--text-muted)">Open one to step through its shortest game</span></div>
      <ol class="clusters">${rows}</ol>
      <p style="font-size:13px;color:var(--text-faint)">A game stops at its first split, so a frequent split can hide rarer ones behind it. Settling c16 and re-summoning is how the next ones surface. Report: <span class="mono">${esc(t.report)}</span></p>
    </div>
  </section>`;
}

function rulebookScreen(d) {
  const t = d.wicks.trial;
  const letters = t?.engines ?? [];
  const max = Math.max(1, ...Object.values(t?.citations ?? {}).flatMap((v) => letters.map((l) => v[l] ?? 0)));
  let section = "";
  const rows = d.wicks.clauses.map((c) => {
    const cursed = t?.cursed.includes(c.id);
    const head = c.section && c.section !== section ? `<h3 style="font:500 20px/1.3 var(--font-read);padding:22px 0 6px">${esc((section = c.section))}</h3>` : "";
    const bars = letters.map((l) => {
      const n = t.citations[c.id]?.[l] ?? 0;
      return `<i title="${l.toUpperCase()}: ${fmt(n)} citations" style="height:${n ? Math.max(3, Math.round((Math.log10(n + 1) / Math.log10(max + 1)) * 22)) : 0}px;background:var(--witch-${l})"></i>`;
    }).join("");
    const note = cursed ? `<div class="note"><span class="st st-cursed">✶ Cursed</span><span class="q">${esc(questionFor(t.clusters[0], t).q)}</span><a class="open" href="#split">Open the split →</a></div>` : "<div></div>";
    return `${head}<div class="clause-row${cursed ? " st-row-cursed" : ""}" id="clause-${c.id}">
      <div class="rail"><span class="id">${c.id}</span>${cursed ? '<span class="st st-cursed">✶</span>' : ""}<span class="cov">${bars}</span></div>
      <p class="ctext"><span class="w">${esc(c.text)}</span></p>
      ${note}
    </div>`;
  }).join("");
  return `
  <section class="screen" data-screen="rulebook" aria-labelledby="h-rulebook" hidden>
    <div class="section-head">
      <div>
        <p class="eyebrow">${esc(d.wicks.title)} · rulebook</p>
        <h2 class="title" id="h-rulebook">The manuscript</h2>
      </div>
      <label class="switch"><input type="checkbox" id="covToggle"> Show each witch's citations</label>
    </div>
    <div class="legend">
      <span class="st st-cursed">✶ Cursed: the engines split over it</span>
      <span>${letters.map((l) => badge(l)).join(" ")} bars count how often each engine cited a clause while listing legal moves</span>
    </div>
    <div class="manuscript" id="manuscript">${rows}</div>
  </section>`;
}

function splitScreen(d, index) {
  const t = d.wicks.trial;
  if (!t) return `<section class="screen" data-screen="split" hidden><div class="notice">No trial has run yet.</div></section>`;
  const c = t.clusters[index] ?? t.clusters[0];
  const q = questionFor(c, t);
  const witches = Object.fromEntries(d.wicks.witches.map((w) => [w.letter, w]));
  const reading = (l, i) => {
    const r = q.readings[l];
    const notes = witches[l]?.notes ?? [];
    const legal = c.replay.atSplit[l].legal;
    return `
    <article class="reading" style="--rc: var(--witch-${l})">
      <div class="row" style="justify-content:space-between"><div class="row">${badge(l, true)}</div><span class="eyebrow">Reading ${i + 1}</span></div>
      <h3>${esc(r.head)}</h3>
      <div class="rewrite-label">${c.replay.atSplit[l].toAct === null ? `At the split, ${l.toUpperCase()} ends the game` : `At the split, ${l.toUpperCase()} offers seat ${c.replay.atSplit[l].toAct}`}</div>
      <p style="font-size:14px;color:var(--text-muted)">${legal.length ? legal.map((a) => esc(describeAction(a))).join(" · ") : "no moves: the game is over"}</p>
      ${notes.length ? `<div class="rewrite-label">What witch ${l.toUpperCase()} wrote in its notes</div>${notes.slice(0, 2).map((n) => `<p class="quote">${esc(n)}</p>`).join("")}` : ""}
    </article>`;
  };
  const tabs = t.clusters.length > 1 ? `<div class="cluster-tabs" role="group" aria-label="Splits">${t.clusters.map((k, i) => `<a class="btn ${k === c ? "btn-primary" : "btn-secondary"}" href="#split/${i + 1}">Split ${i + 1} · ${pct(k.frequency)}</a>`).join("")}</div>` : "";
  return `
  <section class="screen" data-screen="split" aria-labelledby="h-split" hidden>
    <div>
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#rulebook">Rulebook</a><span>/</span><span class="mono">${esc(t.cursed.join(", "))}</span></nav>
      <h2 class="question" id="h-split">${esc(q.q)}</h2>
      <div class="qmeta">
        <span class="st st-cursed">✶ Cursed · ${esc(t.cursed.join(" and "))}</span>
        <span>Seen in ${pct(c.frequency)} of ${fmt(t.totalGames)} games</span>
        <span>Shortest replay: ${c.replay.frames.length - 1} moves, seed ${c.replay.seed}</span>
      </div>
    </div>
    ${tabs}
    <div class="readings">${t.engines.map(reading).join("")}</div>
    <div class="evidence">
      <div class="felt">
        <div class="replay">
          <div class="lanes" id="lanes"></div>
          <div class="table-meta" id="tableMeta"></div>
          <p class="caption" id="caption"></p>
          <div class="ticks" id="ticks" role="group" aria-label="Replay steps"></div>
          <div class="replay-ctl">
            <button class="btn btn-secondary" type="button" id="prevBtn">← Back</button>
            <button class="btn btn-secondary" type="button" id="playBtn">▶ Play</button>
            <button class="btn btn-secondary" type="button" id="nextBtn">Next →</button>
            <span style="font-size:12px;color:var(--text-faint)"><span class="kbd">←</span> <span class="kbd">→</span> step · <span class="kbd">Home</span> <span class="kbd">End</span> · <span class="kbd">Space</span> play</span>
          </div>
        </div>
      </div>
      <div class="legal">
        <h3>The clauses behind it</h3>
        ${t.cursed.map((id) => { const cl = d.wicks.clauses.find((x) => x.id === id); return `<div class="legal-row"><span class="mono" style="color:var(--text-faint)">${id}</span><p class="quote" style="font-size:16px">${esc(cl?.text)}</p></div>`; }).join("")}
        <p class="waiting">Clauses also cited at this step: ${esc(c.clauseIds.filter((x) => !t.cursed.includes(x)).join(", ") || "none")}.</p>
      </div>
    </div>
  </section>`;
}

function promoScreen(d) {
  const p = d.promo;
  const rows = p.clauses.map((c) => `<div class="clause-row"><div class="rail"><span class="id">${c.id}</span></div><p class="ctext" style="font-size:17px">${esc(c.text)}</p><div></div></div>`).join("");
  return `
  <section class="screen" data-screen="promo" aria-labelledby="h-promo" hidden>
    <div class="section-head">
      <div>
        <p class="eyebrow">Promo · the second app on the same skeleton</p>
        <h2 class="title" id="h-promo">${esc(p.title.replace(/:.*/, ""))}</h2>
        <p class="lede" style="margin-top:10px">The same Coven skeleton, pointed at store promotions. Every cart is a zero-turn game, and findings are ranked by the money at stake: a cart one engine sells below cost, or one every engine agrees loses money.</p>
      </div>
    </div>
    ${p.trial ? "" : `<div class="notice"><strong>Not summoned yet.</strong><span>The Promo app is built and tested: a seeded cart generator for this store's ${p.products} products and a money check that labels below-cost carts as exploits or ambiguities. Its witches haven't run, because the Kiro account behind this demo reached its monthly usage limit while summoning the card game. Until they run, there are no Promo findings to show, and this page doesn't invent any.</span></div>`}
    <div class="screen" style="gap:8px">
      <h3 style="font:500 22px/1.2 var(--font-read)">The offers, clause by clause</h3>
      <div class="manuscript">${rows}</div>
    </div>
  </section>`;
}

/* ---------------- replay ---------------- */
let replayState = null;
function setupReplay(d, index) {
  const t = d.wicks.trial;
  if (!t) return;
  const c = t.clusters[index] ?? t.clusters[0];
  const frames = c.replay.frames;
  const last = frames.length - 1;
  replayState = { step: reduced ? last : 0, frames, playing: 0, engines: t.engines };
  $("#ticks").innerHTML = frames.map((_, i) => `<button type="button" data-step="${i}" class="${i === last ? "split-tick" : ""}" aria-label="Step ${i}${i === last ? ", the split" : ""}">${i}</button>`).join("");
  $("#ticks").addEventListener("click", (e) => { const b = e.target.closest("[data-step]"); if (b) goStep(Number(b.dataset.step)); });
  $("#prevBtn").addEventListener("click", () => goStep(replayState.step - 1));
  $("#nextBtn").addEventListener("click", () => goStep(replayState.step + 1));
  $("#playBtn").addEventListener("click", togglePlay);
  renderStep();
}
function goStep(n) {
  if (!replayState) return;
  replayState.step = Math.max(0, Math.min(replayState.frames.length - 1, n));
  renderStep();
}
function togglePlay() {
  if (!replayState) return;
  if (replayState.playing) { clearInterval(replayState.playing); replayState.playing = 0; $("#playBtn").textContent = "▶ Play"; return; }
  if (replayState.step >= replayState.frames.length - 1) replayState.step = 0;
  $("#playBtn").textContent = "❚❚ Pause";
  replayState.playing = setInterval(() => {
    if (replayState.step >= replayState.frames.length - 1) { togglePlay(); return; }
    goStep(replayState.step + 1);
  }, 1100);
}
function renderStep() {
  const { step, frames, engines } = replayState;
  const f = frames[step];
  const isSplit = step === frames.length - 1;
  const seats = f.view.lanes.length || 3;
  $("#lanes").innerHTML = Array.from({ length: seats }, (_, s) => {
    const lane = f.view.lanes[s] ?? [];
    const acting = engines.filter((l) => f.toAct[l] === s);
    return `<div class="lane-row${acting.length ? " acting" : ""}">
      <div class="who">Seat ${s} · ${f.view.hands[s] ?? 0} in hand${acting.length ? `<span class="toact">${acting.map((l) => badge(l)).join(" ")} <span style="color:var(--cursed)">to act</span></span>` : ""}</div>
      <div class="lane-cards">${lane.length ? lane.map((cd) => card(cd)).join("") : '<span class="empty">empty lane</span>'}</div>
    </div>`;
  }).join("");
  const over = engines.filter((l) => f.toAct[l] === null);
  $("#tableMeta").innerHTML = `<span>Path: ${f.view.path} cards</span><span>Bonfire: ${f.view.bonfire} ${f.view.bonfireTop ? card(f.view.bonfireTop) : ""}</span>${over.length ? `<span>${over.map((l) => badge(l)).join(" ")} says the game is over</span>` : ""}`;
  const prev = frames[step - 1]?.action;
  $("#caption").innerHTML = isSplit
    ? `<span class="mono">Step ${step} · the split.</span> ${prev ? `Seat ${prev.seat} just ${esc(describeAction(prev.action))}. ` : ""}${engines.map((l) => `${badge(l)} ${f.toAct[l] === null ? "ends the game" : `says seat ${f.toAct[l]} acts`}`).join(" · ")}`
    : `<span class="mono">Step ${step}.</span> ${f.action ? `Seat ${f.action.seat} ${esc(describeAction(f.action.action))}.` : ""} Both engines agree.`;
  $$("#ticks button").forEach((b, i) => b.setAttribute("aria-current", i === step ? "step" : "false"));
}
addEventListener("keydown", (e) => {
  if (!replayState || !$('[data-screen="split"]') || $('[data-screen="split"]').hidden) return;
  if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
  if (e.key === "ArrowRight") { goStep(replayState.step + 1); e.preventDefault(); }
  else if (e.key === "ArrowLeft") { goStep(replayState.step - 1); e.preventDefault(); }
  else if (e.key === "Home") { goStep(0); e.preventDefault(); }
  else if (e.key === "End") { goStep(replayState.frames.length - 1); e.preventDefault(); }
  else if (e.key === " ") { togglePlay(); e.preventDefault(); }
});

/* ---------------- routing ---------------- */
const ROUTES = ["home", "summon", "trial", "rulebook", "split", "promo"];
let DATA = null;
let currentKey = "";
function render(name, sub) {
  const d = DATA;
  const index = Math.max(0, (Number(sub) || 1) - 1);
  $("#app").innerHTML = [homeScreen(d), summonScreen(d), trialScreen(d), rulebookScreen(d), splitScreen(d, index), promoScreen(d)].join("");
  $$("[data-screen]").forEach((s) => (s.hidden = s.dataset.screen !== name));
  $$(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === `#${name}` ? "page" : "false"));
  if (replayState?.playing) clearInterval(replayState.playing);
  replayState = null;
  if (name === "split") setupReplay(d, index);
  if (name === "home") requestAnimationFrame(() => $("#specimen")?.classList.add("is-drawn"));
  const cov = $("#covToggle");
  cov?.addEventListener("change", () => $("#manuscript").classList.toggle("show-cov", cov.checked));
}
function route() {
  const [name, sub] = location.hash.replace(/^#/, "").split("/");
  const screen = ROUTES.includes(name) ? name : "home";
  const key = `${screen}/${sub ?? ""}`;
  if (key === currentKey) return;
  const go = () => { render(screen, sub); scrollTo({ top: 0, behavior: "instant" }); };
  if (document.startViewTransition && !reduced && currentKey) document.startViewTransition(go); else go();
  currentKey = key;
}

fetch("data/site.json")
  .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
  .then((d) => {
    DATA = d;
    W = Object.fromEntries(d.wicks.witches.map((w) => [w.letter, w]));
    addEventListener("hashchange", route);
    route();
  })
  .catch((err) => {
    $("#app").innerHTML = `<div class="notice"><strong>The results didn't load.</strong><span>${esc(err.message)}. Run <span class="mono">pnpm site:data</span>, then serve the <span class="mono">site/</span> folder.</span></div>`;
  });

export { toast };
