// Chapter seven: home. Everything together: the drip of your own pump, a clap to find the door in the wall,
// and her sleepy bells behind you.
import { far, stuck, towards, whichWay, type Chapter } from '../engine.ts';
import { random } from '../world.ts';

export const DOOR = 1.4;

export function home(seed: number): Chapter {
  const r = random(seed * 79 + 17);
  const pump = { x: (r() < 0.5 ? -1 : 1) * (6 + r() * 3), y: 9 + r() * 3 };
  /** The middle of the doorway, a little to one side of the pump. */
  const door = { x: pump.x + (r() < 0.5 ? -1 : 1) * (1.4 + r()), y: pump.y + 5 };
  return {
    n: 7,
    title: 'c7',
    bounds: { x0: -16, x1: 16, y0: -4, y1: door.y + 3 },
    walls: [
      { axis: 'y', at: door.y, from: -16, to: door.x - DOOR / 2 },
      { axis: 'y', at: door.y, from: door.x + DOOR / 2, to: 16 },
    ],
    things: [{ kind: 'tap', at: pump, every: 1.4 }],
    // Far off, a wedding has a generator and will have its music, power or no power.
    extras: [{ kind: 'wedding', at: { x: -pump.x * 4, y: 45 }, every: 2.4 }],
    ground: (p) => (Math.hypot(p.x - pump.x, p.y - pump.y) < 3 ? 'brick' : 'mud'),
    begin: () => ({ me: { x: 0, y: 0, heading: 0 }, girl: { x: 0, y: -1.2 }, goal: door, stage: 'pump', say: 'homeStart' }),
    update(s, dt, emit) {
      if (far(s) > 1.3) s.girl = towards(s.girl, s.me, 1.2 * dt);
      // Someone who is getting nowhere is told on which hand the pump is, and then the door.
      const lined = Math.abs(s.me.x - door.x) < 0.5 && s.me.y > door.y - 2;
      const to = s.stage === 'pump' ? pump : { x: door.x, y: lined ? door.y + 1 : door.y - 1.2 };
      if (stuck(s, dt, 40, s.stage === 'pump' ? 'pump' : lined ? 'through' : 'door', to)) emit({ type: 'say', key: whichWay(s, to) });
      if (s.stage === 'pump' && Math.hypot(s.me.x - pump.x, s.me.y - pump.y) < 2) {
        s.stage = 'door';
        s.walking = false;
        emit({ type: 'say', key: 'atPump' });
      }
      // Coming through your own door is home, whether or not the pump was found first.
      if (s.me.y > door.y + 0.5) {
        s.stage = 'done';
        s.walking = false;
        emit({ type: 'say', key: 'atHome' });
      }
    },
    anklet: (s) => (s.stage === 'done' || !s.walking ? null : 'walking'),
  };
}
