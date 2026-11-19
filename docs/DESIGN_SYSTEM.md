# Design system

Three Witches is a reading tool first. Its whole subject is the exact wording of a text. So the interface is built like an annotated manuscript, not a dashboard: the rulebook sits in the middle, and the findings live in the margin next to the words that caused them.

The Halloween theme lives in colour, wording and a few small ornaments. It never makes the rules text harder to read.

**Approved screens:** [`design/README.md`](design/README.md) has a screenshot of every screen, in both themes and at phone width, plus how each one behaves. The owner approved them on Nov 19, 2026 (D9). Build to them.

## Principles

Each principle comes from a product that solved the same problem. The links say why.

1. **The text is the interface.** Every finding is anchored to a clause ID and shown beside that clause, the way scholars annotate a manuscript. Rule references that number every clause (the Twilight Imperium 4 [Living Rules Reference](https://cs.uwaterloo.ca/~dtompkin/archive/dtlib/base/Twilight%20Imperium%20(Fourth%20Edition)%20~%20Living%20Rules%20v1-2.pdf), the [Law of Root](https://therootdatabase.com/law-of-root/en)) show why stable anchors matter: errata and FAQs can point at them for years.
2. **A finding is a decision, not a report.** Each cursed clause ends in a choice: pick a reading, write your own sentence, or mark it "intended". This copies the two-option pattern of [Kiro's Requirements Analysis](https://kiro.dev/blog/deep-spec-analysis/), which the judges already know, and it admits the tool can't know what the designer meant.
3. **Every mark has a cause.** No bare scores, and no colour without a reason. Every status mark opens the quotes and the replay that produced it, the way [QVscribe](https://qracorp.com/qvscribe/) ties each finding to the words that triggered it.
4. **Evidence you can step through.** Replays are first-class: step forward and back, jump to a point, use keyboard shortcuts, and see the scores. Board Game Arena's replay tools are the reference ([forum](https://forum.boardgamearena.com/viewtopic.php?p=181068)).
5. **Show the doubt.** Coverage and `choice` confessions are visible. The product never says a rulebook is "certified" or "clear", only that these witches found nothing more in this many games.
6. **Rewrites are one click and can be batched.** [GitHub's suggested changes](https://github.blog/news-insights/product-news/suggested-changes-update/) showed people accept a concrete rewrite far more readily than a comment. Batching several into one change was a top request.

## Colour

The chrome is ink and parchment. Colour carries meaning, and only for two things: the three witches and clause status. Primary buttons are parchment on ink (inverted), not a brand colour.

Two themes: **Midnight** (dark, the default) and **Vellum** (light, for long reading and print). Every text colour below clears 4.5:1 on every surface in its theme. `line-strong` clears 3:1 for input borders. The witch colours stay at least ΔE 25 apart under protanopia, deuteranopia and tritanopia (simulated with the Machado 2009 matrices). Every witch mark also carries its letter and glyph, so colour is never the only cue.

```css
:root, [data-theme="midnight"] {
  --bg: #12100E;          /* page */
  --surface-1: #1A1714;   /* panels, margin notes */
  --surface-2: #231F1B;   /* raised: popovers, active rows */
  --line: #3A332C;        /* hairlines, decorative only */
  --line-strong: #7A6F5F; /* input and control borders, 3:1+ */
  --text: #EDE4D3;        /* parchment */
  --text-muted: #B3A893;
  --text-faint: #8F8573;  /* metadata; 4.5:1+ on every surface */
  --witch-a: #5FC0C8;     /* verdigris */
  --witch-b: #E0B653;     /* candle */
  --witch-c: #B497F0;     /* amethyst */
  --cursed: #EE7A6B;      /* open finding */
  --hidden: #E8A15A;      /* hidden ambiguity: all three made a choice */
  --cleansed: #9CCB8E;    /* resolved */
  --focus: #EDE4D3;
  --felt: #18211F;        /* the card table */
  --felt-line: #2A3632;
  --card-face: #EFE7D6;   /* playing cards stay light in both themes */
  --card-ink: #241E17;
  --card-red: #B3261E;
  --card-edge: #B9AD95;
}
[data-theme="vellum"] {
  --bg: #F4EEE2;
  --surface-1: #FBF8F1;
  --surface-2: #EBE3D3;
  --line: #D3C7B1;
  --line-strong: #8F826C;
  --text: #241E17;        /* iron-gall ink */
  --text-muted: #564B3E;
  --text-faint: #6E6353;
  --witch-a: #16707B;
  --witch-b: #7D5D07;
  --witch-c: #6646B3;
  --cursed: #AE3226;
  --hidden: #9A4F0B;
  --cleansed: #356E3B;
  --focus: #241E17;
  --felt: #E3DAC6;
  --felt-line: #CDBFA5;
  --card-face: #FFFDF8;
  --card-ink: #241E17;
  --card-red: #B3261E;
  --card-edge: #CFC3AC;
}
```

Follow `prefers-color-scheme` until the visitor picks a theme. After that, store the choice in `localStorage`, guarded with try/catch.

## Type

Three families, all from Google Fonts:

| Role | Family | Use |
|---|---|---|
| Reading and display | **Newsreader** (variable, optical sizes) | Rulebook text, questions, headings |
| Interface | **IBM Plex Sans** | Labels, buttons, tables, navigation |
| Data | **IBM Plex Mono** | Clause IDs, seeds, replays, JSON |

| Token | Size / line height | Family and weight |
|---|---|---|
| `display-1` | 56 / 1.05 | Newsreader 500, optical size 72 |
| `display-2` | 40 / 1.1 | Newsreader 500 |
| `title` | 28 / 1.2 | Newsreader 600 |
| `question` | 24 / 1.3 | Newsreader 500 italic |
| `reading` | 19 / 1.6 (17 / 1.6 below 768px) | Newsreader 400 |
| `ui-lg` | 16 / 1.5 | Plex Sans 500 |
| `ui` | 14 / 1.45 | Plex Sans 400 |
| `label` | 12 / 1.3 | Plex Sans 600, letter-spacing 0.06em |
| `mono` | 13 / 1.5 | Plex Mono 400 |

Keep the reading column to 62–70 characters. Use tabular numerals (`font-variant-numeric: tabular-nums`) for every counter and score.

## Space, shape and depth

- **Spacing scale** (px): 4, 8, 12, 16, 24, 32, 48, 64, 96.
- **Radius:** 4px for badges and inputs, 8px for panels, fully round only for witch badges. Mostly square, like paper.
- **Depth:** in Midnight, depth comes from surface steps and hairlines, never shadows. In Vellum, only popovers get a soft shadow (`0 8px 24px rgb(36 30 23 / 0.12)`).
- **Breakpoints:** 480, 768, 1080, 1360.

## Marks

| Mark | Glyph | Meaning |
|---|---|---|
| Witch A | ▲ in `--witch-a` | Always with the letter. In the UI, also the model family ("A · Anthropic"). |
| Witch B | ● in `--witch-b` | |
| Witch C | ◆ in `--witch-c` | |
| Cursed | ✶ and a wavy underline in `--cursed` | An open finding on this clause. |
| Hidden | ◌ and a dotted underline in `--hidden` | All three witches made a `choice` here and happened to agree. |
| Cleansed | ✓ in `--cleansed` | Resolved, and confirmed by a 10,000-game trial. |
| Unreached | ○ in `--text-faint` | No witch ever cited this clause. |
| Clean | none | No finding. Most text should look like this. |

Hex suits have their own icons, in `coven/ui/icons/suit-<name>-<16|20|24>.svg`. They are drawn on a 24px grid with round caps and joins, and the stroke is 1.5px at every exported size. They use `currentColor`, so a card sets the colour. Each suit has its own silhouette, so the suits can be told apart without colour. Standard suits use the Unicode symbols ♠ ♥ ♦ ♣.

| Hex suit | Replaces | Icon | Ink on a card |
|---|---|---|---|
| Moons | ♠ Spades | A crescent | `--card-ink` |
| Bones | ♣ Clubs | A bone, on the diagonal | `--card-ink` |
| Candles | ♦ Diamonds | A candle with its flame | `--card-red` |
| Hexes | ♥ Hearts | A curse spiral | `--card-red` |

Hexes is a spiral, not an eye, because an eye already means "show" or "hide" in an interface. The contact sheet in [`design/hex-suits.png`](design/hex-suits.png) shows each icon at 16, 20, 24 and 48px in both themes, and on cards at the hand, legal-actions and trick sizes.

## Layout

**Rulebook (the manuscript).** On large screens it has three zones:
- a left rail, 72px wide, with clause IDs in mono and status glyphs;
- the reading column;
- a right margin, 320px wide, with a note for each finding, lined up with its clause.

Below 1080px, margin notes fold into the text as expandable notes under their clause. Below 768px it is a single column with status chips inline.

**The split (a cursed clause).**
- At the top, the question set as `question`, with how often it came up ("in 31% of random games") and the clause it concerns.
- Below that, the readings side by side, two or three columns. Each column has its witches' badges, the supporting quote, the rewrite, and a "Choose this reading" button. Under the columns are "Write my own sentence" and "This is intended".
- At the bottom, the witches' tables at the split step, and the replay strip under them.
- A toggle switches between side-by-side and stacked readings. Both views stay locked to the same replay step.

**Trial.**
- One large tabular figure: the share of games where all three agreed.
- Beside it, a quiet count of games played and splits found.
- Below, clusters appear as rows ranked by frequency. Each row has a thin frequency bar, the clause, the split pattern ("A against BC"), and its status.
- There is no decorative visualization. The growing list is the show.

**Summoning.** The three witches appear as three cells side by side, each showing its stage: reading, engine, tests, conformance. In gallery mode, play back the recorded timeline and say plainly that it is a recording.

**Report.** The annotated rulebook with a print stylesheet; a draft FAQ in the style of a living rules reference, with numbered clarifications per clause; the agreement history as a single line with its last value labelled directly; and a seat win-rate table if the balance pass ran.

**Landing page.** Open on a real finding, not a gradient hero: the casual Hearts paragraph with one clause cursed, and its question in the margin. Then show how it works as a three-step manuscript diagram, then the gallery of games and stores.

## Components

These live in `coven/ui`, shared by both apps:

- **Text and marks:** `ClauseText`, `StatusMark`, `WitchBadge`.
- **Findings and replays:** `ReadingCard`, `ReplayStrip`, `TableView` (hands, trick and scores at one step), `ClusterRow`.
- **Values:** `Counter`, `CardGlyph`.
- **Controls:** `Button` (primary, secondary, quiet), `Tabs`, `Dialog`, `Toast`, `ThemeToggle`.
- **States:** `EmptyState`, `Skeleton`.

Every interactive component has hover, focus-visible, active, disabled and loading states.

**Cards** use the card tokens, so they look like physical cards on the felt in either theme. Sizes are 22px wide in hands, 26px in the legal-actions panel and 40px in the trick, always with a 1.42 aspect ratio. **Witch badges** are a filled circle in the witch colour holding the glyph, followed by the letter in that colour, and optionally the model family in `--text-faint`.

## States

- **Empty:** never blank. With no rulebook loaded, offer the Hearts sample with one click.
- **Loading:** a trial warming up shows each worker starting. Summoning shows each witch's current stage.
- **Error:** say what failed and what happens next. For example: "Witch B's engine failed the liveness check. It has been sent back to Witch B with the failing state."
- **Partial:** if one witch is missing, say so, and run with two. Splits are still meaningful, but the "all agree" figure isn't, so hide it.

## Motion

- **Durations:** 120ms for small changes, 200ms for state changes, 320ms for view changes.
- **Easing:** `cubic-bezier(.2, .7, .2, 1)`, described as "ink settling".
- **The signature move:** when a clause becomes cursed, its underline draws itself from left to right once. When it is cleansed, the underline fades and the ✓ appears. Replay steps slide the cards that changed, and nothing else.
- **Reduced motion:** with `prefers-reduced-motion`, nothing draws or slides, and states swap instantly. Live counters never animate digits. A trial shows its settled result, and the split opens directly on the split step instead of auto-playing the replay.
- **Re-ranking:** when clusters change order, each row animates from its old position to its new one (FLIP, 260ms). Rows never jump.

## Accessibility

- Meet WCAG 2.2 AA.
- Colour is never the only signal: every status has a glyph and a word.
- Focus is a 2px `--focus` outline with a 2px offset.
- Targets are at least 24px, and 44px on touch screens.
- The replay strip works from the keyboard: ← and → step, Home and End jump to the ends, and Space plays or pauses.
- Trial counters announce through a polite live region at most every 5 seconds, not on every update.
- Use landmarks (`header`, `nav`, `main`, `aside` for margin notes). The rulebook is real text, never a picture of text.

## Voice

Plain words, with the theme in a handful of nouns:
- **Theme words:** summon, coven, trial, cursed, cleansed.
- **Questions:** always phrased as the designer would ask them, about the game, never about engines.
- **Numbers:** always say where they come from ("in 31% of 10,000 random games").
- **Banned:** "certified", "proven", "guaranteed".
