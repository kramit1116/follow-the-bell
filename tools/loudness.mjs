// How loud is a whole night? Renders one from start to hand and measures it, so that nothing can hurt.
// `node tools/loudness.mjs [out.wav]`; needs ffmpeg. Writes results/loudness.json.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(server.resolvedUrls.local[0]);

const pcm = await page.evaluate(async () => {
  const { start, rainLevel, reaches, step, far } = await import('/src/core/engine.ts');
  const { chapter } = await import('/src/core/story.ts');
  const { makeNight } = await import('/src/sound/night.ts');
  const RATE = 44100, TICK = 0.128;
  // Play it through first: walk until the goat, listen a while, clap, then go to her.
  const c = chapter(5, 3);
  let { state } = start(c, 3);
  const frames = [];
  const tick = (action) => {
    const r = step(c, state, action, TICK);
    state = r.state;
    frames.push({ state, events: r.events });
  };
  tick('walk');
  while (state.stage === 'together' || state.stage === 'chase') tick(null);
  for (let i = 0; i < 90; i++) tick(i === 40 ? 'clap' : null);
  tick('walk');
  for (let i = 0; i < 700 && state.stage !== 'done'; i++) {
    const a = (Math.atan2(state.girl.x - state.me.x, state.girl.y - state.me.y) * 180) / Math.PI;
    const off = ((a - state.me.heading + 540) % 360) - 180;
    tick(!state.walking && far(state) > 1.5 ? 'walk' : Math.abs(off) > 16 ? (off > 0 ? 'right' : 'left') : null);
  }
  for (let i = 0; i < 30; i++) frames.push({ state, events: [] });
  const ctx = new OfflineAudioContext(2, Math.ceil(frames.length * TICK * RATE), RATE);
  const night = makeNight(ctx, { seed: 3 });
  night.place(reaches(c, frames[0].state), true);
  frames.forEach(({ state: s, events }, i) => {
    const run = () => {
      night.place(reaches(c, s));
      night.rain(rainLevel(s), s.walking ? 0.3 : 1);
      for (const e of events) {
        const at = ctx.currentTime + 0.01;
        if (e.type === 'ring') night.ring(at + e.delay);
        else if (e.type === 'clap') night.clap(at, s.me);
        else if (e.type === 'step') night.step(at, e.ground);
        else if (e.type !== 'say') night[e.type](at);
      }
    };
    if (i === 0) run();
    else void ctx.suspend(i * TICK).then(() => { run(); void ctx.resume(); });
  });
  const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1);
  const out = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { out[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; out[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
});
await browser.close();
await server.close();

const data = Buffer.from(pcm, 'base64'), head = Buffer.alloc(44);
head.write('RIFF'); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(44100, 24); head.writeUInt32LE(176400, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
const out = process.argv[2] ?? 'night.tmp.wav';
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
const rise = Math.max(...levels.slice(6).map((v, i) => v - levels[i + 5]));
execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
if (!process.argv[2]) rmSync(out);
const result = { seconds: +(data.length / 176400).toFixed(1), integratedLufs: integrated, loudestMomentaryLufs: momentary, truePeakDbfs: peak, sharpestRiseDb: +rise.toFixed(1), limits: { integratedLufs: -24, momentaryLufs: -16, truePeakDbfs: -6, riseDb: 12 } };
mkdirSync('results', { recursive: true });
writeFileSync('results/loudness.json', `${JSON.stringify(result, null, 2)}\n`);
console.log(result);
