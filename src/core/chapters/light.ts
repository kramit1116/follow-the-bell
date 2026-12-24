// Chapter one: the light goes. From the school verandah to the gate: a dripping tap, and her bell.
// It teaches left, right, ahead and behind, and that a turn tells front from back.
import { far, stuck, towards, type Chapter } from '../engine.ts';
import { random } from '../world.ts';

export const TAP = { x: 9, y: 2 };
export const GATE = { x: -2, y: -10 };

export const light: Chapter = {
  n: 1,
  title: 'c1',
  bounds: { x0: -10, x1: 16, y0: -14, y1: 9 },
  things: [{ kind: 'tap', at: TAP, every: 1.4 }],
  ground: () => 'brick',
  begin(seed) {
    // Which hand the tap is on changes from night to night.
    const side = random(seed * 31 + 7)() < 0.5 ? -1 : 1;
    return { me: { x: 0, y: 0, heading: 0 }, girl: { x: 7 * side, y: 2 }, goal: { x: 7 * side, y: 2 }, stage: 'tap', say: 'lightStart' };
  },
  update(s, dt, emit) {
    if (s.stage === 'tap') {
      if (stuck(s, dt, 40)) emit({ type: 'say', key: 'turnHint' });
      if (far(s) < 1.8) {
        s.stage = 'running';
        s.goal = { ...GATE };
        s.walking = false;
        emit({ type: 'say', key: 'toGate' });
      }
    } else if (s.stage === 'running') {
      s.girl = towards(s.girl, s.goal, 4 * dt);
      if (s.girl.x === s.goal.x && s.girl.y === s.goal.y) {
        s.stage = 'gate';
        s.closest = far(s);
        s.stuck = 0;
        s.ringIn = 0.5;
      }
    } else if (s.stage === 'gate') {
      if (stuck(s, dt, 40)) emit({ type: 'say', key: 'turnHint' });
      if (far(s) < 1.8) {
        s.stage = 'done';
        s.walking = false;
        emit({ type: 'hand' });
        emit({ type: 'say', key: 'atGate' });
      }
    }
  },
  anklet: (s) => (s.stage === 'tap' || s.stage === 'gate' ? 'calling' : s.stage === 'running' ? 'walking' : null),
};
