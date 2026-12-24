import { describe, expect, it } from 'vitest';
import { begin, BOUNDS, EDGE, far, rainLevel, reaches, step, type Action, type Event, type State } from '../../src/core/river.ts';
import { bearing, random } from '../../src/core/world.ts';
import { S } from '../../src/strings.ts';

function run(from: State, seconds: number, speaking = false) {
  let state = from;
  const events: Event[] = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const r = step(state, null, 0.1, speaking);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}
const press = (s: State, a: Action) => step(s, a, 0).state;
/** Walks north until the goat, and waits for her to be gone. */
const lostAt = (seed: number) => run(press(begin(seed).state, 'walk'), 30).state;
const says = (events: Event[]) => events.flatMap((e) => (e.type === 'say' ? [e.key] : []));

describe('the river chapter', () => {
  it('begins with her beside you and loses her to the goat', () => {
    const { state, events } = run(press(begin(1).state, 'walk'), 30);
    expect(says(events)).toEqual(['goat', 'lost']);
    expect(state.phase).toBe('lost');
    expect(far(state)).toBeGreaterThan(9);
  });

  it('never sends her into the river, whatever the night', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const { goat } = begin(seed).state;
      expect(goat.x, `seed ${seed}`).toBeGreaterThan(EDGE);
      expect(goat.x).toBeLessThanOrEqual(BOUNDS.x1);
    }
  });

  it('can be walked to the end by someone who knows where she is', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = lostAt(seed);
      for (let i = 0; i < 2000 && s.phase !== 'found'; i++) {
        const { angle } = bearing(s.me, s.girl);
        const action = !s.walking && far(s) > 1.5 ? 'walk' : Math.abs(angle) > 16 ? (angle > 0 ? 'right' : 'left') : null;
        s = step(s, action, 0.1).state;
      }
      expect(s.phase, `seed ${seed}`).toBe('found');
    }
  });

  it('nobody can leave the field or fall in, pressing anything for an hour', () => {
    const r = random(5);
    let s = lostAt(2);
    for (let i = 0; i < 36000 && s.phase !== 'found'; i++) {
      const roll = r();
      s = step(s, roll < 0.02 ? 'walk' : roll < 0.03 ? 'left' : roll < 0.04 ? 'right' : roll < 0.045 ? 'clap' : null, 0.1).state;
      expect(s.me.x).toBeGreaterThanOrEqual(EDGE);
      expect(s.me.x).toBeLessThanOrEqual(BOUNDS.x1);
      expect(s.me.y).toBeGreaterThanOrEqual(BOUNDS.y0);
      expect(s.me.y).toBeLessThanOrEqual(BOUNDS.y1);
    }
  });

  it('thins the rain for someone who stands still', () => {
    const still = run(lostAt(1), 4).state;
    expect(rainLevel(still)).toBeCloseTo(0.4);
    expect(rainLevel(press(still, 'walk'))).toBe(1);
  });

  it('sounds no bell and no dog under a voice', () => {
    const { events } = run(lostAt(1), 20, true);
    expect(events.filter((e) => e.type === 'ring' || e.type === 'bark')).toEqual([]);
  });

  it('answers a clap', () => {
    const s = { ...lostAt(3), ringIn: 9 };
    expect(run(press(s, 'clap'), 1).events.some((e) => e.type === 'ring')).toBe(true);
  });

  it('helps someone who is lost, without telling them off', () => {
    const start = lostAt(4);
    expect(rainLevel(run(start, 42 - start.stuck).state)).toBeLessThan(0.3);
    const later = run(start, 125);
    expect(says(later.events)).toContain('comingBack');
    expect(far(later.state)).toBeLessThan(far(start) * 0.6);
  });

  it('tells sound, light and tests the same things', () => {
    const list = reaches(lostAt(1));
    expect(list.map((x) => x.kind)).toEqual(['bell', 'dog', 'river', 'river', 'river']);
  });
});

describe('the words', () => {
  it('are short, and both languages have every one', () => {
    for (const [key, pair] of Object.entries(S)) {
      for (const text of [pair.hi, pair.en]) {
        expect(text.length, key).toBeGreaterThan(0);
        for (const sentence of text.split(/[।.?!]/)) expect(sentence.trim().split(/\s+/).length, `${key}: ${sentence}`).toBeLessThanOrEqual(12);
      }
    }
  });
});
