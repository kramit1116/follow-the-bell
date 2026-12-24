import { describe, expect, it } from 'vitest';
import { ending } from '../../src/light/light.ts';

/** A canvas that only remembers where things were drawn. */
function drawn(w: number, h: number, t: number) {
  const tin: number[] = [], drops: number[] = [], feet: number[] = [];
  const c = new Proxy({} as Record<string, unknown>, {
    get: (own, name: string) => own[name] ?? ((...a: number[]) => {
      if (name === 'lineTo') tin.push(a[1]!);
      // The drops are the only narrow boxes; the black behind everything is as wide as the screen.
      if (name === 'fillRect' && a[2]! < 8) { drops.push(a[1]!); feet.push(a[1]! + a[3]!); }
    }),
  });
  ending(c as unknown as CanvasRenderingContext2D, w, h, t);
  return { tin, drops, feet };
}

describe('the last rain on the roof, by light', () => {
  for (const [w, h] of [[1440, 810], [740, 360], [390, 780], [1920, 600], [320, 568]] as const) {
    it(`is on the picture at ${w}×${h}`, () => {
      const { tin, drops, feet } = drawn(w, h, 19);
      expect(drops.length).toBe(60);
      expect(Math.min(...drops)).toBeGreaterThan(0);
      // Every drop ends above the tin, which is itself well inside the picture.
      expect(Math.max(...feet)).toBeLessThan(Math.min(...tin));
      expect(Math.max(...tin)).toBeLessThan(h / 2);
    });
  }
});
