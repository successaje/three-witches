// Writes the demo film's voice-over in three forms, timed to video/film.html:
//   video/voiceover.txt  plain text, one cue per paragraph, for an AI voice tool
//   video/voiceover.srt  timed captions (also usable as YouTube subtitles)
//   video/voiceover.md   the script with timings and delivery notes
// Run from the repo root: node video/voiceover-build.mjs

import { writeFileSync } from "node:fs";

// [start, end] in seconds, matched to the scene timings in film.html.
const FILM = 173; // DURATION in film.html
const CUES = [
  [0.5, 10.5, "This is a rule from a card game we wrote ourselves. We thought it was clear. Three AI witches found where it isn't."],
  [11.5, 22.5, "Rules fail in two ways: a sentence that reads two ways, or a situation the text never covers. Today, people find them in playtests, errata and refunds."],
  [23.5, 32.5, "Three Witches builds the rules three times, independently. Wherever the builds disagree, the text allowed two readings."],
  [34.0, 57.0, "Each witch is a Kiro custom agent from a different model family, running headless in its own sealed cell. It sees the rulebook and nothing else. A hook checks every tool call, the sandbox cuts the network, and Node's permission model keeps its code inside the cell."],
  [59.0, 83.0, "Then the Cauldron plays a thousand games through the engines in lockstep. One engine fails a liveness check and is set aside. The other two agree to the end in sixty point seven percent of games, and every split traces to the same two clauses."],
  [85.0, 95.5, "Here's the shortest game that shows it. Four moves."],
  [97.5, 107.5, "Seat zero lights an amber ten on an amber seven. Same colour, so the rule grants one more lantern. But nothing beats a ten."],
  [108.0, 113.5, "Witch A keeps the turn open. Witch C passes it straight on."],
  [114.0, 119.5, "The rulebook never says what happens when you have none."],
  [121.0, 129.5, "This isn't a mock-up. It's the live gallery: the same question, and how each witch answered it."],
  [131.0, 140.5, "Press play, and the same four moves reach the same split. Every number here comes from the committed reports."],
  [141.5, 158.0, "It's built with Kiro: custom agents as the witches, hooks as the guard, the headless CLI, specs and steering. Before trusting any of it, we tested the isolation against live Kiro. Every check passed."],
  [159.5, 172.0, "One skeleton, two apps: card-game rulebooks today, store promotions next. Three Witches. Find the sentence that can be read two ways, before your players do."],
];

const srtTime = (s) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(r).padStart(3, "0")}`;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const words = (t) => t.split(/\s+/).length;

for (const [a, b, t] of CUES) {
  const need = words(t) / 2.5; // about 150 words a minute
  if (need > b - a) throw new Error(`cue at ${a}s needs ${need.toFixed(1)}s but has ${b - a}s: ${t}`);
}

writeFileSync("video/voiceover.txt", CUES.map(([, , t]) => t).join("\n\n") + "\n");
writeFileSync("video/voiceover.srt", CUES.map(([a, b, t], i) => `${i + 1}\n${srtTime(a)} --> ${srtTime(b)}\n${t}\n`).join("\n"));
writeFileSync("video/voiceover.md", `# Voice-over for the demo film

Timed to \`video/out/three-witches-demo.mp4\` (${clock(FILM)}). There are ${CUES.length} cues and ${CUES.reduce((n, [, , t]) => n + words(t), 0)} words, read at about 150 words a minute.

## For the AI voice tool

- **Voice:** warm, calm and confident, like a short documentary. Not a sales pitch. American or British English both work.
- **Pace:** about 150 words a minute, with a short beat after each sentence.
- **Pronunciation:**
  - Kiro: *KEER-oh*
  - Cauldron: *KAWL-drun*
  - "sixty point seven percent": read it exactly as written
- **Files:**
  - \`video/voiceover.txt\`: one cue per paragraph. Generate each paragraph as its own clip if the tool allows it, so you can place each one at its start time.
  - \`video/voiceover.srt\`: the same cues with start and end times. Some tools can align audio to it directly, and it also works as YouTube captions.

## Script

| Start | End | Line |
|---|---|---|
${CUES.map(([a, b, t]) => `| ${clock(a)} | ${clock(b)} | ${t} |`).join("\n")}

## Mixing it in

Place each clip at its start time, or lay one continuous take over the film and nudge it to fit. Then mix it over the film's soundtrack, which drops to about a third of its volume under the voice:

\`\`\`bash
ffmpeg -i video/out/three-witches-demo.mp4 -i voiceover.wav \\
  -filter_complex "[0:a]volume=0.35[bed];[bed][1:a]amix=inputs=2:duration=first[a]" \\
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k video/out/three-witches-demo-voice.mp4
\`\`\`
`);
console.log(`wrote video/voiceover.txt, .srt and .md: ${CUES.length} cues, ${CUES.reduce((n, [, , t]) => n + words(t), 0)} words`);
