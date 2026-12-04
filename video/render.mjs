// Renders video/film.html to an MP4, frame by frame, with headless Chrome and ffmpeg.
//
//   node video/render.mjs                   full film -> video/out/three-witches-demo.mp4
//   node video/render.mjs --still 5,40,100  stills at those seconds -> video/out/still-*.png
//   options: --fps 30, --from 0, --to <end>, --profile <dir> (Chrome user data dir)
//
// It drives Chrome over the DevTools protocol with Node's built-in WebSocket:
// for each frame it calls renderAt(t) in the page, captures a screenshot and
// pipes it into ffmpeg. The live scene shows frames recorded from the deployed
// gallery by video/record-live.mjs, so run that first. Every frame is drawn at an exact time, so motion is
// smooth regardless of how long a frame takes to capture.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const OUT = join(HERE, "out");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const FPS = Number(arg("fps", 30));
const PORT = 9333;
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startChrome() {
  const profile = arg("profile", mkdtempSync(join(tmpdir(), "tw-film-")));
  const chrome = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    "--window-size=1920,1080", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--no-first-run", "--no-default-browser-check", "--mute-audio", "about:blank",
  ], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return { chrome, url: page.webSocketDebuggerUrl };
    } catch {}
    await sleep(250);
  }
  chrome.kill();
  throw new Error("Chrome didn't start");
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      for (const w of waiters.splice(0)) if (w.method === msg.method) w.resolve(msg.params); else waiters.push(w);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const once = (method) => new Promise((resolve) => waiters.push({ method, resolve }));
  return new Promise((resolve) => (ws.onopen = () => resolve({ send, once, close: () => ws.close() })));
}

async function main() {
  const { chrome, url } = await startChrome();
  const cdp = await connect(url);
  try {
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    const loaded = cdp.once("Page.loadEventFired");
    await cdp.send("Page.navigate", { url: pathToFileURL(join(HERE, "film.html")).href });
    await loaded;
    await cdp.send("Runtime.evaluate", { expression: "window.READY", awaitPromise: true });
    await sleep(800); // let web fonts settle
    if (!existsSync(join(OUT, "live", "0001.jpg"))) throw new Error("video/out/live/ is empty: run node video/record-live.mjs first");
    const { result } = await cdp.send("Runtime.evaluate", { expression: "window.DURATION", returnByValue: true });
    const duration = result.value;
    const frame = async (t, format = "jpeg") => {
      await cdp.send("Runtime.evaluate", { expression: `renderAt(${t})`, awaitPromise: true });
      const shot = await cdp.send("Page.captureScreenshot", format === "png" ? { format: "png" } : { format: "jpeg", quality: 94 });
      return Buffer.from(shot.data, "base64");
    };

    const stills = arg("still", null);
    if (stills) {
      for (const s of stills.split(",").map(Number)) {
        writeFileSync(join(OUT, `still-${String(s).padStart(5, "0")}.png`), await frame(s, "png"));
        console.log(`still at ${s}s`);
      }
      return;
    }

    const from = Number(arg("from", 0));
    const to = Number(arg("to", duration));
    const total = Math.round((to - from) * FPS);
    const silent = join(OUT, "film-silent.mp4");
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
      "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", silent], { stdio: ["pipe", "inherit", "inherit"] });
    const started = Date.now();
    for (let i = 0; i < total; i++) {
      const buf = await frame(from + i / FPS);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % (FPS * 10) === 0) console.log(`frame ${i}/${total} (${Math.round((Date.now() - started) / 1000)}s)`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    console.log(`video: ${silent}`);

    // An original ambient bed: a soft A-minor pad with slow movement, made here, so no licensing issues.
    const music = join(OUT, "bed.wav");
    const pad = [
      [110.0, 0.20, 0.050, 0.0], [164.81, 0.15, 0.035, 1.3], [220.0, 0.11, 0.070, 2.1],
      [261.63, 0.08, 0.045, 0.7], [329.63, 0.05, 0.060, 2.9],
    ].map(([f, a, lfo, ph]) => `${a}*sin(2*PI*${f}*t)*(0.55+0.45*sin(2*PI*${lfo}*t+${ph}))`).join("+");
    await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `aevalsrc=${pad}:s=48000:d=${to - from}`,
      "-af", `lowpass=f=900,aecho=0.8:0.7:120|260:0.25|0.18,volume=1.1,afade=t=in:d=3,afade=t=out:st=${to - from - 4}:d=4`, music]);
    const final = join(OUT, "three-witches-demo.mp4");
    await run("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-i", music, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", final]);
    console.log(`final: ${final}`);
  } finally {
    cdp.close();
    chrome.kill();
  }
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: "inherit" });
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

await main();
