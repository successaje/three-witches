// Records the live gallery replaying the split, for the film's "live" scene.
//
//   node video/record-live.mjs                     -> video/out/live/0001.jpg ... and video/out/live-gallery.mp4
//   node video/record-live.mjs --url <site url>    record another copy of the site
//
// This is a real screen recording of the deployed site, https://three-witches.vercel.app.
// Headless Chrome opens it at 1440x810 (drawn at 2x, so the film can zoom in sharply), moves the pointer, clicks "Open the finding",
// scrolls to the replay and presses Play. Headless Chrome has no visible pointer,
// so the script adds one to the page; nothing else on the page is changed.
// Page.startScreencast hands over every frame the page paints, with its timestamp,
// and they are resampled to a steady 30 fps: exactly CLIP seconds of JPEG frames,
// which film.html shows inside its browser window, plus an MP4 of the same clip.
// It also writes video/out/live/meta.js: when the clicks happened and where the
// replay sits on screen, so the film can sync its URL bar and zoom to the replay.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const OUT = join(HERE, "out");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const SITE = arg("url", "https://three-witches.vercel.app/");
const W = 1440, H = 810; // CSS pixels, the size of the film's browser window
const DSF = 2; // device pixels per CSS pixel
const CLIP = 19; // seconds; must match LIVE.clip in film.html
const FPS = 30;
const PORT = 9334;
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const io3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

async function startChrome() {
  const chrome = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "tw-live-"))}`,
    `--window-size=${W},${H}`, "--hide-scrollbars", `--force-device-scale-factor=${DSF}`,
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
  const handlers = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) for (const h of handlers.get(msg.method) ?? []) h(msg.params);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const on = (method, h) => handlers.set(method, [...(handlers.get(method) ?? []), h]);
  return new Promise((resolve) => (ws.onopen = () => resolve({ send, on, close: () => ws.close() })));
}

// A drawn pointer, since headless Chrome shows none. It follows real mouse events
// and shows a soft ring on each click.
const POINTER = `(() => {
  const c = document.createElement("div");
  c.innerHTML = '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M5 3 L5 23 L10.2 18.3 L14 26.5 L17.8 24.8 L14.1 16.8 L21 16.8 Z" fill="#17130f" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg><i></i>';
  Object.assign(c.style, { position: "fixed", left: "0", top: "0", zIndex: "2147483647", pointerEvents: "none", transform: "translate(-80px, -80px)", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.25))" });
  const ring = c.querySelector("i");
  const ease = "transform .5s cubic-bezier(.2,.7,.2,1), opacity .5s";
  Object.assign(ring.style, { position: "absolute", left: "-15px", top: "-17px", width: "40px", height: "40px", borderRadius: "50%", border: "2px solid rgba(23,19,15,.5)", opacity: "0", transition: ease });
  document.documentElement.appendChild(c);
  addEventListener("mousemove", (e) => { c.style.transform = "translate(" + (e.clientX - 5) + "px, " + (e.clientY - 3) + "px)"; }, true);
  addEventListener("mousedown", () => {
    ring.style.transition = "none"; ring.style.opacity = "1"; ring.style.transform = "scale(.35)";
    void ring.offsetWidth;
    ring.style.transition = ease; ring.style.opacity = "0"; ring.style.transform = "scale(1.25)";
  }, true);
})()`;

async function main() {
  const { chrome, url } = await startChrome();
  const cdp = await connect(url);
  const value = async (expression) => (await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
  let mouse = { x: W * 0.72, y: H * 0.86 };
  const move = (x, y) => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  async function glide(x, y, ms) {
    const from = { ...mouse };
    const t0 = Date.now();
    for (;;) {
      const p = io3(Math.min(1, (Date.now() - t0) / ms));
      await move(from.x + (x - from.x) * p, from.y + (y - from.y) * p - Math.sin(Math.PI * p) * 22);
      if (p >= 1) break;
      await sleep(12);
    }
    mouse = { x, y };
  }
  async function click() {
    const e = { x: mouse.x, y: mouse.y, button: "left", clickCount: 1 };
    await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...e });
    await sleep(90);
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...e });
  }
  async function scroll(to, ms) {
    const from = await value("scrollY");
    const t0 = Date.now();
    for (;;) {
      const p = io3(Math.min(1, (Date.now() - t0) / ms));
      await value(`scrollTo(0, ${from + (to - from) * p})`);
      if (p >= 1) break;
      await sleep(12);
    }
  }
  const centre = (sel) => value(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);

  try {
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: DSF, mobile: false });
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }, { name: "prefers-reduced-motion", value: "no-preference" }] });
    const loaded = new Promise((r) => cdp.on("Page.loadEventFired", r));
    await cdp.send("Page.navigate", { url: SITE });
    await loaded;
    await value("document.fonts.ready.then(() => true)");
    await value(`new Promise((r) => { const ok = () => document.querySelector('[data-screen="home"] a[href="#split"]'); const w = () => ok() ? r(true) : setTimeout(w, 50); w(); })`);
    await value(POINTER);
    await move(mouse.x, mouse.y);
    await sleep(2600); // let the hero's ink underline finish drawing

    const frames = [];
    cdp.on("Page.screencastFrame", (p) => {
      frames.push({ t: p.metadata.timestamp, data: p.data });
      cdp.send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
    await sleep(300);
    const start = Date.now() / 1000;
    const at = (s) => sleep(Math.max(0, (start + s) * 1000 - Date.now()));
    const now = () => Date.now() / 1000 - start;
    const meta = {};

    // 0.0 the home page; 1.5 pointer to "Open the finding"; 2.7 click
    await at(1.5);
    const [bx, by] = await centre('[data-screen="home"] a[href="#split"]');
    await glide(bx, by, 900);
    await at(2.6);
    await click();
    meta.clickAt = now();
    // 2.7 the split: the question and the two readings
    await at(3.6);
    await glide(W * 0.8, H * 0.2, 900);
    // 7.4 scroll down to the replay
    await at(7.4);
    const target = await value(`(() => { const e = document.querySelector('[data-screen="split"] .evidence'); return Math.max(0, Math.min(e.getBoundingClientRect().top + scrollY - 28, document.documentElement.scrollHeight - innerHeight)); })()`);
    await scroll(target, 1300);
    // 9.0 pointer to Play; 9.9 click; the replay steps every 1.1 s and reaches the split at about 14.4
    await at(9.0);
    meta.focus = await value(`(() => { const r = document.querySelector('[data-screen="split"] .felt').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
    const [px, py] = await centre("#playBtn");
    await glide(px, py, 800);
    await at(9.9);
    await click();
    meta.playAt = now();
    await at(10.6);
    await glide(W * 0.62, H * 0.95, 800);
    await at(CLIP + 0.2);
    await cdp.send("Page.stopScreencast");

    // Resample to a steady 30 fps: each output frame shows the latest painted frame.
    const dir = join(OUT, "live");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir);
    const out = join(OUT, "live-gallery.mp4");
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
      "-vf", `scale=${W}:-2`, "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    let j = 0;
    for (let i = 0; i < CLIP * FPS; i++) {
      const t = start + i / FPS;
      while (j + 1 < frames.length && frames[j + 1].t <= t) j++;
      const buf = Buffer.from(frames[j].data, "base64");
      writeFileSync(join(dir, `${String(i + 1).padStart(4, "0")}.jpg`), buf);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    writeFileSync(join(dir, "meta.js"), `// Written by video/record-live.mjs. Times are seconds into the clip; focus is the replay, in CSS pixels.
window.LIVE_META = ${JSON.stringify({ ...meta, w: W, h: H, dsf: DSF, clip: CLIP, fps: FPS })};
`);
    console.log(meta);
    console.log(`${frames.length} painted frames -> ${dir}/ and ${out} (${CLIP}s at ${FPS} fps)`);
  } finally {
    cdp.close();
    chrome.kill();
  }
}

await main();
