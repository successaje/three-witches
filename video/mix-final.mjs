// The YouTube cut of the film: the rendered film's video, the recorded voice-over
// placed line by line, and a Pixabay music track as the bed.
//
//   node video/mix-final.mjs video/out/three-witches-demo.mp4 <voiceover.mp3> <music.mp3> video/out/three-witches-demo-final.mp4
//
// The voice-over was recorded as one continuous take. Its cut points are the real pauses
// (ffmpeg silencedetect), matched to word timings from a local whisper.cpp transcript,
// and each line starts at its cue in video/voiceover.srt. The take predates the live
// scene, so that scene plays under music alone. The music is atlasaudio #518064 from
// Pixabay (Pixabay Content License), 117 BPM, looped once from bar 12 to bar 44 so its
// own ending lands on the end card. The bed ducks under the voice.

import { spawnSync } from "node:child_process";
const [film, voice, music, out] = process.argv.slice(2);
const FILM = 173;
// voice: [cut from, cut to, first word at, film cue]
const SEG = [
  [0, 6.415, 0.09, 0.5], [6.415, 15.945, 6.57, 11.5], [15.945, 22.695, 16.18, 23.5], [22.695, 37.375, 22.94, 34.0],
  [37.375, 50.715, 37.65, 59.0], [50.715, 53.835, 50.95, 85.0], [53.835, 61.25, 53.99, 97.5], [61.25, 65.205, 61.48, 108.0],
  [65.205, 68.015, 65.42, 114.0], [68.015, 80.405, 68.21, 141.5], [80.405, 90.288, 80.60, 159.5],
];
// music: 117 BPM; the full section runs from bar 12 (25.111 s) to bar 44 (90.752 s). Play to bar 44, then repeat from bar 12.
const LOOP_FROM = 25.111, LOOP_TO = 90.752, XF = 0.4, END = 111.334;
const p = [];
p.push(`[1:a]aresample=48000,loudnorm=I=-16:TP=-2:LRA=11,aresample=48000,aformat=channel_layouts=stereo,asplit=${SEG.length}${SEG.map((_, i) => `[s${i}]`).join("")}`);
SEG.forEach(([a, b, w, cue], i) => {
  const d = Math.round((cue - (w - a)) * 1000);
  p.push(`[s${i}]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=${(b - a - 0.08).toFixed(3)}:d=0.08,adelay=${d}|${d}[d${i}]`);
});
p.push(`${SEG.map((_, i) => `[d${i}]`).join("")}amix=inputs=${SEG.length}:normalize=0:duration=longest,apad=whole_dur=${FILM}[voice]`);
p.push(`[voice]asplit[key][vo]`);
p.push(`[2:a]aresample=48000,asplit[m1][m2]`);
p.push(`[m1]atrim=start=0:end=${LOOP_TO + XF / 2},asetpts=PTS-STARTPTS[ma]`);
p.push(`[m2]atrim=start=${LOOP_FROM - XF / 2}:end=${END},asetpts=PTS-STARTPTS[mb]`);
p.push(`[ma][mb]acrossfade=d=${XF}:c1=qsin:c2=qsin,atrim=end=${FILM},afade=t=out:st=${FILM - 3}:d=3,volume=-11dB[bed0]`);
p.push(`[bed0][key]sidechaincompress=threshold=0.03:ratio=3:attack=40:release=600[bed]`);
p.push(`[bed][vo]amix=inputs=2:normalize=0:duration=first,volume=2dB,alimiter=limit=0.75:level=false[a]`);
const args = ["-y", "-v", "error", "-i", film, "-i", voice, "-i", music, "-filter_complex", p.join(";"), "-map", "0:v", "-map", "[a]",
  "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", String(FILM), out];
const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
process.exit(r.status);
