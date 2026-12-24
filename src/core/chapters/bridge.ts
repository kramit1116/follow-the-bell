// Chapter six: the bridge. The water roars and your ears are no use for it. She has the lightning and sees in
// flashes: she goes ahead, ringing, and you follow.
import { far, towards, whichWay, type Chapter } from '../engine.ts';
import { random, type Point } from '../world.ts';

export const RAIL = 2;

export function bridge(seed: number): Chapter {
  const r = random(seed * 67 + 13);
  // The way bends twice, never the same way two nights running.
  const a = r() < 0.5 ? -1 : 1, b = r() < 0.5 ? -1 : 1;
  const way: Point[] = [{ x: 0, y: 8 }, { x: 5 * a, y: 14 }, { x: 5 * a, y: 22 }, { x: 5 * a + 5 * b, y: 28 }, { x: 5 * a + 5 * b, y: 34 }];
  const end = way[way.length - 1]!;
  /** The wooden deck over the water, with a rail on each hand, two metres from the middle. */
  const deck = (p: Point) => p.y > 10 && p.y < 26;
  const off = (p: Point) => Math.min(...way.slice(1).map((b, i) => {
    const a = way[i]!, dx = b.x - a.x, dy = b.y - a.y;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
  }));
  return {
    n: 6,
    title: 'c6',
    bounds: { x0: -16, x1: 16, y0: -4, y1: 40 },
    roar: [{ x: -16, y: 18 }, { x: 16, y: 18 }],
    things: [],
    ground: (p) => (deck(p) && off(p) <= RAIL ? 'wood' : p.y > 8 && p.y < 28 ? 'gravel' : 'mud'),
    rail: (from, to) => deck(to) && off(to) > RAIL && (!deck(from) || off(to) > off(from)),
    begin: () => ({ me: { x: 0, y: 0, heading: 0 }, girl: { x: 0, y: 3 }, goal: { ...way[0]! }, stage: 'led', say: 'bridgeStart' }),
    update(s, dt, emit) {
      const next = way.findIndex((p) => p.x === s.goal.x && p.y === s.goal.y);
      // She never gets further ahead than you can hear: she waits, and calls.
      const arrived = () => s.girl.x === end.x && s.girl.y === end.y;
      if (far(s) < 4.5) {
        s.girl = towards(s.girl, s.goal, 1.4 * dt);
        // Once she is across and waiting, standing near her is not getting on.
        if (!arrived()) s.stuck = 0;
        if (s.girl.x === s.goal.x && s.girl.y === s.goal.y && next < way.length - 1) s.goal = { ...way[next + 1]! };
      }
      // While she is waiting for you she calls, and before long says where she is.
      if (far(s) >= 4.5 || arrived()) {
        const before = Math.floor(s.stuck / 40);
        s.stuck += dt;
        const times = Math.floor(s.stuck / 40);
        if (times > before) emit({ type: 'say', key: times === 1 ? 'bridgeWait' : whichWay(s, s.girl) });
      }
      if (Math.hypot(s.me.x - end.x, s.me.y - end.y) < 2.2 && arrived()) {
        s.stage = 'done';
        s.walking = false;
        emit({ type: 'hand' });
        emit({ type: 'say', key: 'bridgeEnd' });
      }
    },
    anklet: (s) => (s.stage !== 'led' ? null : far(s) < 4.5 && (s.girl.x !== s.goal.x || s.girl.y !== s.goal.y) ? 'walking' : 'calling'),
  };
}
