#!/usr/bin/env node
// Builds the "Hex" control from the casual Hearts benchmark: the same sentences
// with every Hearts name swapped, so a witch can't lean on a memorised game.
//
//   node apps/tabletop/scripts/reskin-hex.mjs          write games/hex/ from games/hearts/
//   node apps/tabletop/scripts/reskin-hex.mjs --check  exit 1 if games/hex/ is missing or stale
//
// The Hex witches read games/hex/, so nothing written there says where it came
// from. Hashes for the commit message go to stdout instead.
//
// Exit codes: 0 ok, 1 a check failed or games/hex/ is stale, 2 bad input.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, "..", "games", "hearts");
const DST = join(HERE, "..", "games", "hex");
const FILES = { rulebook: "rulebook.md", grimoire: "grimoire.json" };

const GAME_NAME = "Hex";

// Suit ids in grimoire.json stay lowercase; suit names in the rulebook are capitalised
// so "Bones" and "Candles" read as names, not ordinary words.
const SUITS = {
  hearts: { id: "hexes", singular: "Hex", plural: "Hexes" },
  spades: { id: "moons", singular: "Moon", plural: "Moons" },
  clubs: { id: "bones", singular: "Bone", plural: "Bones" },
  diamonds: { id: "candles", singular: "Candle", plural: "Candles" },
};
const SYMBOLS = { "♥": "hearts", "♡": "hearts", "♠": "spades", "♤": "spades", "♣": "clubs", "♧": "clubs", "♦": "diamonds", "♢": "diamonds" };
const SYMBOL_CLASS = "[♠♥♦♣♤♡♢♧]";

// The queen of spades gets a name of her own. The Grimoire records which card it is,
// because the reskinned text no longer says.
const NAMED = { name: "Witch", card: { suit: "moons", rank: "Q" } };

const ALLOWED_GRIMOIRE_FIELDS = ["seats", "inputs", "components", "zones", "counters", "actions"];

// Any of these left in the output means a Hearts name got through.
const FORBIDDEN = [
  /heart/i,
  /spade/i,
  /club/i,
  /diamond/i,
  new RegExp(SYMBOL_CLASS),
  /\b(shoot|shoots|shooting|shot)\s+the\s+moon/i,
  /black\s+(lady|maria)/i,
];
// Not proof of a leak, but worth a look: Hearts players often call the queen of spades "the queen" or "the lady".
const SUSPICIOUS = [/\bqueen\b/i, /\blady\b/i];

const cap = (word) => word[0].toUpperCase() + word.slice(1);
const sameCase = (original, word) => (/^[A-Z]/.test(original) ? cap(word) : word);
// Keeps a leading "the"/"The" as written; otherwise capitalises only at the start of a sentence.
// String.replace passes (match, ...groups, offset, whole string), so the last two args are offset and string.
const theWitch = (match, ...rest) => {
  const [offset, string] = rest.slice(-2);
  const startsSentence = /(^|[.!?]\s+|\n)$/.test(string.slice(0, offset));
  const upper = /^the\b/i.test(match) ? match[0] === "T" : startsSentence;
  return (upper ? "The " : "the ") + NAMED.name;
};

// Applied in order. Longer phrases come before the suit words they contain.
const RULES = [
  {
    name: "title",
    pattern: /^#[ \t]+.+$/m,
    replace: () => `# ${GAME_NAME}`,
  },
  {
    name: "queen of spades",
    pattern: /\b(?:the\s+)?queen\s+of\s+spades\b/gi,
    replace: theWitch,
  },
  {
    name: "queen of spades nickname",
    pattern: /\b(?:the\s+)?black\s+(?:lady|maria)\b/gi,
    replace: theWitch,
  },
  {
    name: "queen of spades symbol",
    pattern: /\bQ\s?[♠♤]/g,
    replace: theWitch,
  },
  {
    // "shoot the moon" would collide with the Moons suit, and it's a Hearts tell anyway.
    name: "moon idiom",
    pattern: /((?:\b(?:have|has|had)|['’](?:ve|s|d))\s+)?\b(shoot|shoots|shooting|shot)\s+the\s+moon\b/gi,
    replace: (m, aux, verb) => {
      const v = verb.toLowerCase();
      const fly = v === "shot" ? (aux ? "flown" : "flew") : { shoot: "fly", shoots: "flies", shooting: "flying" }[v];
      return `${aux ?? ""}${sameCase(verb, fly)} the broom`;
    },
  },
  {
    name: "card symbol",
    pattern: new RegExp(`\\b(10|[2-9JQKA])\\s?(${SYMBOL_CLASS})`, "g"),
    replace: (m, rank, sym) => `${rank} of ${SUITS[SYMBOLS[sym]].plural}`,
  },
  {
    name: "suit symbol",
    pattern: new RegExp(SYMBOL_CLASS, "g"),
    replace: (sym) => SUITS[SYMBOLS[sym]].plural,
  },
  ...Object.entries(SUITS).flatMap(([plural, s]) => [
    { name: `suit: ${plural}`, pattern: new RegExp(`\\b${plural}\\b`, "gi"), replace: () => s.plural },
    { name: `suit: ${plural.slice(0, -1)}`, pattern: new RegExp(`\\b${plural.slice(0, -1)}\\b`, "gi"), replace: () => s.singular },
  ]),
];

function reskinText(text) {
  const counts = {};
  let out = text;
  for (const rule of RULES) {
    let n = 0;
    out = out.replace(rule.pattern, (...args) => {
      n++;
      return rule.replace(...args);
    });
    if (n) counts[rule.name] = n;
  }
  return { text: out, counts };
}

const SUIT_IDS = Object.fromEntries(Object.entries(SUITS).map(([k, s]) => [k, s.id]));

function mapIds(value) {
  if (Array.isArray(value)) return value.map(mapIds);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [SUIT_IDS[k] ?? k, mapIds(v)]));
  }
  return typeof value === "string" ? (SUIT_IDS[value] ?? value) : value;
}

function reskinGrimoire(grimoire, usesNamedCard) {
  const out = mapIds(grimoire);
  if (usesNamedCard) {
    const deck = out.components?.deck;
    if (!deck?.suits?.includes(NAMED.card.suit) || !deck?.ranks?.includes(NAMED.card.rank)) {
      fail(2, `grimoire.json has no components.deck holding the ${NAMED.card.rank} of ${NAMED.card.suit} to name "${NAMED.name}"`);
    }
    deck.named = { ...(deck.named ?? {}), [NAMED.name]: NAMED.card };
  }
  return out;
}

const clauseIds = (text) => [...text.matchAll(/\{#(c\d+)\}/g)].map((m) => m[1]);
const sentenceCount = (line) => (line.match(/[.!?](?=\s|$)/g) ?? []).length;

// Same sentences: same lines, same clause IDs in the same order, same sentence count per line.
function structureProblems(src, dst) {
  const problems = [];
  const a = src.split("\n");
  const b = dst.split("\n");
  if (a.length !== b.length) problems.push(`line count changed: ${a.length} -> ${b.length}`);
  const ia = clauseIds(src).join(",");
  const ib = clauseIds(dst).join(",");
  if (ia !== ib) problems.push(`clause IDs changed: [${ia}] -> [${ib}]`);
  a.forEach((line, i) => {
    if (b[i] !== undefined && sentenceCount(line) !== sentenceCount(b[i])) {
      problems.push(`line ${i + 1}: sentence count changed`);
    }
  });
  return problems;
}

function leaks(label, text) {
  const found = [];
  text.split("\n").forEach((line, i) => {
    for (const re of FORBIDDEN) {
      const m = line.match(re);
      if (m) found.push(`${label}:${i + 1}: "${m[0]}" survived the reskin`);
    }
  });
  return found;
}

function warnings(text) {
  const found = [];
  text.split("\n").forEach((line, i) => {
    for (const re of SUSPICIOUS) {
      const m = line.match(re);
      if (m) found.push(`rulebook.md:${i + 1}: "${m[0]}" may be the queen of spades by another name`);
    }
  });
  return found;
}

function fail(code, ...lines) {
  for (const l of lines) console.error(`reskin-hex: ${l}`);
  process.exit(code);
}

const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 12);

async function readSource(name) {
  try {
    return await readFile(join(SRC, name), "utf8");
  } catch {
    fail(2, `can't read games/hearts/${name}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  if (args.some((a) => a !== "--check")) fail(2, "usage: reskin-hex.mjs [--check]");

  const srcRulebook = await readSource(FILES.rulebook);
  const srcGrimoireText = await readSource(FILES.grimoire);
  let srcGrimoire;
  try {
    srcGrimoire = JSON.parse(srcGrimoireText);
  } catch (e) {
    fail(2, `games/hearts/grimoire.json is not valid JSON: ${e.message}`);
  }

  const { text: rulebook, counts } = reskinText(srcRulebook);
  const usesNamedCard = Object.keys(counts).some((k) => k.startsWith("queen of spades"));
  const grimoireObj = reskinGrimoire(srcGrimoire, usesNamedCard);
  const grimoire = JSON.stringify(grimoireObj, null, 2) + "\n";

  const extraFields = Object.keys(grimoireObj).filter((k) => !ALLOWED_GRIMOIRE_FIELDS.includes(k));
  const problems = [
    ...structureProblems(srcRulebook, rulebook),
    ...leaks("rulebook.md", rulebook),
    ...leaks("grimoire.json", grimoire),
    ...extraFields.map((k) => `grimoire.json: field "${k}" is outside the Grimoire meta-schema`),
  ];
  if (problems.length) fail(1, ...problems);

  if (check) {
    const stale = [];
    for (const [name, want] of [[FILES.rulebook, rulebook], [FILES.grimoire, grimoire]]) {
      const have = await readFile(join(DST, name), "utf8").catch(() => null);
      if (have !== want) stale.push(`games/hex/${name} is ${have === null ? "missing" : "stale"}; run without --check`);
    }
    if (stale.length) fail(1, ...stale);
    console.log("reskin-hex: games/hex/ matches games/hearts/");
    return;
  }

  await mkdir(DST, { recursive: true });
  await writeFile(join(DST, FILES.rulebook), rulebook);
  await writeFile(join(DST, FILES.grimoire), grimoire);

  console.log("reskin-hex: wrote games/hex/rulebook.md and games/hex/grimoire.json");
  for (const [name, n] of Object.entries(counts)) console.log(`  ${String(n).padStart(3)}  ${name}`);
  console.log(`  hearts  rulebook ${sha(srcRulebook)}  grimoire ${sha(srcGrimoireText)}`);
  console.log(`  hex     rulebook ${sha(rulebook)}  grimoire ${sha(grimoire)}`);
  for (const w of warnings(rulebook)) console.log(`  warning: ${w}`);
}

main();
