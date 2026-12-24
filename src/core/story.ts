// The night in order. Chapters three, four, six and seven are not built yet.
import type { Chapter } from './engine.ts';
import { light } from './chapters/light.ts';
import { river } from './chapters/river.ts';
import { underfoot } from './chapters/underfoot.ts';

export const NUMBERS = [1, 2, 5] as const;
/** The chapter for a number; some change with the night's seed. */
export const chapter = (n: number, seed: number): Chapter => (n === 1 ? light : n === 2 ? underfoot(seed) : river);
export const after = (n: number) => NUMBERS[NUMBERS.indexOf(n as 1) + 1];
