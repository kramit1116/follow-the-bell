// Sound as light, for someone who cannot hear it. You are a small still point; every sound is light at its
// bearing around you, as strong as it would be at the ear. It is drawn from the same list the sound is made
// from, and nothing the rain would drown is ever drawn.
import type { Event, Ground, Reach } from '../core/engine.ts';
import { answers, type Wall, type Listener } from '../core/world.ts';

export type Voice = 'bell' | 'dog' | 'tap' | 'gutter' | 'frogs' | 'wedding';

/** Something that has just sounded, and how long ago. */
export interface Ping { kind: Voice | 'echo' | 'hollow' | 'clap'; angle: number; far: number; age: number }
export interface View { reaches: Reach[]; pings: Ping[]; ground: { kind: Ground; age: number } | null; rain: number }

export const COLOUR = { bell: [217, 154, 60], tap: [110, 170, 230], dog: [200, 100, 110], river: [40, 120, 85], echo: [255, 250, 140], hollow: [95, 105, 190], clap: [120, 140, 210], gutter: [120, 200, 190], frogs: [150, 200, 60], wedding: [190, 120, 200], brick: [200, 90, 60], mud: [130, 100, 70], grass: [90, 170, 70], gravel: [150, 150, 165], wood: [190, 140, 90] } as const;
const LIFE = { bell: 1.4, dog: 1.2, tap: 1.0, gutter: 1.0, frogs: 0.9, wedding: 2.0, echo: 1.6, hollow: 1.6, clap: 1.0 };

/** How clearly a voice stands out of the rain, 0 when it is drowned. */
export function clear(kind: Voice, far: number, rain: number): number {
  const reach = { bell: 34, dog: 90, tap: 26, gutter: 22, frogs: 30, wedding: 160 }[kind] * (1.25 - rain);
  return far >= reach ? 0 : Math.min(1, 0.35 + (1 - far / reach));
}

/** Nearer is closer to you; far things crowd toward the edge but stay apart. */
export const radius = (far: number, size: number) => size * (0.08 + 0.36 * (1 - Math.exp(-far / 9)));

/** The echoes of a clap: where each wall answers from, and where an opening lets it go. */
export function echoes(me: Listener, walls: Wall[] = []): Ping[] {
  return answers(me, walls).map((a) => ({ kind: a.hollow ? 'hollow' : 'echo', angle: a.angle, far: a.far, age: 0 }));
}

/** What a moment's sounds add to the picture. */
export function glint(events: Event[], reaches: Reach[], me: Listener, walls: Wall[] | undefined, pings: Ping[], ground: View['ground']): View['ground'] {
  for (const e of events) {
    const kind = e.type === 'ring' || e.type === 'bleat' ? 'bell' : e.type === 'bark' ? 'dog' : e.type === 'drip' ? 'tap'
      : e.type === 'gutter' || e.type === 'frogs' || e.type === 'wedding' ? e.type : null;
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

  // Running water: one long, quiet ribbon along its side.
  for (const kind of ['river', 'roar'] as const) {
    const parts = view.reaches.filter((r) => r.kind === kind);
    if (!parts.length) continue;
    // The middle of the places it is heard from.
    const mid = (Math.atan2(...(['sin', 'cos'].map((f) => parts.reduce((sum, r) => sum + Math[f as 'sin' | 'cos']((r.angle * Math.PI) / 180) / Math.max(1, r.far), 0)) as [number, number])) * 180) / Math.PI;
    c.strokeStyle = paint(COLOUR.river, 0.45 * behind(mid));
    c.lineWidth = size * 0.035;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x, y, size * 0.47, turn(mid) - 0.9, turn(mid) + 0.9);
    c.stroke();
    c.lineCap = 'butt';
  }
  // Rain is grain over everything: thick as you walk, and thinning to almost nothing when you stand still.
  c.fillStyle = paint([170, 180, 190], 0.14 + 0.18 * view.rain);
  const drops = Math.round(460 * view.rain * view.rain);
  for (let i = 0; i < drops; i++) c.fillRect((i * 127.1 + i * i * 3.7) % w, (i * 311.7 + i * i * 1.3) % h, 1.5, 3 + 4 * view.rain);

  // Her bells are drawn last, over everything else.
  for (const p of [...view.pings].sort((a, b) => Number(a.kind === 'bell') - Number(b.kind === 'bell'))) {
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
    if (p.kind === 'hollow') {
      // An opening: a wide, dim arc, open in the middle, where the clap goes and does not come back.
      c.strokeStyle = paint(COLOUR.hollow, 0.9 * fade);
      c.lineWidth = 4;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(x, y, d, at + side * 0.25, at + side * 0.65, side < 0);
        c.stroke();
      }
      continue;
    }
    const strength = clear(p.kind, p.far, view.rain);
    if (!strength) continue;
    const a = Math.max(0.25, fade) * behind(p.angle) * (0.5 + strength / 2);
    c.strokeStyle = c.fillStyle = paint(COLOUR[p.kind], a);
    const s = size * 0.03;
    if (p.kind === 'bell') {
      // The brightest thing in the night: a lit point, and rings that open from it.
      const gold = paint(COLOUR.bell, Math.max(0.55, fade) * behind(p.angle));
      c.strokeStyle = c.fillStyle = gold;
      c.beginPath();
      c.arc(px, py, s * 0.55, 0, 7);
      c.fill();
      c.lineWidth = 4;
      for (let i = 1; i <= 3; i++) {
        c.beginPath();
        c.arc(px, py, s * i * (0.55 + p.age * 0.6), 0, 7);
        c.stroke();
      }
    } else if (p.kind === 'gutter') {
      for (const o of [-s / 2, s / 2]) c.fillRect(px + o - 2, py - s, 4, s * 2);
    } else if (p.kind === 'frogs') {
      for (const o of [-s, s]) {
        c.beginPath();
        c.arc(px + o, py, s * 0.5, 0, 7);
        c.fill();
      }
    } else if (p.kind === 'wedding') {
      c.lineWidth = 3;
      c.strokeRect(px - s, py - s, s * 2, s * 2);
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
      if (g.kind === 'wood') c.fillRect(gx - 8, gy - 2, 16, 4);
      else if (g.kind === 'brick') c.fillRect(gx - 7, gy - 4, 14, 8);
      else if (g.kind === 'grass') { c.beginPath(); c.moveTo(gx - 3, gy + 6); c.lineTo(gx + 3, gy - 6); c.stroke(); }
      else { c.beginPath(); c.arc(gx, gy, g.kind === 'mud' ? 7 : 3, 0, 7); c.fill(); }
    }
  }
}

/** When things happen in the last minute, in seconds: the light and the sound are both run from this. */
export const LAST = { power: 1.5, cheer: 6, lightOff: 12, click: 16, roof: 17, breath: 20.5, bell: 24, end: 34 } as const;

/**
 * The end of the night by light, `t` seconds in: the fan and the radio and the lane while the lamp is on, the
 * click that takes it all away, rain on your own roof, a breath, and her bell from across the room.
 * Everything swells and fades; nothing flashes. `still` holds the moving things in place.
 */
export function ending(c: CanvasRenderingContext2D, w: number, h: number, t: number, still = false) {
  const { x, y, size } = centre(w, h);
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  const dot = (px: number, py: number, r: number, style: string) => {
    c.fillStyle = style;
    c.beginPath();
    c.arc(px, py, r, 0, 7);
    c.fill();
  };
  const swell = (from: number, length: number) => (t > from && t < from + length ? Math.sin((Math.PI * (t - from)) / length) : 0);

  if (t >= LAST.power && t < LAST.click) {
    const on = Math.min(1, (t - LAST.power) / 2.5);
    const warm = c.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.75);
    warm.addColorStop(0, `rgba(233,170,90,${0.3 * on})`);
    warm.addColorStop(1, `rgba(233,170,90,${0.05 * on})`);
    c.fillStyle = warm;
    c.fillRect(0, 0, w, h);
    // The fan, above: three blades that gather speed.
    const s = t - LAST.power, turned = still ? 0 : s < 3 ? (s * s) / 2 : 4.5 + (s - 3) * 3;
    c.strokeStyle = `rgba(233,216,176,${0.35 * on * Math.min(1, Math.max(0, (LAST.click - t) / 4))})`;
    c.lineWidth = size * 0.03;
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = turned + (i * 2 * Math.PI) / 3, fy = y - size * 0.42;
      c.beginPath();
      c.moveTo(x, fy);
      c.lineTo(x + Math.cos(a) * size * 0.14, fy + Math.sin(a) * size * 0.05);
      c.stroke();
    }
    c.lineCap = 'butt';
    // The radio's tune: each note a mark, higher for a higher note.
    [0, 2, 4, 7, 4, 2, 4, 0, -3, 0, 2, 0].forEach((note, i) => {
      const a = swell(LAST.power + 1.2 + i * 0.32, 1.6);
      if (a) dot(x - size * 0.33 + i * size * 0.06, y + size * 0.3 - note * size * 0.018, size * 0.016, `rgba(150,215,200,${a})`);
    });
    // The lane: many windows' worth of voices, all round, one after another and then again.
    for (let i = 0; i < 36; i++) {
      const a = swell(LAST.power + 0.3 + (i % 18) * 0.07 + (i < 18 ? 0 : 1.6) + (i % 3) * 0.4, 3);
      if (!a) continue;
      const at = i * 2.4, d = size * (0.34 + 0.12 * ((i * 7) % 5) / 4);
      dot(x + Math.cos(at) * d, y + Math.sin(at) * d * 1.3, size * 0.012 + size * 0.022 * a, `rgba(240,200,130,${0.8 * a})`);
    }
  }
  if (t >= LAST.roof) {
    // The tin roof over your head, and the rain that lands on it, thinner as the night settles.
    // On a wide screen half a size up is the upper edge itself: keep room for the drops above the tin.
    const top = Math.max(y - size * 0.5, size * 0.16 + Math.max(7, size / 40) + 5), fade = Math.min(1, (t - LAST.roof) / 1.5) * Math.max(0.35, 1 - (t - LAST.roof) / 24);
    c.strokeStyle = `rgba(150,160,175,${0.6 * fade})`;
    c.lineWidth = 2;
    c.beginPath();
    for (let px = 0; px <= w; px += 6) c.lineTo(px, top + (px % 24 < 12 ? -3 : 3));
    c.stroke();
    // Big enough to be seen across a laptop screen, and no thinner than before on a phone.
    const wide = Math.max(1.5, size / 220), long = Math.max(7, size / 40);
    c.fillStyle = `rgba(185,195,210,${0.75 * fade})`;
    for (let i = 0; i < 60; i++) {
      const fall = still ? 0.6 : (t * (1.3 + (i % 5) * 0.1) + i * 0.37) % 1;
      c.fillRect((i * 127.1 + i * i * 3.7) % w, top - size * 0.16 * (1 - fall) - long - 2, wide, long);
    }
  }
  const breath = swell(LAST.breath, 3);
  if (breath) dot(x, y, 6 + size * 0.09 * breath, `rgba(233,216,176,${0.22 * breath})`);
  dot(x, y, 6, '#e9d8b0');
  if (t >= LAST.bell) {
    // Her bell, once, on your right: rings that open and fade, and then only where she lies.
    const age = t - LAST.bell, at = (70 - 90) * (Math.PI / 180), d = radius(4, size);
    const px = x + Math.cos(at) * d, py = y + Math.sin(at) * d, s = size * 0.03;
    const glow = Math.max(0, 1 - age / 4);
    dot(px, py, s * 0.55, `rgba(${COLOUR.bell},${0.45 + 0.55 * glow})`);
    if (glow) {
      c.strokeStyle = `rgba(${COLOUR.bell},${glow})`;
      c.lineWidth = 4;
      for (let i = 1; i <= 3; i++) {
        c.beginPath();
        c.arc(px, py, s * i * (0.7 + (still ? 0.3 : Math.min(age, 4) * 0.45)), 0, 7);
        c.stroke();
      }
    }
  }
}
