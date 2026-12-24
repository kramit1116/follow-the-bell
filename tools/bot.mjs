// Can someone who hears only the two ear signals find her? `npm run bot`. The bot plays the real game: the same
// rules, the same sound. It knows only what a player knows: what it hears, what is said, and what it pressed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { stubborn } from './stubborn.mjs';

const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();

async function trial(args) {
  const { start, step, reaches } = await import('/src/core/engine.ts');
  const { chapter } = await import('/src/core/story.ts');
  const { hear, feet, RATE } = await import('/tools/night-page.ts');
  // Looking for the pump, it listens at the pitch of falling water.
  let hz = args.deep ? 1300 : 4200;
  /** Energy round one pitch in frames, for one ear: two passes of a plain resonant filter. */
  const band = (x, at = hz, q = 1.1, ms = 10) => {
    const w = (2 * Math.PI * at) / RATE, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
    const pass = (s) => { const y = new Float32Array(s.length); for (let i = 2; i < s.length; i++) y[i] = b * (s[i] - s[i - 2]) - a1 * y[i - 1] - a2 * y[i - 2]; return y; };
    const y = pass(pass(x)), n = Math.round((RATE * ms) / 1000), out = [];
    for (let i = 0; i + n <= y.length; i += n) { let e = 0; for (let k = 0; k < n; k++) e += y[i + k] ** 2; out.push(e / n); }
    return out;
  };
  const floor = (a, p = 0.4) => [...a].sort((u, v) => u - v)[Math.floor(a.length * p)];
  /** What stands out of the rain: how much louder on the right (dB), and how far above the rain (dB). */
  const judge = (l, r) => {
    const L = band(l), R = band(r), sum = L.map((v, i) => v + R[i]);
    const f = floor(sum), fl = floor(L), fr = floor(R);
    const top = sum.map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 16).map((p) => p[1]);
    const over = (a, base) => Math.max(1e-12, top.reduce((s, i) => s + a[i], 0) / top.length - base);
    return { side: 10 * Math.log10(over(R, fr) / over(L, fl)), clear: 10 * Math.log10(top.reduce((s, i) => s + sum[i], 0) / top.length / f) };
  };

  /** What a footstep sounds like: where its energy stands above the rain, and how long it lasts. */
  const shape = (x) => {
    const rows = [300, 700, 2300, 6000].map((at) => {
      const frames = band(x, at, 1.2, 5), base = floor(frames, 0.5);
      return frames.map((v) => Math.max(0, v - 2 * base));
    });
    const energy = rows.map((r) => r.reduce((s, v) => s + v, 0));
    const total = energy.reduce((s, v) => s + v, 1e-12);
    const all = rows[0].map((_, i) => rows.reduce((s, r) => s + r[i], 0));
    const top = Math.max(...all);
    return [...energy.map((e) => e / total), all.filter((v) => v > top * 0.08).length / 60];
  };
  const GROUNDS = ['brick', 'mud', 'grass', 'gravel'];
  if (!window.learnt) {
    // It is shown each ground ten times before it has to name one.
    window.learnt = {};
    for (const g of GROUNDS) {
      const seen = [];
      for (let i = 0; i < 10; i++) seen.push(shape(await feet(g, 900 + i)));
      window.learnt[g] = seen[0].map((_, k) => seen.reduce((s, v) => s + v[k], 0) / seen.length);
    }
  }
  const name = (x) => { const v = shape(x); const d = (g) => window.learnt[g].reduce((s, m, k) => s + (m - v[k]) ** 2, 0); return GROUNDS.reduce((a, b) => (d(b) < d(a) ? b : a)); };
  if (args.grounds) {
    const right = {};
    for (const g of GROUNDS) {
      right[g] = 0;
      for (let i = 0; i < 25; i++) if (name(await feet(g, 100 + i)) === g) right[g]++;
    }
    return right;
  }

  const n = args.chapter;
  const c = chapter(n, args.seed);
  const opening = start(c, args.seed);
  let { state } = opening;
  let listens = 0, time = 0;
  const said = opening.events.filter((e) => e.type === 'say').map((e) => e.key);
  const note = (events) => { for (const e of events) if (e.type === 'say') said.push(e.key); };
  const wait = (seconds) => { for (let t = 0; t < seconds && state.stage !== 'done'; t += 0.1) { const r = step(c, state, null, 0.1); state = r.state; note(r.events); time += 0.1; } };
  const press = (a) => { const r = step(c, state, a, 0); state = r.state; note(r.events); };
  const turn = (d) => { for (let i = 0; i < Math.abs(d) / 30; i++) press(d > 0 ? 'right' : 'left'); };
  const walk = (seconds) => { press('walk'); wait(seconds); if (state.walking) press('walk'); };
  const done = () => state.stage === 'done';

  /**
   * Claps, and listens no finer than a person might: slices of 30 ms. A wall says "tak" (bright, soon), an
   * opening says "hoom" (low, long), and rain alone says neither.
   */
  const clap = async () => {
    const h = await hear(state, 0.8, { seed: args.seed * 100 + ++listens }, true);
    const mid = h.left.map((v, i) => (v + h.right[i]) / 2);
    const rise = (at) => {
      const slices = band(mid, at, 1.5, 30);
      // Before the clap there is only rain; after it, from 60 ms on, whatever answers.
      const rain = Math.max(...slices.slice(1, 6));
      return Math.max(...slices.slice(9, 14)) / rain;
    };
    const wall = rise(2600) > 8;
    return { wall, hollow: !wall && rise(330) > 30 };
  };
  const face = (heading) => turn(((heading - state.me.heading + 540) % 360) - 180);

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

  /** Looks for her by ear until `arrived`, or gives up. */
  const seek = async (arrived, stride) => {
    // With no anklet to hear there is no point in searching for ever.
    for (let round = 0; round < (args.bell === 0 ? 14 : 40) && !arrived(); round++) {
      if (args.mono) {
        // One ear: turn all the way round, remember where it stood out most, go there.
        let best = -Infinity, at = 0;
        for (let i = 0; i < 6 && !arrived(); i++) { const h = await ear(); if (h.clear > best) { best = h.clear; at = i; } turn(60); }
        turn(at <= 3 ? at * 60 : (at - 6) * 60);
      } else {
        // Nothing to be heard? Look round for it before believing anything.
        for (let i = 0; i < 3 && !arrived(); i++) { if ((await ear()).clear > 2.6) break; turn(90); }
        // Towards the louder ear until they agree, then one turn more tells front from back.
        for (let i = 0; i < 7 && !arrived(); i++) { const h = await ear(); if (Math.abs(h.side) < 2.5) break; turn(h.side > 0 ? 30 : -30); }
        turn(30);
        const h = await ear();
        turn(h.side > 0 ? 150 : -30);
      }
      walk(stride);
    }
  };

  if (n === 5) {
    // Keep the river on the left and walk, until she shouts about a goat; then wait for the silence after.
    press('walk');
    while (!said.includes('goat') && time < 60) wait(0.2);
    while (!said.includes('lost') && time < 90) wait(0.2);
    // Turn a random way first, as a startled person would, so no trial begins lined up.
    turn((args.seed % 12) * 30);
    await seek(done, 3.6);
  } else if (n === 3) {
    // Which hand the wall is on is what she said. Go up the lane a few steps at a time, and clap at it.
    const hand = said.includes('laneRight') ? 90 : 270;
    let openings = 0, open = false;
    for (let i = 0; i < 60 && openings < 3 && !done(); i++) {
      walk(0.9);
      face(hand);
      const gap = (await clap()).hollow;
      if (gap && !open) openings++;
      open = gap;
      face(0);
    }
    // Into the middle of it.
    walk(0.7);
    face(hand);
    walk(6);
    await seek(done, 2.4);
  } else if (n === 6) {
    await seek(done, 2);
  } else if (n === 7) {
    turn((args.seed % 12) * 30);
    hz = 850;
    await seek(() => said.includes('atPump') || said.includes('atHome'), 2.4);
    // North to the wall, then along it, clapping, until nothing answers.
    face(0);
    walk(8);
    const tryHere = async () => {
      face(0);
      if ((await clap()).wall) return false;
      walk(7);
      return done();
    };
    const sideways = (heading, seconds) => { face(heading); walk(seconds); };
    for (let i = 0; i < 40 && !done(); i++) {
      if (await tryHere()) break;
      // A widening search: one step right, two left, three right, and so on.
      face(180); walk(0.3);
      sideways(i % 2 ? 270 : 90, 0.55 * (i + 1));
      face(0); walk(1);
    }
  } else if (n === 1) {
    turn((args.seed % 12) * 30);
    await seek(() => said.includes('toGate'), 2.4);
    wait(6);
    await seek(done, 2.4);
  } else {
    // Feel for the brick. Off it: step back, and try the right hand, then the left.
    const under = async () => name(await feet(c.ground(state.me), args.seed * 7 + (listens++ % 50)));
    const back = (seconds) => { turn(180); walk(seconds); turn(180); };
    for (let i = 0; i < 150 && !done(); i++) {
      walk(1);
      if (done() || (await under()) === 'brick') continue;
      back(1);
      for (const side of [90, -180]) {
        turn(side);
        // A side is only the way if the brick goes on for a few steps: a path's own width is not enough.
        walk(3.4);
        if (done() || (await under()) === 'brick') break;
        back(3.4);
      }
    }
  }
  const b = reaches(c, state)[0];
  // If she had to come back for it, it did not find her.
  // At home, walking in by luck does not count: the pump must have been found by ear.
  return { seed: args.seed, found: done() && !said.includes('comingBack') && (n !== 7 || said.includes('atPump')), listens, seconds: Math.round(time), leftAt: +b.far.toFixed(1) };
}

/** How far the anklet stands above the rain, for someone still and facing her. */
async function clearness({ far, deep }) {
  const { start } = await import('/src/core/engine.ts');
  const { chapter } = await import('/src/core/story.ts');
  const { hear, RATE } = await import('/tools/night-page.ts');
  const hz = deep ? 1300 : 4200;
  const state = { ...start(chapter(5, 1), 1).state, stage: 'lost', me: { x: 0, y: 0, heading: 0 }, girl: { x: 0, y: far }, still: 3, ringIn: 0, thingIn: 99 };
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

const open = async () => { const p = await browser.newPage(); await p.goto(url); return p; };
const pages = await Promise.all([0, 1, 2, 3].map(open));
async function all(fn, jobs) {
  const out = Array(jobs.length);
  let next = 0;
  await Promise.all(pages.map(async (_, k) => {
    while (next < jobs.length) {
      const i = next++;
      // A page that has stalled is closed and a fresh one tried.
      out[i] = await stubborn(() => pages[k].evaluate(fn, jobs[i]), 240000, 3, async () => {
        await pages[k].close();
        pages[k] = await open();
      });
    }
  }));
  return out;
}
const N = Number(process.env.TRIALS ?? 24);
const seeds = Array.from({ length: N }, (_, i) => i + 1);
const ways = { 'two ears': {}, 'two ears, the deeper bell': { deep: true }, 'one ear, facing makes it louder': { mono: true, oneEar: true }, 'control: the anklet is silent': { bell: 0 } };
const results = {};
const [grounds] = await all(trial, [{ grounds: true }]);
console.log('grounds named right, of 25 each:', JSON.stringify(grounds));
// `CHAPTERS=3,5 npm run bot` plays only those, so that parts can run side by side; the file is then not written.
const only = process.env.CHAPTERS?.split(',').map(Number);
for (const n of only ?? [1, 2, 3, 5, 6, 7]) {
  // Chapter two is walked by the feet: the ways of hearing her change nothing there.
  // Two is walked by the feet. In three, six and seven the ways of hearing are tried once each with both ears.
  const some = n === 2 ? { 'by the ground underfoot': {} } : n === 3 ? { 'by clapping': {} } : n === 7 ? { 'by the pump and clapping': {} } : n === 6 ? { 'two ears': {}, 'control: the anklet is silent': { bell: 0 } } : ways;
  for (const [name, options] of Object.entries(some)) {
    const started = Date.now();
    const runs = await all(trial, seeds.map((seed) => ({ ...options, seed, chapter: n })));
    const key = `chapter ${n}, ${name}`;
    results[key] = { found: runs.filter((r) => r.found).length, of: N, runs };
    console.log(key, `${results[key].found}/${N}`, `${Math.round((Date.now() - started) / 1000)} s`, 'lost:', runs.filter((r) => !r.found).map((r) => `${r.seed}@${r.leftAt}`).join(' '));
  }
}
const clear = await all(clearness, [14, 24].flatMap((far) => [{ far, deep: false }, { far, deep: true }]));
console.table(clear);
mkdirSync('results', { recursive: true });
if (!only) writeFileSync('results/bot.json', `${JSON.stringify({ note: 'the real game, heard only as rendered stereo; the night of each seed differs', grounds, results, clear }, null, 1)}\n`);
await browser.close();
await server.close();
