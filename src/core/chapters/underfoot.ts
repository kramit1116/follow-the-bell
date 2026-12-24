// Chapter two: underfoot. Keep to the brick path home through the school garden. She walks behind you,
// so listen that she is still there. The path turns twice, and your feet are what tell you.
import { far, inside, stuck, towards, whichWay, type Chapter, type Ground, type Rect, type State } from '../engine.ts';
import { random, type Point } from '../world.ts';

/** The brick path, for a night that turns first to the right. A night that turns left is its mirror. */
const PATH: Rect[] = [
  { x0: -1.3, x1: 1.3, y0: -2, y1: 10 },
  { x0: -1.3, x1: 11.3, y0: 7.4, y1: 10 },
  { x0: 8.7, x1: 11.3, y0: 7.4, y1: 22 },
];
const END = { x: 10, y: 20 };
const sideOf = (seed: number) => (random(seed * 41 + 5)() < 0.5 ? -1 : 1);
const mirror = (p: Point, side: number) => ({ x: p.x * side, y: p.y });

/** What is underfoot. Beside the path: grass along the first stretch, mud along the second, gravel by the third. */
export function groundFor(seed: number, at: Point): Ground {
  const p = mirror(at, sideOf(seed));
  if (PATH.some((r) => inside(p, r))) return 'brick';
  return p.y < 7.4 ? 'grass' : p.x < 8.7 ? 'mud' : 'gravel';
}

/** How far along the path someone has come, and the point of it there. */
function along(s: State): Point[] {
  const side = sideOf(s.seed);
  return [{ x: 0, y: 8.7 }, { x: 10, y: 8.7 }, END].map((p) => mirror(p, side));
}

/** Where the path goes next from here: the corner ahead, or for someone beside it the nearest brick. */
function onward(seed: number, s: State): { aim: string; to: Point } {
  const side = sideOf(seed), p = mirror(s.me, side);
  if (groundFor(seed, s.me) !== 'brick') {
    const near = PATH.map((r) => ({ x: Math.max(r.x0 + 0.6, Math.min(r.x1 - 0.6, p.x)), y: Math.max(r.y0 + 0.6, Math.min(r.y1 - 0.6, p.y)) }))
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]!;
    return { aim: 'back', to: mirror(near, side) };
  }
  const stretch = p.x < 1.3 && p.y < 7.4 ? 0 : p.x < 8.7 ? 1 : 2;
  return { aim: `path${stretch}`, to: along(s)[stretch]! };
}

export function underfoot(seed: number): Chapter {
  return {
    n: 2,
    title: 'c2',
    bounds: { x0: -15, x1: 15, y0: -5, y1: 24 },
    things: [{ kind: 'dog', at: { x: 10 * sideOf(seed), y: 45 }, every: 7 }],
    extras: [{ kind: 'frogs', at: { x: -9 * sideOf(seed), y: 8 }, every: 1.9, shy: 8 }],
    ground: (p) => groundFor(seed, p),
    begin() {
      return { me: { x: 0, y: 0, heading: 0 }, girl: { x: 0, y: -1.2 }, goal: mirror(END, sideOf(seed)), stage: 'path', say: 'pathStart' };
    },
    update(s, dt, emit) {
      const under = groundFor(seed, s.me);
      const wasOff = s.off;
      s.off = under === 'brick' ? 0 : s.off + dt;
      // She names the ground the first time. After that the feet must listen, and she speaks only if they do not.
      const named = () => emit({ type: 'say', key: under === 'grass' ? 'onGrass' : under === 'mud' ? 'onMud' : 'onGravel' });
      if (s.off > 2.5 && wasOff <= 2.5 && !s.told) {
        s.told = 1;
        named();
      } else if (s.off > 12 && wasOff <= 12) named();
      // Someone who is getting nowhere is told which way the path goes.
      const next = onward(seed, s);
      if (stuck(s, dt, 40, next.aim, next.to)) emit({ type: 'say', key: whichWay(s, next.to) });
      // She comes along the brick behind you, and never leaves it.
      if (under === 'brick' && far(s) > 1.4) {
        // The next corner she has not passed, or you.
        const corners = along(s);
        const stretch = (p: Point) => (Math.abs(p.x) < 1.3 && p.y < 10 ? 0 : p.y <= 10 ? 1 : 2);
        const next = stretch(s.girl) < stretch(s.me) ? corners[stretch(s.girl)]! : s.me;
        s.girl = towards(s.girl, next, 1.3 * dt);
      }
      const end = mirror(END, sideOf(seed));
      if (Math.hypot(s.me.x - end.x, s.me.y - end.y) < 2) {
        s.stage = 'done';
        s.walking = false;
        emit({ type: 'hand' });
        emit({ type: 'say', key: 'pathEnd' });
      }
    },
    anklet: (s) => (s.stage !== 'path' ? null : s.walking ? 'walking' : 'calling'),
  };
}
