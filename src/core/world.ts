// The night as numbers: no sound and no screen. x is east, y is north, in metres. Heading 0 looks north and
// grows clockwise, in degrees.
export interface Point { x: number; y: number }
export interface Listener extends Point { heading: number }
/** A wall runs north to south at `x`, or east to west at `y`. */
export interface Wall { axis: 'x' | 'y'; at: number; from: number; to: number }

export interface Bearing { far: number; angle: number }
/** Where a thing is for someone at `me`: metres away, and degrees clockwise from the nose (-180 to 180). */
export function bearing(me: Listener, to: Point): Bearing {
  const dx = to.x - me.x, dy = to.y - me.y;
  const a = (Math.atan2(dx, dy) * 180) / Math.PI - me.heading;
  return { far: Math.hypot(dx, dy), angle: ((((a + 180) % 360) + 360) % 360) - 180 };
}

/** A small seeded generator, so a night can be played again and a test can name it. */
export function random(seed: number) {
  // Scramble the seed first: neighbouring seeds must not give neighbouring nights.
  let h = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  let s = ((h ^ (h >>> 13)) >>> 0) % 2147483646 + 1;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  next();
  return next;
}

export interface Answer extends Bearing { /** An opening: a low, empty sound where a wall would answer sharply. */ hollow: boolean }
/** How far off a wall can still be heard to answer, and how near an opening must be to sound hollow. */
export const EARSHOT = 8;
export const HOLLOW = 3.5;

/** What a clap gets back, to the north, south, east and west of where it is made. */
export function answers(me: Listener, walls: Wall[] = []): Answer[] {
  const out: Answer[] = [];
  for (const [axis, sign, to] of [['y', 1, 0], ['x', 1, 90], ['y', -1, 180], ['x', -1, 270]] as const) {
    const at = axis === 'x' ? me.x : me.y, along = axis === 'x' ? me.y : me.x;
    const ahead = walls.filter((w) => w.axis === axis && (w.at - at) * sign > 0);
    const wall = Math.min(...ahead.filter((w) => along >= w.from && along <= w.to).map((w) => Math.abs(w.at - at)));
    // An opening is a line of wall that goes on both before and after you, but not here.
    const gap = Math.min(...ahead.filter((w) => {
      const line = ahead.filter((o) => o.at === w.at);
      return !line.some((o) => along >= o.from && along <= o.to)
        && line.some((o) => o.to < along && along - o.to < 4) && line.some((o) => o.from > along && o.from - along < 4);
    }).map((w) => Math.abs(w.at - at)));
    const hollow = gap < wall && gap <= HOLLOW;
    const far = hollow ? gap : wall;
    if (hollow || far <= EARSHOT) out.push({ far, angle: ((to - me.heading + 540) % 360) - 180, hollow });
  }
  return out;
}
