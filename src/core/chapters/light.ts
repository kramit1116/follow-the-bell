// Chapter one: the light goes. From the school verandah to the gate: a dripping tap, and her bell.
// It teaches left, right, ahead and behind, and that a turn tells front from back.
import { far, meetLine, stuck, towards, whichWay, type Chapter, type Event, type State } from '../engine.ts';
import { random } from '../world.ts';

export function light(seed: number): Chapter {
  // Which hand the tap is on changes from night to night, and she is beside it.
  const side = random(seed * 31 + 7)() < 0.5 ? -1 : 1;
  const tap = { x: 9 * side, y: 2 };
  const gate = { x: -2 * side, y: -10 };
  /** First she teaches the turn; if that is not enough she says which way. */
  const help = (s: State, dt: number, emit: (e: Event) => void) => {
    const times = stuck(s, dt, 35, s.stage, s.girl);
    if (times) emit({ type: 'say', key: times === 1 ? 'turnHint' : whichWay(s, s.girl) });
  };
  return {
    n: 1,
    title: 'c1',
    bounds: side > 0 ? { x0: -10, x1: 16, y0: -14, y1: 9 } : { x0: -16, x1: 10, y0: -14, y1: 9 },
    things: [{ kind: 'tap', at: tap, every: 1.4 }],
    ground: () => 'brick',
    // The verandah's tin gutter, still emptying.
    extras: [{ kind: 'gutter', at: { x: -5 * side, y: 6 }, every: 3.1 }],
    begin: () => ({ me: { x: 0, y: 0, heading: 0 }, girl: { x: 7 * side, y: 2 }, goal: { x: 7 * side, y: 2 }, stage: 'tap', say: 'lightStart' }),
    update(s, dt, emit, speaking) {
      // The first time the feet stop, she shows that stillness is how one listens.
      if (s.stage === 'tap' && !s.told && !s.walking && !speaking && s.still > 1 && s.time - s.still > 0.5) {
        s.told = 1;
        s.hush = 7;
        s.ringIn = 1.5;
        emit({ type: 'say', key: 'shh' });
      }
      if (s.stage === 'tap') {
        help(s, dt, emit);
        if (far(s) < 1.8) {
          s.stage = 'running';
          s.goal = { ...gate };
          s.walking = false;
          emit({ type: 'say', key: 'toGate' });
        }
      } else if (s.stage === 'running') {
        // She has her say first, and runs afterwards, so that her bells are heard going away.
        if (!speaking) s.girl = towards(s.girl, s.goal, 4 * dt);
        if (s.girl.x === s.goal.x && s.girl.y === s.goal.y) {
          s.stage = 'gate';
          s.ringIn = 0.5;
        }
      } else if (s.stage === 'gate') {
        meetLine(s, dt);
        help(s, dt, emit);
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
}
