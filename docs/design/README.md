# Approved screens

These screenshots come from a design preview the owner approved on Nov 19, 2026 (D9). They are the visual target for Tabletop and Promo. Build to them with the tokens and rules in [`../DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md), and attach the relevant image when asking Kiro for a screen.

The preview was a Claude-made prototype filled with **sample data**. It is deliberately not in this repo, so the app's code comes from Kiro. In the real app:
- every number comes from a trial;
- the "Design preview" banner and the "Sample" labels go away;
- gallery mode labels the recorded summon as a recording.

| File | Screen |
|---|---|
| `screens/01-coven-vellum.png` | Coven (home) |
| `screens/02-summon-vellum.png` | Summon |
| `screens/03-trial-vellum.png` | Trial |
| `screens/04-rulebook-vellum.png` | Rulebook (the manuscript) |
| `screens/05-split-vellum.png` | The split |
| `screens/06-promo-vellum.png` | Promo receipts |
| `screens/07-split-midnight.png` | The split, Midnight theme |
| `screens/08-rulebook-midnight.png` | Rulebook, Midnight theme |
| `screens/09-split-phone-midnight.png` | The split at 390px |
| `screens/10-promo-phone-vellum.png` | Promo at 390px |

The screenshots show settled states, captured with reduced motion. The motion each screen should have is described below.

## What each screen does

### Coven (home)
- The hero pairs the pitch with a real cursed clause. Its wavy red underline draws itself once, then the margin note slides in with the question and which witches hold which reading.
- "How it works" has exactly three steps, numbered because they are a sequence: Summon, Trial, Judge.
- The gallery lists the real subjects with their true status. Anything not yet summoned says so.

### Summon
- There are three cells side by side, one per witch. Each shows its letter, glyph, model family and model ID.
- Each cell has a four-stage track (Reading, Engine, Tests, Conformance) and a log that grows line by line.
- Show isolation-guard blocks and conformance failures in the cursed colour, and recoveries in the cleansed colour. The guard log is evidence. Show it, don't hide it.
- In gallery mode this is a recording. Say so on the screen.

### Trial
- One large figure: the share of games where all three agreed.
- Beside it, four counts: games, splits for the designer, witch bugs fixed without the designer, and hidden ambiguities from confessions. Eight worker squares pulse while workers run.
- Clusters appear as they are found and re-sort by frequency, animating to their new place. Witch bugs get dashed borders and muted text, because they never reach the designer. A hidden ambiguity shows "no split" in place of a frequency.
- Each cursed row links to its split. The whole row is the click target, through a stretched link.

### Rulebook (the manuscript)
- Each clause is one row: a left rail (clause ID, status glyph), the reading text, and a margin note.
- Below 1080px the note moves under its clause. Below 640px the rail lays out in a line above the text.
- "Show each witch's citations" adds three small bars per clause, one per witch. A bar's height is the number of citations, and a hatched bar means mostly `choice`.
- After a resolution, the new wording appears with its inserted words washed in the cleansed colour, and the row flashes once.

### The split
- At the top: the breadcrumb (Rulebook / clause), the question set large in italics, then status, frequency and replay length.
- The readings sit side by side, or stacked via a toggle. Each card has:
  - a top border in its witch colour;
  - the witches' badges;
  - a one-line summary;
  - the supporting quote, marked `rule` or `choice`;
  - the rewrite, with inserted words washed in the witch colour;
  - a "Choose this reading" button.
- Beside the readings: "Write my own sentence", which opens an inline editor, and "This is intended".
- **Evidence:**
  - The felt table puts North, East, South and West around the current trick. Their hands are small cards; the seat to act has a pulsing dot, and points taken show beside the name.
  - The replay strip has one tick per step: the deal, each play, then a final split tick underlined in the cursed colour.
  - A caption names the step and cites its clause. ← → step, Home and End jump, and Space plays or pauses.
  - The replay plays itself once on arrival. With reduced motion, it opens straight on the split step.
  - Moving cards slide from hand to trick, and nothing else moves.
- **What each witch allows:** at the split, one row per reading lists its legal actions as cards. Cards that only some witches allow are outlined in their witch's colour. Before the split, the panel says the witches agree.
- **Resolution:** choosing a reading greys out the other card and shows a five-step checklist that ticks off:
  1. Hecate wrote the clause.
  2. The diff went to the witches.
  3. The witches updated.
  4. The replay agrees.
  5. More games found no split.

  Then the clause turns cleansed everywhere, and a toast confirms it. "This is intended" changes no text and marks the clause so it isn't raised again.

### Promo
- The question comes first, then one receipt per witch, each with a top border in its colour.
- The line that differs is washed in the witch colour. A line that wasn't applied is struck through. Hovering a line highlights the same line on every receipt.
- Each receipt shows the total, the cart's unit cost, and a verdict in plain money terms ("Below cost by $3.62").
- "Money at stake" lists findings largest first. An exploit, where every witch agrees and the store loses money, gets a solid "Exploit" tag.

## Header and layout

- The header is sticky, with the brand, the screen nav, and the theme toggle labelled with the theme's name (Vellum or Midnight).
- Below 640px the nav moves to its own full-width row, which scrolls sideways if needed.
- Routes are plain hashes (`#trial`, `#split`), and changing screens uses the View Transitions API.
