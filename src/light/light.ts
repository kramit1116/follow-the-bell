// Sound as light, for someone who cannot hear it. You are a small still point; every sound is light at its
// bearing around you, as strong as it would be at the ear. It is drawn from the same list the sound is made
// from, and nothing the rain would drown is ever drawn.
import type { Event, Ground, Reach } from '../core/engine.ts';
import type { Wall, Listener } from '../core/world.ts';

/** Something that has just sounded, and how long ago. */
export interface Ping { kind: 'bell' | 'dog' | 'tap' | 'echo' | 'clap'; angle: number; far: number; age: number }
export interface View { reaches: Reach[]; pings: Ping[]; ground: { kind: Ground; age: number } | null; rain: number }

export const COLOUR = { bell: [217, 154, 60], tap: [110, 170, 230], dog: [200, 100, 110], river: [40, 120, 85], echo: [255, 250, 140], clap: [120, 140, 210], brick: [200, 90, 60], mud: [130, 100, 70], grass: [90, 170, 70], gravel: [150, 150, 165] } as const;
const LIFE = { bell: 1.4, dog: 1.2, tap: 1.0, echo: 1.6, clap: 1.0 };

/** How clearly a voice stands out of the rain, 0 when it is drowned. */
export function clear(kind: 'bell' | 'dog' | 'tap', far: number, rain: number): number {
  const reach = { bell: 34, dog: 90, tap: 26 }[kind] * (1.25 - rain);
  return far >= reach ? 0 : Math.min(1, 0.35 + (1 - far / reach));
}

/** Nearer is closer to you; far things crowd toward the edge but stay apart. */
export const radius = (far: number, size: number) => size * (0.08 + 0.36 * (1 - Math.exp(-far / 9)));

/** The echoes of a clap: where each wall answers from. */
export function echoes(me: Listener, walls: Wall[] = []): Ping[] {
  const out: Ping[] = [];
  for (const w of walls) {
    const along = w.axis === 'x' ? me.y : me.x;
    if (along < w.from || along > w.to) continue;
    const off = w.at - (w.axis === 'x' ? me.x : me.y);
    const to = w.axis === 'x' ? (off > 0 ? 90 : 270) : off > 0 ? 0 : 180;
    out.push({ kind: 'echo', angle: ((to - me.heading + 540) % 360) - 180, far: Math.abs(off), age: 0 });
  }
  // Only the nearest wall in each direction can be heard.
  return out.filter((e) => !out.some((o) => o !== e && o.angle === e.angle && o.far < e.far));
}

/** What a moment's sounds add to the picture. */
export function glint(events: Event[], reaches: Reach[], me: Listener, walls: Wall[] | undefined, pings: Ping[], ground: View['ground']): View['ground'] {
  for (const e of events) {
    const kind = e.type === 'ring' || e.type === 'bleat' ? 'bell' : e.type === 'bark' ? 'dog' : e.type === 'drip' ? 'tap' : null;
    if (kind) {
      const at = reaches.find((r) => r.kind === kind)!;
      pings.push({ kind: e.type === 'bleat' ? 'dog' : kind, angle: at.angle, far: at.far, age: e.type === 'ring' ? -e.delay : 0 });
    } else if (e.type === 'clap') pings.push({ kind: 'clap', angle: 0, far: 0, age: 0 }, ...echoes(me, walls));
    else if (e.type === 'step') ground = { kind: e.ground, age: 0 };
  }
  return ground;
}

/** Moves the picture on by `dt` seconds and drops what has faded. */
export function age(pings: Ping[], ground: View['ground'], dt: number): Ping[] {
  if (ground) ground.age += dt;
  for (const p of pings) p.age += dt;
  return pings.filter((p) => p.age < LIFE[p.kind]);
}

export const centre = (w: number, h: number) => ({ x: w / 2, y: h * 0.5, size: Math.min(w, h) });

export function draw(c: CanvasRenderingContext2D, w: number, h: number, view: View) {
  const { x, y, size } = centre(w, h);
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  const paint = ([r, g, b]: readonly number[], a: number) => `rgba(${r},${g},${b},${a})`;
  /** Screen angle of a bearing: straight up is ahead. Behind is dimmer, as it is duller to the ear. */
  const turn = (angle: number) => (angle - 90) * (Math.PI / 180);
  const behind = (angle: number) => (Math.abs(angle) > 90 ? 0.6 : 1);

  // Running water: a long slow ribbon along its side.
  for (const r of view.reaches) {
    if (r.kind !== 'river' && r.kind !== 'roar') continue;
    c.strokeStyle = paint(COLOUR.river, 0.5 * behind(r.angle));
    c.lineWidth = size * 0.05;
    c.beginPath();
    c.arc(x, y, size * 0.47, turn(r.angle) - 0.3, turn(r.angle) + 0.3);
    c.stroke();
  }
  // Rain is fine grain over everything, and thins when you stand still.
  c.fillStyle = paint([170, 180, 190], 0.28);
  const drops = Math.round(260 * view.rain);
  for (let i = 0; i < drops; i++) c.fillRect((i * 127.1 + i * i * 3.7) % w, (i * 311.7 + i * i * 1.3) % h, 1.5, 4);

  for (const p of view.pings) {
    const fade = 1 - p.age / LIFE[p.kind];
    if (fade <= 0 || p.age < 0) continue;
    if (p.kind === 'clap') {
      c.strokeStyle = paint(COLOUR.clap, 0.4 * fade);
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, size * 0.08 + p.age * size * 0.4, 0, 7);
      c.stroke();
      continue;
    }
    const at = turn(p.angle), d = radius(p.far, size), px = x + Math.cos(at) * d, py = y + Math.sin(at) * d;
    if (p.kind === 'echo') {
      // A bright stroke where a wall sends the clap back.
      c.strokeStyle = paint(COLOUR.echo, fade);
      c.lineWidth = 7;
      c.beginPath();
      c.arc(x, y, d, at - 0.35, at + 0.35);
      c.stroke();
      continue;
    }
    const strength = clear(p.kind, p.far, view.rain);
    if (!strength) continue;
    const a = Math.max(0.25, fade) * behind(p.angle) * (0.5 + strength / 2);
    c.strokeStyle = c.fillStyle = paint(COLOUR[p.kind], a);
    const s = size * 0.03;
    if (p.kind === 'bell') {
      // Three small rings that open.
      c.lineWidth = 3;
      for (let i = 1; i <= 3; i++) {
        c.beginPath();
        c.arc(px, py, (s * i * (0.7 + p.age)) / 2.2, 0, 7);
        c.stroke();
      }
    } else if (p.kind === 'dog') {
      // Two short wedges.
      for (const o of [-s, s * 0.6]) {
        c.beginPath();
        c.moveTo(px + o, py - s);
        c.lineTo(px + o + s * 0.9, py);
        c.lineTo(px + o, py + s);
        c.fill();
      }
    } else {
      // A drop.
      c.beginPath();
      c.arc(px, py, s * (0.5 + p.age * 0.5), 0, 7);
      c.fill();
    }
  }

  // You, and what is under your feet: a different mark for each ground.
  c.fillStyle = '#e9d8b0';
  c.beginPath();
  c.arc(x, y, 6, 0, 7);
  c.fill();
  const g = view.ground;
  if (g && g.age < 0.6) {
    c.strokeStyle = c.fillStyle = paint(COLOUR[g.kind], 1 - g.age);
    c.lineWidth = 3;
    const gy = y + 28;
    for (let i = -1; i <= 1; i++) {
      const gx = x + i * 18;
      if (g.kind === 'brick') c.fillRect(gx - 7, gy - 4, 14, 8);
      else if (g.kind === 'grass') { c.beginPath(); c.moveTo(gx - 3, gy + 6); c.lineTo(gx + 3, gy - 6); c.stroke(); }
      else { c.beginPath(); c.arc(gx, gy, g.kind === 'mud' ? 7 : 3, 0, 7); c.fill(); }
    }
  }
}
