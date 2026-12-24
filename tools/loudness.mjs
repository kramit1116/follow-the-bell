// How loud is the whole game? Renders every chapter with both bells, and the ending, and measures them, so that
// nothing can hurt. `node tools/loudness.mjs [folder to keep the sound in]`; needs ffmpeg. Writes results/loudness.json.
/* global setTimeout, clearTimeout */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch();
/** A page of its own for each render, and a second try: offline audio that is paused and resumed can stall. */
async function render(job, tries = 2) {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  let timer;
  try {
    return await Promise.race([page.evaluate(night, job), new Promise((_, no) => { timer = setTimeout(() => no(new Error(`stalled: ${JSON.stringify(job)}`)), 90000); })]);
  } catch (e) {
    if (tries > 1) return render(job, tries - 1);
    throw e;
  } finally {
    clearTimeout(timer);
    await page.close();
  }
}

/** Plays one night knowing where everything is, renders what would be heard, and hands back 16-bit stereo. */
async function night({ n, deep }) {
  const { start, rainLevel, reaches, step } = await import('/src/core/engine.ts');
  const { chapter } = await import('/src/core/story.ts');
  const { makeNight } = await import('/src/sound/night.ts');
  const RATE = 44100, TICK = 0.128, seed = 3;
  const frames = [];
  if (n !== 'ending') {
    const c = chapter(n, seed);
    let { state } = start(c, seed);
    const tick = (action = null) => {
      const r = step(c, state, action, TICK);
      state = r.state;
      frames.push({ state, events: r.events });
    };
    /** Towards a point, clapping now and then where there are walls. */
    const go = (to, until) => {
      for (let i = 0; i < 900 && state.stage !== 'done' && !until(); i++) {
        const t = to(), d = Math.hypot(t.x - state.me.x, t.y - state.me.y);
        const off = ((((Math.atan2(t.x - state.me.x, t.y - state.me.y) * 180) / Math.PI - state.me.heading) % 360) + 540) % 360 - 180;
        tick(c.walls && frames.length % 40 === 39 ? 'clap' : Math.abs(off) > 16 ? (off > 0 ? 'right' : 'left') : !state.walking && d > 0.5 ? 'walk' : null);
      }
    };
    const near = (p, d = 0.8) => () => Math.hypot(p.x - state.me.x, p.y - state.me.y) < d;
    const still = (seconds) => { if (state.walking) tick('walk'); for (let t = 0; t < seconds; t += TICK) tick(); };
    // Every night begins with a while spent listening, as a person would.
    still(8);
    if (n === 1) {
      go(() => state.girl, () => state.stage !== 'tap');
      still(6);
      go(() => state.girl, () => false);
    } else if (n === 2) {
      const side = Math.sign(state.goal.x);
      for (const p of [{ x: 0, y: 8.7 }, { x: 10 * side, y: 8.7 }, state.goal]) go(() => p, near(p));
    } else if (n === 3) {
      const side = Math.sign(state.girl.x);
      const { y } = state.girl;
      for (const p of [{ x: 0, y: 5.25 }, { x: 0, y }, { x: 6 * side, y }]) go(() => p, near(p, 0.5));
      go(() => state.girl, () => false);
    } else if (n === 5) {
      tick('walk');
      while (state.stage === 'together' || state.stage === 'chase') tick();
      still(10);
      tick('clap');
      still(3);
      go(() => state.girl, () => false);
    } else if (n === 6) go(() => state.girl, () => false);
    else {
      const pump = c.things[0].at, [a, b] = c.walls;
      const door = { x: (a.to + b.from) / 2, y: a.at };
      go(() => pump, () => state.stage !== 'pump');
      for (const p of [{ x: door.x, y: door.y - 1.2 }, { x: door.x, y: door.y + 2 }]) go(() => p, near(p, 0.5));
    }
    still(4);
  }
  const length = n === 'ending' ? 34 : frames.length * TICK;
  const ctx = new OfflineAudioContext(2, Math.ceil(length * RATE), RATE);
  const sound = makeNight(ctx, { seed, deep });
  if (n === 'ending') {
    sound.rain(0.6, 0.001);
    sound.powerBack(1.5);
    sound.click(16);
    void ctx.suspend(17).then(() => { sound.rain(0.15, 1); sound.roof(17.05); void ctx.resume(); });
    sound.breath(20.5);
    void ctx.suspend(23.5).then(() => { sound.place([{ kind: 'bell', angle: 70, far: 4 }], true); void ctx.resume(); });
    sound.ring(24);
  } else {
    const c = chapter(n, seed);
    sound.place(reaches(c, frames[0].state), true);
    frames.forEach(({ state: s, events }, i) => {
      const run = () => {
        sound.place(reaches(c, s));
        sound.rain(rainLevel(s), s.walking ? 0.3 : 1);
        for (const e of events) {
          const at = ctx.currentTime + 0.01;
          if (e.type === 'ring') sound.ring(at + e.delay);
          else if (e.type === 'clap') sound.clap(at, s.me, c.walls);
          else if (e.type === 'step') sound.step(at, e.ground);
          else if (e.type !== 'say') sound[e.type](at);
        }
      };
      if (i === 0) run();
      else void ctx.suspend(i * TICK).then(() => { run(); void ctx.resume(); });
    });
  }
  const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1);
  const out = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { out[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; out[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { base64: btoa(s), finished: n === 'ending' || frames.at(-1).state.stage === 'done' };
}

function measure(data, out) {
  const head = Buffer.alloc(44);
  head.write('RIFF'); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(176400, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(out, Buffer.concat([head, data]));
  const report = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128=peak=true:framelog=verbose', '-v', 'verbose', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
  const momentary = Math.max(...[...report.matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => +m[1]));
  const summary = report.slice(report.lastIndexOf('Summary:'));
  const integrated = +/I:\s*(-?[\d.]+) LUFS/.exec(summary)[1], peak = +/Peak:\s*(-?[\d.]+) dBFS/.exec(summary)[1];
  // The sharpest rise: the level of each tenth of a second against the tenth before it.
  const tenth = 4410, levels = [];
  for (let i = 0; i + tenth * 4 <= data.length; i += tenth * 4) {
    let e = 0;
    for (let k = 0; k < tenth * 4; k += 2) e += (data.readInt16LE(i + k) / 32768) ** 2;
    levels.push(10 * Math.log10(e / (tenth * 2) + 1e-12));
  }
  // The first half second is the night beginning, after silence.
  const steps = levels.slice(6).map((v, i) => ({ to: v, by: v - levels[i + 5] }));
  const rise = Math.max(...steps.map((s) => s.by));
  // Out of the thinned rain even a soft bell is a large step. What could startle is a large step to something loud.
  const loudRise = Math.max(0, ...steps.filter((s) => s.to > limits.startleDbfs).map((s) => s.by));
  return { seconds: +(data.length / 176400).toFixed(1), integratedLufs: integrated, loudestMomentaryLufs: momentary, truePeakDbfs: peak, sharpestRiseDb: +rise.toFixed(1), sharpestRiseToLoudDb: +loudRise.toFixed(1) };
}

const limits = { integratedLufs: [-27, -22.5], momentaryLufs: -16, truePeakDbfs: -6, riseDb: 12, startleDbfs: -24 };
const nights = {};
let bad = 0;
for (const deep of [false, true]) {
  for (const n of [1, 2, 3, 5, 6, 7, 'ending']) {
    if (deep && n === 'ending') continue;
    const name = `${n === 'ending' ? 'ending' : `chapter ${n}`}${deep ? ', the deeper bell' : ''}`;
    const { base64, finished } = await render({ n, deep });
    const keepAs = process.argv[2] && `${process.argv[2]}/${name.replace(/[ ,]+/g, '-')}.wav`;
    const out = keepAs || 'night.tmp.wav';
    const r = measure(Buffer.from(base64, 'base64'), out);
    if (!keepAs) rmSync(out);
    // The ending is a short burst of joy in a quiet night: only the ceilings bind it.
    const ok = finished && (n === 'ending' || (r.integratedLufs >= limits.integratedLufs[0] && r.integratedLufs <= limits.integratedLufs[1]))
      && r.loudestMomentaryLufs <= limits.momentaryLufs && r.truePeakDbfs <= limits.truePeakDbfs && r.sharpestRiseToLoudDb <= limits.riseDb;
    if (!ok) bad++;
    nights[name] = { ...r, finished, within: ok };
    console.log(name.padEnd(28), JSON.stringify(nights[name]));
  }
}
await browser.close();
await server.close();

mkdirSync('results', { recursive: true });
writeFileSync('results/loudness.json', `${JSON.stringify({ limits, nights }, null, 2)}\n`);
process.exitCode = bad ? 1 : 0;
