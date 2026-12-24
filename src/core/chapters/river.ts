// Chapter five: the river. Keep it on your left; a goat bolts, she runs after it, and you have lost her.
import { far, meetLine, stuck, towards, whichWay, type Chapter } from '../engine.ts';
import { random } from '../world.ts';

export const RIVER_X = -9;
/** The ground goes soft here and the feet stop by themselves: nobody falls in. */
export const EDGE = RIVER_X + 1.5;
export const BOUNDS = { x0: -9, x1: 30, y0: -35, y1: 45 };
/** How far north they walk together before the goat. */
export const GOAT_AT = 9;

export const river: Chapter = {
  n: 5,
  title: 'c5',
  bounds: BOUNDS,
  river: RIVER_X,
  things: [{ kind: 'dog', at: { x: 12, y: -55 }, every: 8 }],
  ground: () => 'mud',
  // Frogs along the bank, who stop when feet come near.
  extras: [{ kind: 'frogs', at: { x: RIVER_X + 0.5, y: 24 }, every: 2.2, shy: 9 }],
  begin(seed) {
    const r = random(seed * 7919 + 3);
    const far = 14 + r() * 10;
    // Anywhere round the place where she left, but not in the river.
    let angle = r() * Math.PI * 2;
    if (Math.sin(angle) * far < -6) angle = -angle;
    const goat = { x: Math.sin(angle) * far, y: GOAT_AT + Math.cos(angle) * far };
    return { me: { x: 0, y: 0, heading: 0 }, girl: { x: 1.2, y: 0.4 }, goal: goat, stage: 'together', say: 'riverStart' };
  },
  update(s, dt, emit, speaking) {
    if (s.stage === 'together') {
      // She walks at your right hand, ringing as she goes.
      const a = ((s.me.heading + 90) * Math.PI) / 180;
      s.girl = towards(s.girl, { x: s.me.x + Math.sin(a) * 1.2, y: s.me.y + Math.cos(a) * 1.2 }, 2 * dt);
      // Someone who does not find the way north is told it.
      const on = { x: s.me.x, y: GOAT_AT + 3 };
      if (stuck(s, dt, 30, 'north', on)) emit({ type: 'say', key: whichWay(s, on) });
      if (s.me.y >= GOAT_AT) {
        s.stage = 'chase';
        s.walking = false;
        emit({ type: 'bleat' });
        emit({ type: 'say', key: 'goat' });
      }
    } else if (s.stage === 'chase') {
      if (!speaking) s.girl = towards(s.girl, s.goal, 4 * dt);
      if (s.girl.x === s.goal.x && s.girl.y === s.goal.y) {
        s.stage = 'lost';
        s.aim = '';
        s.stuck = 0;
        s.ringIn = 3;
        emit({ type: 'say', key: 'lost' });
      }
    } else if (s.stage === 'lost') {
      // Being lost costs nothing: after a while the rain takes a breath, and later she comes part of the way.
      meetLine(s, dt);
      const times = stuck(s, dt, 40, 'lost', s.girl);
      // Forty seconds: a breath in the rain and her bells. Eighty: which way. Two minutes: she comes part of the way.
      if (times) s.ringIn = 0.5;
      if (times === 2) emit({ type: 'say', key: whichWay(s, s.girl) });
      if (times >= 3) {
        s.girl = towards(s.girl, s.me, far(s) / 2);
        s.aim = '';
        s.stuck = 0;
        emit({ type: 'say', key: 'comingBack' });
      }
      if (far(s) < 4) {
        s.stage = 'meet';
        s.stuck = 0;
        emit({ type: 'say', key: 'heard' });
      }
    } else if (s.stage === 'meet') {
      s.girl = towards(s.girl, s.me, 0.8 * dt);
      if (far(s) < 1.5) {
        s.stage = 'done';
        s.walking = false;
        emit({ type: 'hand' });
        emit({ type: 'say', key: 'found' });
      }
    }
  },
  anklet: (s) => (s.stage === 'lost' ? 'calling' : s.stage === 'meet' || s.stage === 'chase' || (s.stage === 'together' && s.walking) ? 'walking' : null),
};
