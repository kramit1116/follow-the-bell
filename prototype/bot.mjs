// Can someone who hears only the two ear signals find the bell? `node prototype/bot.mjs`, about 100 s. `... moment out.wav` renders the moment instead.
// The bot is given Float32 samples and nothing else: no positions, no angles. It knows only what it did itself.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = new URL('.', import.meta.url);

const server = createServer((q, a) => {
  const name = q.url === '/' ? 'index.html' : q.url.slice(1).split('?')[0];
  try { a.writeHead(200, { 'content-type': name.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(readFileSync(new URL(name, here))); } catch { a.writeHead(404).end(); }
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch();
const url = `http://localhost:${server.address().port}/`;

async function trial(args) {
  const { bearing, listen, random, RATE } = await import('./sound.js');
  /** Energy between 2.6 and 8 kHz in frames of 10 ms, for one ear. Two passes of a plain resonant filter. */
  const band = (x) => {
    const w = (2 * Math.PI * 4200) / RATE, al = Math.sin(w) / (2 * 1.1), a0 = 1 + al, b = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
    const pass = (s) => { const y = new Float32Array(s.length); for (let i = 2; i < s.length; i++) y[i] = b * (s[i] - s[i - 2]) - a1 * y[i - 1] - a2 * y[i - 2]; return y; };
    const y = pass(pass(x)), n = Math.round(RATE / 100), out = [];
    for (let i = 0; i + n <= y.length; i += n) { let e = 0; for (let k = 0; k < n; k++) e += y[i + k] ** 2; out.push(e / n); }
    return out;
  };
  /** What stands out of the rain: how much louder on the right (dB), how loud, how far above the rain (dB). */
  const hear = ([l, r]) => {
    const L = band(l), R = band(r), sum = L.map((v, i) => v + R[i]);
    const floor = (a) => [...a].sort((p, q) => p - q)[Math.floor(a.length * 0.4)];
    const f = floor(sum), fl = floor(L), fr = floor(R);
    const top = sum.map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 16).map((p) => p[1]);
    const over = (a, base) => Math.max(1e-12, top.reduce((s, i) => s + a[i], 0) / top.length - base);
    return { side: 10 * Math.log10(over(R, fr) / over(L, fl)), loud: 10 * Math.log10(over(sum, f)), clear: 10 * Math.log10(top.reduce((s, i) => s + sum[i], 0) / top.length / f) };
  };
  const r = random(args.seed * 7919 + 3);
  const world = { riverX: -9, dog: { x: 12, y: -55 }, walls: [], girl: null };
  const a = r() * Math.PI * 2, far = 14 + r() * 10;
  world.girl = { x: Math.max(-6, Math.sin(a) * far), y: Math.cos(a) * far };
  const me = { x: 0, y: 0, heading: Math.floor(r() * 12) * 30 };
  const start = bearing(me, world.girl);
  let turns = 0, listens = 0, steps = 0, first = null;
  const ear = async () => {
    listens++;
    const s = await listen(me, world, { ...args, seed: args.seed * 100 + listens });
    if (args.mono) { const m = s[0].map((v, i) => (v + s[1][i]) / 2); return hear([m, m]); }
    const h = hear(s);
    first ??= h.clear;
    return h;
  };
  const turn = (d) => { me.heading += d; turns += Math.abs(d) / 30; };
  const walk = (m) => { const h = (me.heading * Math.PI) / 180; me.x = Math.max(-7.5, me.x + Math.sin(h) * m); me.y += Math.cos(h) * m; steps += m; };
  const found = () => bearing(me, world.girl).far < 2;
  while (!found() && listens < 36) {
    if (args.byLoudness) {
      // One ear: turn all the way round, remember where it was loudest, go there.
      let best = -Infinity, at = 0;
      for (let i = 0; i < 6; i++) { const h = await ear(); if (h.loud > best) { best = h.loud; at = i; } turn(60); }
      turn(at <= 3 ? at * 60 : (at - 6) * 60);
    } else {
      // Two ears: turn towards the louder ear until they agree. Then one turn more tells front from back.
      // Nothing to be heard? Look round for it before believing anything.
      for (let i = 0; i < 3; i++) { if ((await ear()).clear > 2.6) break; turn(90); }
      for (let i = 0; i < 7; i++) { const h = await ear(); if (Math.abs(h.side) < 2.5) break; turn(h.side > 0 ? 30 : -30); }
      turn(30);
      const h = await ear();
      // If she is ahead, turning right leaves her on the left. If she is behind, on the right.
      turn(h.side > 0 ? 150 : -30);
    }
    for (let m = 0; m < 4 && !found(); m++) walk(1);
  }
  return { found: found(), listens, turns: Math.round(turns), metres: steps, straight: +start.far.toFixed(1), firstAngle: Math.round(start.angle), firstClear: first && +first.toFixed(1), leftAt: +bearing(me, world.girl).far.toFixed(1) };
}

/** What the two ways of placing a sound give the ears, all round the head. */
async function measure(kind) {
  const { listen, RATE } = await import('./sound.js');
  const out = [];
  for (let angle = 0; angle < 360; angle += 30) {
    const a = (angle * Math.PI) / 180, world = { riverX: -4000, dog: { x: 0, y: -9000 }, walls: [], girl: { x: Math.sin(a) * 6, y: Math.cos(a) * 6 } };
    const [l, r] = await listen({ x: 0, y: 0, heading: 0 }, world, { kind, rainLevel: 0, seconds: 1.4, only: 'bell' });
    const e = (x) => x.reduce((s, v) => s + v * v, 0);
    // Brightness: energy of the difference signal against the signal, a cheap stand-in for a spectral centroid.
    const bright = (x) => { let d = 0; for (let i = 1; i < x.length; i++) d += (x[i] - x[i - 1]) ** 2; return (Math.sqrt(d / e(x)) * RATE) / (2 * Math.PI); };
    const env = (x) => { const y = new Float32Array(x.length); let s = 0; for (let i = 0; i < x.length; i++) { s += (Math.abs(x[i]) - s) * 0.12; y[i] = s; } return y; };
    const L = env(l), R = env(r);
    let best = -1, lag = 0;
    for (let k = -44; k <= 44; k++) { let c = 0; for (let i = 50; i < L.length - 50; i += 2) c += L[i] * R[i + k]; if (c > best) { best = c; lag = k; } }
    out.push({ angle, rightLouderDb: +(10 * Math.log10(e(r) / e(l))).toFixed(1), rightLaterUs: Math.round((lag / RATE) * 1e6), levelDb: +(10 * Math.log10((e(l) + e(r)) / l.length)).toFixed(1), brightHz: Math.round(bright(l.map((v, i) => v + r[i]))) });
  }
  return out;
}

/** Clap between a near wall and an open side. From the late sound alone: which side is the wall, and how far? */
async function echo({ kind, wallX }) {
  const { listen, RATE } = await import('./sound.js');
  const world = { riverX: -4000, dog: { x: 0, y: -9000 }, girl: { x: 0, y: 9000 }, walls: [{ x: wallX, y0: -50, y1: 50 }] };
  const [l, r] = await listen({ x: 0, y: 0, heading: 0 }, world, { kind, seconds: 0.6, only: 'rain', clapAt: 0.1, rainLevel: 0.15 });
  // One's own clap is the same in both ears, so the difference between them is the wall.
  const d = l.map((v, i) => v - r[i]);
  const from = Math.round(0.103 * RATE), to = Math.round(0.2 * RATE), n = 44;
  let best = 0, at = 0;
  const e = (x, i) => { let s = 0; for (let k = 0; k < n; k++) s += x[i + k] ** 2; return s; };
  for (let i = from; i < to; i += 11) { const v = e(d, i); if (v > best) { best = v; at = i; } }
  const wide = (x) => { let s = 0; for (let k = -22; k < 88; k++) s += x[at + k] ** 2; return s; };
  return { wallX, saidSide: wide(r) > wide(l) ? 'right' : 'left', saidMetres: +(((at / RATE - 0.1) * 343) / 2).toFixed(1) };
}

/** Thirty seconds of the moment, for people with ears: still, a turn to the right, then walking to her. */
async function moment() {
  const { night, bearing, RATE } = await import('./sound.js');
  const ctx = new OfflineAudioContext(2, 34 * RATE, RATE), world = { riverX: -9, dog: { x: 12, y: -55 }, walls: [], girl: { x: 14, y: 17 } };
  const n = night(ctx, world, {}), me = { x: 0, y: 0, heading: 0 };
  n.move(me, true);
  for (let t = 4; t < 33; t += 2.6) for (let i = 0; i < 3; i++) n.ring(t + i * 0.4);
  for (const t of [2, 11, 19, 28]) n.bark(t);
  n.rain(0.4, 3);
  let walking = false, next = 0;
  for (let q = 0; q < 34; q += 0.128) {
    ctx.suspend(q).then(() => {
      if (q > 13 && me.heading === 0) { me.heading = 30; n.step(q); }
      if (q > 14 && !walking) { walking = true; n.rain(1, 1); }
      if (walking && bearing(me, world.girl).far > 1.5) {
        const a = Math.atan2(world.girl.x - me.x, world.girl.y - me.y);
        me.x += Math.sin(a) * 1.1 * 0.128;
        me.y += Math.cos(a) * 1.1 * 0.128;
        if (q > next) { n.step(q); next = q + 0.55; }
      }
      n.move(me);
      ctx.resume();
    });
  }
  const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1);
  let s = '';
  const pcm = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
  const bytes = new Uint8Array(pcm.buffer);
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

const pages = await Promise.all([0, 1, 2, 3].map(async () => { const p = await browser.newPage(); await p.goto(url); return p; }));
async function all(jobs) {
  const out = Array(jobs.length);
  let next = 0;
  await Promise.all(pages.map(async (p) => { while (next < jobs.length) { const i = next++; out[i] = await p.evaluate(jobs[i][0], jobs[i][1]); } }));
  return out;
}
const N = 16, started = Date.now();
const seeds = Array.from({ length: N }, (_, i) => i + 1);
// Standing still for a moment thins the rain: 0.4 is what is left of it. 1 is the rain of someone who walks on.
const STILL = 0.4;
const ways = {
  'two ears, standing still to listen': { kind: 'hrtf', rainLevel: STILL },
  'the same, our own head': { kind: 'head', rainLevel: STILL },
  'two ears, never standing still': { kind: 'hrtf', rainLevel: 1 },
  'control: the bell is silent': { kind: 'hrtf', bell: 0, rainLevel: STILL },
  'one ear or a speaker, nothing done for it': { kind: 'hrtf', mono: true, byLoudness: true, rainLevel: STILL },
  'one ear or a speaker, facing makes it louder': { kind: 'hrtf', mono: true, byLoudness: true, oneEar: true, rainLevel: STILL },
};
if (process.argv[2] === 'moment') {
  const pcm = Buffer.from(await pages[0].evaluate(moment), 'base64'), h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(process.argv[3], Buffer.concat([h, pcm]));
  process.exit(0);
}
const results = {};
for (const [name, options] of Object.entries(ways)) {
  const runs = await all(seeds.map((seed) => [trial, { ...options, seed }]));
  const ok = runs.filter((r) => r.found), mean = (f) => +(ok.reduce((s, r) => s + f(r), 0) / (ok.length || 1)).toFixed(1);
  results[name] = { found: `${ok.length}/${N}`, meanListens: mean((r) => r.listens), meanTurns: mean((r) => r.turns), walkedOverStraight: mean((r) => r.metres / r.straight), faintestClearDb: Math.min(...runs.map((r) => r.firstClear ?? 99)), runs };
  console.log(name, JSON.stringify({ ...results[name], runs: undefined }), `${Math.round((Date.now() - started) / 1000)} s`);
  for (const r of runs.filter((q) => !q.found).slice(0, 4)) console.log('   lost', JSON.stringify(r));
}
const heads = { hrtf: await pages[0].evaluate(measure, 'hrtf'), head: await pages[0].evaluate(measure, 'head') };
for (const k of Object.keys(heads)) { console.log(k); console.table(heads[k]); }
const echoes = await all([-6, -3, -2, 2, 3, 6].map((wallX) => [echo, { kind: 'hrtf', wallX }]));
console.table(echoes);
writeFileSync(new URL('results/bot.json', here), `${JSON.stringify({ note: 'random starts; the bell 14 to 24 m away; the bot hears only the rendered stereo', results, heads, echoes }, null, 1)}\n`);
await browser.close();
server.close();
