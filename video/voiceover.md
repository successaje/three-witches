# Voice-over for the demo film

Timed to `video/out/three-witches-demo.mp4` (2:53). There are 13 cues and 309 words, read at about 150 words a minute.

## For the AI voice tool

- **Voice:** warm, calm and confident, like a short documentary. Not a sales pitch. American or British English both work.
- **Pace:** about 150 words a minute, with a short beat after each sentence.
- **Pronunciation:**
  - Kiro: *KEER-oh*
  - Cauldron: *KAWL-drun*
  - "sixty point seven percent": read it exactly as written
- **Files:**
  - `video/voiceover.txt`: one cue per paragraph. Generate each paragraph as its own clip if the tool allows it, so you can place each one at its start time.
  - `video/voiceover.srt`: the same cues with start and end times. Some tools can align audio to it directly, and it also works as YouTube captions.

## Script

| Start | End | Line |
|---|---|---|
| 0:00 | 0:10 | This is a rule from a card game we wrote ourselves. We thought it was clear. Three AI witches found where it isn't. |
| 0:11 | 0:22 | Rules fail in two ways: a sentence that reads two ways, or a situation the text never covers. Today, people find them in playtests, errata and refunds. |
| 0:23 | 0:32 | Three Witches builds the rules three times, independently. Wherever the builds disagree, the text allowed two readings. |
| 0:34 | 0:57 | Each witch is a Kiro custom agent from a different model family, running headless in its own sealed cell. It sees the rulebook and nothing else. A hook checks every tool call, the sandbox cuts the network, and Node's permission model keeps its code inside the cell. |
| 0:59 | 1:23 | Then the Cauldron plays a thousand games through the engines in lockstep. One engine fails a liveness check and is set aside. The other two agree to the end in sixty point seven percent of games, and every split traces to the same two clauses. |
| 1:25 | 1:35 | Here's the shortest game that shows it. Four moves. |
| 1:37 | 1:47 | Seat zero lights an amber ten on an amber seven. Same colour, so the rule grants one more lantern. But nothing beats a ten. |
| 1:48 | 1:53 | Witch A keeps the turn open. Witch C passes it straight on. |
| 1:54 | 1:59 | The rulebook never says what happens when you have none. |
| 2:01 | 2:09 | This isn't a mock-up. It's the live gallery: the same question, and how each witch answered it. |
| 2:11 | 2:20 | Press play, and the same four moves reach the same split. Every number here comes from the committed reports. |
| 2:21 | 2:38 | It's built with Kiro: custom agents as the witches, hooks as the guard, the headless CLI, specs and steering. Before trusting any of it, we tested the isolation against live Kiro. Every check passed. |
| 2:39 | 2:52 | One skeleton, two apps: card-game rulebooks today, store promotions next. Three Witches. Find the sentence that can be read two ways, before your players do. |

## Mixing it in

Place each clip at its start time, or lay one continuous take over the film and nudge it to fit. Then mix it over the film's soundtrack, which drops to about a third of its volume under the voice:

```bash
ffmpeg -i video/out/three-witches-demo.mp4 -i voiceover.wav \
  -filter_complex "[0:a]volume=0.35[bed];[bed][1:a]amix=inputs=2:duration=first[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k video/out/three-witches-demo-voice.mp4
```
