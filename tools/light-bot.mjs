// Can someone who sees only the light finish every chapter? `npm run light-bot`. The bot plays the real game and
// draws the real picture; all it is given back is pixels, the words that are shown, and what it pressed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch();

async function trial({ chapter: n, seed, dark }) {
  const { start, step, reaches, rainLevel } = await import('/src/core/engine.ts');
  const { chapter } = await import('/src/core/story.ts');
  const { draw, glint, age, centre, radius, COLOUR } = await import('/src/light/light.ts');
  const W = 390, H = 780;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const c = chapter(n, seed);
  const opening = start(c, seed);
  let state = opening.state, pings = [], ground = null, time = 0;
  // What is said first is shown first.
  const said = opening.events.filter((e) => e.type === 'say').map((e) => e.key);
  const picture = () => draw(ctx, W, H, { reaches: reaches(c, state), pings, ground, rain: rainLevel(state) });
  const tick = (action, dt) => {
    const r = step(c, state, action, dt);
    state = r.state;
    ground = glint(r.events, reaches(c, state), state.me, c.walls, pings, ground);
    pings = age(pings, ground, dt);
    time += dt;
    for (const e of r.events) if (e.type === 'say') said.push(e.key);
  };
  const press = (a) => tick(a, 0);
  const wait = (s) => { for (let t = 0; t < s && state.stage !== 'done'; t += 0.1) tick(null, 0.1); };
  const turn = (d) => { for (let i = 0; i < Math.abs(d) / 30; i++) press(d > 0 ? 'right' : 'left'); };
  const face = (h) => turn(((h - state.me.heading + 540) % 360) - 180);
  const walk = (s) => { press('walk'); wait(s); if (state.walking) press('walk'); };
  const done = () => state.stage === 'done';
  const { x: cx, y: cy, size } = centre(W, H);

  /** Pixels of one colour's hue, brighter than the rain: their middle, as bearing and distance from you. */
  const find = (colour, minimum = 12, ahead = false) => {
    if (dark) ctx.fillRect(0, 0, W, H);
    else picture();
    const d = ctx.getImageData(0, 0, W, H).data, [r0, g0, b0] = colour;
    const norm = Math.hypot(r0, g0, b0);
    let sx = 0, sy = 0, n_ = 0;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], l = Math.hypot(r, g, b);
        // The same hue at any strength, well away from you and your footmarks.
        if (l < 45 || (r * r0 + g * g0 + b * b0) / (l * norm) < 0.995 || Math.hypot(x - cx, y - cy - 14) < 36) continue;
        // A wall behind or beside you answers too: for a clap, look only ahead.
        if (ahead && !(cy - y > 1.2 * Math.abs(x - cx))) continue;
        sx += x - cx; sy += y - cy; n_++;
      }
    }
    if (n_ < minimum) return null;
    return { angle: (Math.atan2(sx / n_, -sy / n_) * 180) / Math.PI, d: Math.hypot(sx / n_, sy / n_) };
  };
  /** Watches for a while, and says where a colour was last clearly seen. */
  const watch = (colour, seconds) => {
    let seen = null;
    for (let t = 0; t < seconds && !done(); t += 0.3) { wait(0.3); seen = find(colour) ?? seen; }
    return seen;
  };
  const follow = (colour, until, stride = 1.8) => {
    for (let i = 0; i < 80 && !until(); i++) {
      const at = watch(colour, 3);
      if (!at) { turn(90); walk(1); continue; }
      turn(Math.round(at.angle / 30) * 30);
      walk(stride);
    }
  };
  /** The mark under your feet, by its colour. */
  const under = () => {
    picture();
    if (dark) return 'brick';
    const d = ctx.getImageData(Math.round(cx) - 28, Math.round(cy) + 20, 56, 18).data;
    const score = { brick: 0, mud: 0, grass: 0, gravel: 0 };
    for (let i = 0; i < d.length; i += 4) {
      const l = Math.hypot(d[i], d[i + 1], d[i + 2]);
      if (l < 50) continue;
      for (const k of Object.keys(score)) { const [r, g, b] = COLOUR[k]; if ((d[i] * r + d[i + 1] * g + d[i + 2] * b) / (l * Math.hypot(r, g, b)) > 0.997) score[k]++; }
    }
    return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  };

  if (n === 1) {
    follow(COLOUR.bell, () => said.includes('toGate'));
    wait(6);
    follow(COLOUR.bell, done);
  } else if (n === 2) {
    const back = (s) => { turn(180); walk(s); turn(180); };
    for (let i = 0; i < 150 && !done(); i++) {
      walk(1);
      if (done() || under() === 'brick') continue;
      back(1);
      for (const side of [90, -180]) { turn(side); walk(3.4); if (done() || under() === 'brick') break; back(3.4); }
    }
  } else if (n === 3) {
    const hand = said.includes('laneRight') ? 90 : 270;
    let openings = 0, open = false;
    /** Claps, and looks for the bright stroke ahead. */
    const answers = () => {
      press('clap');
      wait(0.2);
      const at = find(COLOUR.echo, 15, true);
      wait(1.6);
      return !!at && at.d < radius(4, size);
    };
    for (let i = 0; i < 60 && openings < 3 && !done(); i++) {
      walk(0.9);
      face(hand);
      const gap = !answers();
      if (gap && !open) openings++;
      open = gap;
      face(0);
    }
    walk(0.7);
    face(hand);
    walk(6);
    follow(COLOUR.bell, done);
  } else if (n === 5) {
    press('walk');
    while (!said.includes('lost') && time < 90) wait(0.2);
    turn((seed % 12) * 30);
    follow(COLOUR.bell, done, 3);
  } else if (n === 6) follow(COLOUR.bell, done);
  else {
    follow(COLOUR.tap, () => said.includes('atPump') || done());
    face(0);
    walk(8);
    const tryHere = () => {
      face(0);
      press('clap');
      wait(0.2);
      const at = find(COLOUR.echo, 15, true);
      wait(1.6);
      if (at && at.d < radius(6, size)) return false;
      walk(7);
      return done();
    };
    for (let i = 0; i < 40 && !done(); i++) {
      if (tryHere()) break;
      face(180); walk(0.3);
      face(i % 2 ? 270 : 90); walk(0.55 * (i + 1));
      face(0); walk(1);
    }
  }
  // If she had to come back for it, it did not find her.
  // At home, walking in by luck does not count: the pump must have been seen.
  return { seed, found: done() && !said.includes('comingBack') && (n !== 7 || said.includes('atPump')), seconds: Math.round(time) };
}

const page = await browser.newPage();
await page.goto(server.resolvedUrls.local[0]);
const N = Number(process.env.TRIALS ?? 24);
const results = {};
const only = process.env.CHAPTERS?.split(',').map(Number);
for (const n of only ?? [1, 2, 3, 5, 6, 7]) {
  for (const dark of [false, true]) {
    const runs = [];
    for (let seed = 1; seed <= (dark ? Math.min(N, 6) : N); seed++) runs.push(await page.evaluate(trial, { chapter: n, seed, dark }));
    const key = `chapter ${n}${dark ? ', control: a black screen' : ''}`;
    results[key] = { found: runs.filter((r) => r.found).length, of: runs.length, runs };
    console.log(key, `${results[key].found}/${runs.length}`, 'lost:', runs.filter((r) => !r.found).map((r) => r.seed).join(' '));
  }
}
mkdirSync('results', { recursive: true });
if (!only) writeFileSync('results/light.json', `${JSON.stringify({ note: 'the real game, seen only as the drawn picture', results }, null, 1)}\n`);
await browser.close();
await server.close();
