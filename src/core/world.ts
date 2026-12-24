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
