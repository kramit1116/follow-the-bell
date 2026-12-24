// The night in order. The design's fourth part, the roofs, is left out: better six finished than seven thin.
import type { Chapter } from './engine.ts';
import { bridge } from './chapters/bridge.ts';
import { home } from './chapters/home.ts';
import { light } from './chapters/light.ts';
import { river } from './chapters/river.ts';
import { underfoot } from './chapters/underfoot.ts';
import { walls } from './chapters/walls.ts';

export const NUMBERS = [1, 2, 3, 5, 6, 7] as const;
/** The chapter for a number; some change with the night's seed. */
export const chapter = (n: number, seed: number): Chapter =>
  n === 1 ? light(seed) : n === 2 ? underfoot(seed) : n === 3 ? walls(seed) : n === 5 ? river : n === 6 ? bridge(seed) : home(seed);
export const after = (n: number) => NUMBERS[NUMBERS.indexOf(n as 1) + 1];
