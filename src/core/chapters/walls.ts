// Chapter three: walls. A lane with a soft hedge on one hand and a brick wall on the other. Clap, and the wall
// answers; an opening does not. She has gone home through the third opening, and waits there without a sound.
import { far, stuck, whichWay, type Chapter } from '../engine.ts';
import { random, type Wall } from '../world.ts';

/** Where the three openings are, going north: never the same number of steps apart two nights running. */
export function gapsFor(seed: number): [number, number][] {
  const r = random(seed * 97 + 29);
  const gaps: [number, number][] = [];
  let from = 3;
  for (let i = 0; i < 3; i++) {
    const at = from + r() * (i ? 2.5 : 2);
    gaps.push([at, at + 2.5]);
    from = at + 2.5 + 2.5;
  }
  return gaps;
}

export function walls(seed: number): Chapter {
  // The wall is on the right some nights and on the left on others.
  const side = random(seed * 53 + 11)() < 0.5 ? -1 : 1;
  const x = (v: number) => v * side;
  const GAPS = gapsFor(seed);
  const along = (at: number, from: number, to: number): Wall => ({ axis: 'x', at: x(at), from, to });
  const across = (at: number, a: number, b: number): Wall => ({ axis: 'y', at, from: Math.min(x(a), x(b)), to: Math.max(x(a), x(b)) });
  const list: Wall[] = [];
  // The lane's wall, broken in three places.
  let from = -3;
  for (const [a, b] of GAPS) {
    list.push(along(2, from, a));
    from = b;
  }
  list.push(along(2, from, 24));
  // Behind the first two openings a yard with a far wall; the third is a passage.
  for (const [i, [a, b]] of GAPS.entries()) list.push(across(a, 2, 8), across(b, 2, 8), along(8, a, i === 2 ? a : b));
  list.push(across(24, -2, 2));
  const home = { x: x(7), y: (GAPS[2]![0] + GAPS[2]![1]) / 2 };
  return {
    n: 3,
    title: 'c3',
    bounds: { x0: side > 0 ? -1.8 : -9, x1: side > 0 ? 9 : 1.8, y0: -3, y1: 23.5 },
    extras: [{ kind: 'gutter', at: { x: -x(2), y: 21 }, every: 4.3 }],
    walls: list,
    things: [{ kind: 'dog', at: { x: -x(30), y: 40 }, every: 9 }],
    ground: () => 'brick',
    begin: () => ({ me: { x: 0, y: 0, heading: 0 }, girl: { ...home }, goal: home, stage: 'lane', say: side > 0 ? 'laneRight' : 'laneLeft' }),
    update(s, dt, emit) {
      const [a, b] = GAPS[2]!;
      if (s.stage === 'lane') {
        const yard = GAPS.slice(0, 2).find(([y0, y1]) => s.me.x * side > 2.6 && s.me.y > y0 - 1 && s.me.y < y1 + 1);
        // A wrong yard answers back, once each time you step into it.
        if (yard && !s.off) emit({ type: 'say', key: 'wrongYard' });
        s.off = yard ? 1 : 0;
        // Out of a wrong yard, then up the lane, then in at the third opening.
        const mid = (a + b) / 2;
        const to = yard ? { x: 0, y: (yard[0] + yard[1]) / 2 } : { x: Math.abs(s.me.y - mid) < 1 ? x(5) : 0, y: mid };
        if (stuck(s, dt, 40, yard ? 'yard' : 'lane', to)) emit({ type: 'say', key: whichWay(s, to) });
      } else if (s.stage === 'found' && stuck(s, dt, 40, 'found', s.girl)) emit({ type: 'say', key: whichWay(s, s.girl) });
      if (s.stage === 'lane' && s.me.x * side > 3.5 && s.me.y > a && s.me.y < b) {
        s.stage = 'found';
        s.ringIn = 0.3;
        emit({ type: 'say', key: 'laneFound' });
      } else if (s.stage === 'found' && far(s) < 1.8) {
        s.stage = 'done';
        s.walking = false;
        emit({ type: 'hand' });
      }
    },
    // After a long while without getting nearer, she cannot help giggling her bells from where she waits.
    anklet: (s) => (s.stage === 'found' || (s.stage === 'lane' && s.stuck >= 40 && s.stuck % 40 < 9) ? 'calling' : null),
  };
}
