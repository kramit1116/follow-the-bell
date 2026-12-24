// Can someone who hears only the two ear signals find her? `npm run bot`. The bot plays the real game: the same
// rules, the same sound. It knows only what a player knows: what it hears, what is said, and what it pressed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0 }, logLevel: 'silent' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();

async function trial(args) {
  const { begin, step, reaches } = await import('/src/core/river.ts');
  const { hear, RATE } = await import('/tools/night-page.ts');
  const hz = args.deep ? 1300 : 4200;
  /** Energy round the bell's own pitch in frames of 10 ms, for one ear. */
  const band = (x) => {
    const w = (2 * Math.PI * hz) / RATE, al = Math.sin(w) / (2 * 1.1), a0 = 1 + al, b = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
    const pass = (s) => { const y = new Float32Array(s.length); for (let i = 2; i < s.length; i++) y[i] = b * (s[i] - s[i - 2]) - a1 * y[i - 1] - a2 * y[i - 2]; return y; };
    const y = pass(pass(x)), n = Math.round(RATE / 100), out = [];
    for (let i = 0; i + n <= y.length; i += n) { let e = 0; for (let k = 0; k < n; k++) e += y[i + k] ** 2; out.push(e / n); }
    return out;
  };
  /** What stands out of the rain: how much louder on the right (dB), and how far above the rain (dB). */
  const judge = (l, r) => {
    const L = band(l), R = band(r), sum = L.map((v, i) => v + R[i]);
    const floor = (a) => [...a].sort((p, q) => p - q)[Math.floor(a.length * 0.4)];
    const f = floor(sum), fl = floor(L), fr = floor(R);
    const top = sum.map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 16).map((p) => p[1]);
    const over = (a, base) => Math.max(1e-12, top.reduce((s, i) => s + a[i], 0) / top.length - base);
    return { side: 10 * Math.log10(over(R, fr) / over(L, fl)), clear: 10 * Math.log10(top.reduce((s, i) => s + sum[i], 0) / top.length / f) };
  };

  let { state } = begin(args.seed);
  let listens = 0, presses = 0, time = 0;
  const said = [];
  const note = (events) => { for (const e of events) if (e.type === 'say') said.push(e.key); };
  const wait = (seconds) => { for (let t = 0; t < seconds && state.phase !== 'found'; t += 0.1) { const r = step(state, null, 0.1); state = r.state; note(r.events); time += 0.1; } };
  const press = (a) => { const r = step(state, a, 0); state = r.state; note(r.events); presses++; };
  const found = () => said.includes('found');
  // Keep the river on the left and walk, until she shouts about a goat; then wait for the silence after.
  press('walk');
  while (!said.includes('goat') && time < 60) wait(0.2);
  while (!said.includes('lost') && time < 90) wait(0.2);
  // Turn a random way first, as a startled person would, so no trial begins lined up.
  for (let i = 0; i < args.seed % 12; i++) press('right');

  const ear = async () => {
    listens++;
    const h = await hear(state, 3, { seed: args.seed * 100 + listens, deep: args.deep, oneEar: args.oneEar, bell: args.bell });
    state = h.state;
    note(h.events);
    time += 3;
    let { left, right } = h;
    if (args.mono) left = right = left.map((v, i) => (v + right[i]) / 2);
    return judge(left, right);
  };
  const turn = (d) => { for (let i = 0; i < Math.abs(d) / 30; i++) press(d > 0 ? 'right' : 'left'); };
  const walk = (seconds) => { press('walk'); wait(seconds); if (state.walking) press('walk'); };

  while (!found() && listens < 40) {
    if (args.mono) {
      // One ear: turn all the way round, remember where it stood out most, go there.
      let best = -Infinity, at = 0;
      for (let i = 0; i < 6 && !found(); i++) { const h = await ear(); if (h.clear > best) { best = h.clear; at = i; } turn(60); }
      turn(at <= 3 ? at * 60 : (at - 6) * 60);
    } else {
      // Nothing to be heard? Look round for it before believing anything.
      for (let i = 0; i < 3 && !found(); i++) { if ((await ear()).clear > 2.6) break; turn(90); }
      // Towards the louder ear until they agree, then one turn more tells front from back.
      for (let i = 0; i < 7 && !found(); i++) { const h = await ear(); if (Math.abs(h.side) < 2.5) break; turn(h.side > 0 ? 30 : -30); }
      turn(30);
      const h = await ear();
      turn(h.side > 0 ? 150 : -30);
    }
    walk(3.6);
  }
  const b = reaches(state)[0];
  return { seed: args.seed, found: found(), listens, presses, seconds: Math.round(time), leftAt: +b.far.toFixed(1) };
}

/** How far the anklet stands above the rain, for someone still and facing her. */
async function clearness({ far, deep }) {
  const { begin } = await import('/src/core/river.ts');
  const { hear, RATE } = await import('/tools/night-page.ts');
  const hz = deep ? 1300 : 4200;
  const state = { ...begin(1).state, phase: 'lost', me: { x: 0, y: 0, heading: 0 }, girl: { x: 0, y: far }, still: 3, ringIn: 0, barkIn: 99 };
  const power = async (bell) => {
    const h = await hear(state, 3, { bell, deep });
    const w = (2 * Math.PI * hz) / RATE, al = Math.sin(w) / (2 * 1.1), b0 = al / (1 + al), a1 = (-2 * Math.cos(w)) / (1 + al), a2 = (1 - al) / (1 + al);
    const out = new Float32Array(h.left.length);
    for (const ch of [h.left, h.right]) {
      const y = new Float32Array(ch.length);
      for (let i = 2; i < ch.length; i++) y[i] = b0 * (ch[i] - ch[i - 2]) - a1 * y[i - 1] - a2 * y[i - 2];
      for (let i = 0; i < ch.length; i++) out[i] += y[i] * y[i];
    }
    const frames = [];
    for (let i = 0; i + 441 <= out.length; i += 441) { let e = 0; for (let k = 0; k < 441; k++) e += out[i + k]; frames.push(e / 441); }
    return frames.sort((p, q) => q - p);
  };
  const ringing = await power(1), quiet = await power(0);
  const top = (a) => a.slice(0, 16).reduce((s, v) => s + v, 0) / 16;
  return { far, deep, clearDb: +(10 * Math.log10(top(ringing) / quiet[Math.floor(quiet.length / 2)])).toFixed(1) };
}

const pages = await Promise.all([0, 1, 2, 3].map(async () => { const p = await browser.newPage(); await p.goto(url); return p; }));
async function all(fn, jobs) {
  const out = Array(jobs.length);
  let next = 0;
  await Promise.all(pages.map(async (p) => { while (next < jobs.length) { const i = next++; out[i] = await p.evaluate(fn, jobs[i]); } }));
  return out;
}
const N = Number(process.env.TRIALS ?? 24);
const seeds = Array.from({ length: N }, (_, i) => i + 1);
const ways = { 'two ears': {}, 'two ears, the deeper bell': { deep: true }, 'one ear, facing makes it louder': { mono: true, oneEar: true }, 'control: the anklet is silent': { bell: 0 } };
const results = {};
for (const [name, options] of Object.entries(ways)) {
  const started = Date.now();
  const runs = await all(trial, seeds.map((seed) => ({ ...options, seed })));
  results[name] = { found: runs.filter((r) => r.found).length, of: N, runs };
  console.log(name, `${results[name].found}/${N}`, `${Math.round((Date.now() - started) / 1000)} s`, 'lost:', runs.filter((r) => !r.found).map((r) => `${r.seed}@${r.leftAt}`).join(' '));
}
const clear = await all(clearness, [14, 24].flatMap((far) => [{ far, deep: false }, { far, deep: true }]));
console.table(clear);
mkdirSync('results', { recursive: true });
writeFileSync('results/bot.json', `${JSON.stringify({ note: 'the real game, heard only as rendered stereo; the night of each seed differs', results, clear }, null, 1)}\n`);
await browser.close();
await server.close();
