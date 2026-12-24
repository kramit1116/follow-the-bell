import { describe, expect, it } from 'vitest';
import { underfoot, groundFor } from '../../src/core/chapters/underfoot.ts';
import { EDGE, BOUNDS } from '../../src/core/chapters/river.ts';
import { far, rainLevel, reaches, start, step, type Action, type Chapter, type Event, type State } from '../../src/core/engine.ts';
import { after, chapter, NUMBERS } from '../../src/core/story.ts';
import { answers, bearing, random, type Point } from '../../src/core/world.ts';
import { S } from '../../src/strings.ts';

function run(c: Chapter, from: State, seconds: number, speaking = false) {
  let state = from;
  const events: Event[] = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const r = step(c, state, null, 0.1, speaking);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}
const press = (c: Chapter, s: State, a: Action) => step(c, s, a, 0).state;
const says = (events: Event[]) => events.flatMap((e) => (e.type === 'say' ? [e.key] : []));
const begin = (n: number, seed: number) => ({ c: chapter(n, seed), s: start(chapter(n, seed), seed).state });
/** Walks north until the goat, and waits for her to be gone. */
function lost(seed: number) {
  const { c, s } = begin(5, seed);
  return { c, s: run(c, press(c, s, 'walk'), 30).state };
}
/** Goes towards a point, knowing where it is. */
function go(c: Chapter, from: State, to: (s: State) => Point, until: (s: State) => boolean) {
  let s = from;
  for (let i = 0; i < 3000 && !until(s); i++) {
    const { angle, far: d } = bearing(s.me, to(s));
    const action = Math.abs(angle) > 16 ? (angle > 0 ? 'right' : 'left') : !s.walking && d > 0.5 ? 'walk' : null;
    s = step(c, s, action, 0.1).state;
  }
  return s;
}

describe('every chapter', () => {
  it.each(NUMBERS)('%s: nobody can leave the field, pressing anything for an hour', (n) => {
    const r = random(5 + n);
    const { c } = begin(n, 2);
    let { s } = begin(n, 2);
    for (let i = 0; i < 36000; i++) {
      const roll = r();
      s = step(c, s, roll < 0.02 ? 'walk' : roll < 0.03 ? 'left' : roll < 0.04 ? 'right' : roll < 0.045 ? 'clap' : null, 0.1).state;
      if (s.stage === 'done') s = begin(n, 2).s;
      expect(s.me.x).toBeGreaterThanOrEqual(c.river === undefined ? c.bounds.x0 : c.river + 1.5);
      expect(s.me.x).toBeLessThanOrEqual(c.bounds.x1);
      expect(s.me.y).toBeGreaterThanOrEqual(c.bounds.y0);
      expect(s.me.y).toBeLessThanOrEqual(c.bounds.y1);
    }
  });

  it('follow one another in order', () => {
    expect(NUMBERS.map(after)).toEqual([2, 3, 5, 6, 7, undefined]);
  });
});

describe('walls', () => {
  it('stop the feet, and are never walked through', () => {
    for (const n of [3, 7]) {
      for (let seed = 1; seed <= 4; seed++) {
        const { c } = begin(n, seed);
        let { s } = begin(n, seed);
        const r = random(seed * 9);
        for (let i = 0; i < 20000 && s.stage !== 'done'; i++) {
          const roll = r();
          const next = step(c, s, roll < 0.02 ? 'walk' : roll < 0.03 ? 'left' : roll < 0.04 ? 'right' : null, 0.1).state;
          for (const w of c.walls!) {
            const [a, b, at] = w.axis === 'x' ? [s.me.x, next.me.x, next.me.y] : [s.me.y, next.me.y, next.me.x];
            if (at >= w.from && at <= w.to) expect((a - w.at) * (b - w.at)).toBeGreaterThan(0);
          }
          s = next;
        }
      }
    }
  });

  it('lead through the third opening, on whichever hand it is', () => {
    const hands = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const { c, s } = begin(3, seed);
      const side = Math.sign(s.girl.x);
      hands.add(side);
      let x = go(c, s, () => ({ x: 0, y: 17.3 }), (v) => v.me.y >= 17);
      x = go(c, x, () => ({ x: 6 * side, y: 17.25 }), (v) => v.stage !== 'lane');
      expect(x.stage, `seed ${seed}`).toBe('found');
      expect(go(c, x, (v) => v.girl, (v) => v.stage === 'done').stage).toBe('done');
    }
    expect(hands.size).toBe(2);
  });

  it('say nothing of where she is until the right opening', () => {
    const { c, s } = begin(3, 1);
    expect(run(c, press(c, s, 'clap'), 20).events.filter((e) => e.type === 'ring')).toEqual([]);
  });
});

describe('the bridge', () => {
  it('is crossed by going after her, and she waits for whoever falls behind', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { c, s } = begin(6, seed);
      const waited = run(c, s, 30).state;
      expect(far(waited), 'she does not run on').toBeLessThan(5.5);
      expect(go(c, waited, (v) => v.girl, (v) => v.stage === 'done').stage, `seed ${seed}`).toBe('done');
    }
  });
});

describe('home', () => {
  it('is found by the pump and then the door', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { c, s } = begin(7, seed);
      const pump = c.things[0]!.at;
      let x = go(c, s, () => pump, (v) => v.stage !== 'pump');
      expect(x.stage, `seed ${seed}`).toBe('door');
      const [left, right] = c.walls!;
      const door = { x: (left!.to + right!.from) / 2, y: left!.at };
      x = go(c, x, () => ({ x: door.x, y: door.y - 1.2 }), (v) => Math.hypot(v.me.x - door.x, v.me.y - door.y + 1.2) < 0.6);
      x = go(c, x, () => ({ x: door.x, y: door.y + 2 }), (v) => v.stage === 'done');
      expect(x.stage, `seed ${seed}`).toBe('done');
    }
  });
});

describe('the light goes', () => {
  it('is played by going to the tap, then to the gate behind', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { c, s } = begin(1, seed);
      const there = go(c, s, (x) => x.girl, (x) => x.stage !== 'tap');
      expect(there.stage, `seed ${seed}`).toBe('running');
      const gone = run(c, there, 6).state;
      expect(gone.stage).toBe('gate');
      expect(go(c, gone, (x) => x.girl, (x) => x.stage === 'done').stage, `seed ${seed}`).toBe('done');
    }
  });

  it('puts the tap on the right some nights and the left on others, always with her beside it', () => {
    const sides = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      const { c, s } = begin(1, seed);
      const tap = c.things[0]!.at;
      sides.add(Math.sign(tap.x));
      expect(Math.hypot(tap.x - s.girl.x, tap.y - s.girl.y), `seed ${seed}`).toBeLessThanOrEqual(2);
    }
    expect(sides.size).toBe(2);
  });

  it('lets her finish speaking before she runs, so that her bells are heard going away', () => {
    const { c, s } = begin(1, 3);
    const there = go(c, s, (x) => x.girl, (x) => x.stage !== 'tap');
    expect(run(c, there, 5, true).state.girl).toEqual(there.girl);
    const ran = run(c, there, 4);
    expect(ran.events.filter((e) => e.type === 'ring').length).toBeGreaterThanOrEqual(4);
  });
});

describe('underfoot', () => {
  it('has a path of brick with a different ground beside each stretch', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const side = Math.sign(underfoot(seed).begin(seed).goal.x);
      expect(groundFor(seed, { x: 0, y: 4 })).toBe('brick');
      expect(groundFor(seed, { x: 4 * side, y: 3 })).toBe('grass');
      expect(groundFor(seed, { x: 4 * side, y: 12 })).toBe('mud');
      expect(groundFor(seed, { x: 13 * side, y: 12 })).toBe('gravel');
      expect(groundFor(seed, { x: 5 * side, y: 8.7 })).toBe('brick');
    }
  });

  it('is walked from corner to corner, and she comes along without leaving the brick', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { c, s } = begin(2, seed);
      const side = Math.sign(s.goal.x);
      let x = go(c, s, () => ({ x: 0, y: 8.7 }), (v) => v.me.y >= 8.4);
      expect(groundFor(seed, x.girl)).toBe('brick');
      x = go(c, x, () => ({ x: 10 * side, y: 8.7 }), (v) => Math.abs(v.me.x) >= 9.7);
      expect(groundFor(seed, x.girl)).toBe('brick');
      x = go(c, x, () => s.goal, (v) => v.stage === 'done');
      expect(x.stage, `seed ${seed}`).toBe('done');
    }
  });

  it('is told gently when you leave the path', () => {
    const { c, s } = begin(2, 1);
    const x = press(c, press(c, press(c, press(c, s, 'right'), 'right'), 'right'), 'walk');
    const r = run(c, x, 6);
    expect(says(r.events).length).toBe(1);
  });
});

describe('the river', () => {
  it('begins with her beside you and loses her to the goat', () => {
    const { c, s } = begin(5, 1);
    const { state, events } = run(c, press(c, s, 'walk'), 30);
    expect(says(events)).toEqual(['goat', 'lost']);
    expect(state.stage).toBe('lost');
    expect(far(state)).toBeGreaterThan(9);
  });

  it('never sends her into the river, whatever the night', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const { goal } = begin(5, seed).s;
      expect(goal.x, `seed ${seed}`).toBeGreaterThan(EDGE);
      expect(goal.x).toBeLessThanOrEqual(BOUNDS.x1);
    }
  });

  it('can be walked to the end by someone who knows where she is', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { c, s } = lost(seed);
      expect(go(c, s, (x) => x.girl, (x) => x.stage === 'done').stage, `seed ${seed}`).toBe('done');
    }
  });

  it('thins the rain for someone who stands still', () => {
    const { c, s } = lost(1);
    const still = run(c, s, 4).state;
    expect(rainLevel(still)).toBeCloseTo(0.4);
    expect(rainLevel(press(c, still, 'walk'))).toBe(1);
  });

  it('sounds no bell and no dog under a voice', () => {
    const { c, s } = lost(1);
    expect(run(c, s, 20, true).events.filter((e) => e.type === 'ring' || e.type === 'bark')).toEqual([]);
  });

  it('answers a clap', () => {
    const { c, s } = lost(3);
    expect(run(c, press(c, { ...s, ringIn: 9 }, 'clap'), 1).events.some((e) => e.type === 'ring')).toBe(true);
  });

  it('helps someone who is lost, without telling them off', () => {
    const { c, s } = lost(4);
    expect(rainLevel(run(c, s, 42 - s.stuck).state)).toBeLessThan(0.3);
    const later = run(c, s, 125);
    expect(says(later.events)).toContain('comingBack');
    expect(far(later.state)).toBeLessThan(far(s) * 0.6);
  });

  it('tells sound, light and tests the same things', () => {
    const { c, s } = lost(1);
    expect(reaches(c, s).map((x) => x.kind)).toEqual(['bell', 'dog', 'river', 'river', 'river']);
  });
});

describe('someone who is lost', () => {
  /** Does nothing but stand, or walk into things, for five minutes: the longest silence from her in words. */
  function longestWithoutHelp(n: number, seed: number, first: Action[] = []) {
    const { c, s } = begin(n, seed);
    let state = s;
    for (const a of first) state = press(c, state, a);
    let quiet = 0, longest = 0;
    for (let t = 0; t < 300 && state.stage !== 'done'; t += 0.1) {
      const r = step(c, state, null, 0.1);
      state = r.state;
      quiet = says(r.events).length ? 0 : quiet + 0.1;
      longest = Math.max(longest, quiet);
    }
    return longest;
  }

  it.each(NUMBERS)('chapter %s: standing still or walked into a corner, something is said within 90 seconds', (n) => {
    for (const seed of [1, 2, 3, 4]) {
      expect(longestWithoutHelp(n, seed), `seed ${seed}, standing`).toBeLessThanOrEqual(90);
      expect(longestWithoutHelp(n, seed, ['left', 'left', 'left', 'walk']), `seed ${seed}, walked off west`).toBeLessThanOrEqual(90);
    }
  });

  it('is found by the river even before the goat, and after it', () => {
    const { c, s } = lost(2);
    expect(says(run(c, s, 90).events).some((k) => k.startsWith('way'))).toBe(true);
  });

  it('is told which way, as they are facing', () => {
    // At the start of the path, turned round: the bricks are behind.
    const { c, s } = begin(2, 1);
    const x = press(c, press(c, press(c, press(c, press(c, press(c, s, 'left'), 'left'), 'left'), 'left'), 'left'), 'left');
    expect(says(run(c, x, 45).events)).toEqual(['wayBehind']);
  });

  it('on which hand the pump is', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { c, s } = begin(7, seed);
      const { angle } = bearing(s.me, c.things[0]!.at);
      const heard = says(run(c, s, 45).events);
      expect(heard, `seed ${seed}`).toEqual([Math.abs(angle) <= 45 ? 'wayAhead' : angle > 0 ? 'wayRight' : 'wayLeft']);
    }
  });

  it('hears her giggle from the right opening after a long while, and hears whose yard is wrong', () => {
    const { c, s } = begin(3, 1);
    expect(run(c, s, 55).events.some((e) => e.type === 'ring')).toBe(true);
    // Walk into the first yard, listening to everything said on the way.
    const side = Math.sign(s.girl.x);
    let state: State = { ...s, me: { x: 0, y: 5.25, heading: side > 0 ? 90 : 270 } };
    state = press(c, state, 'walk');
    const r = run(c, state, 6);
    expect(says(r.events).filter((k) => k === 'wrongYard')).toEqual(['wrongYard']);
  });
});

describe('walls that answer', () => {
  it('give a sharp answer from a wall and an empty one from an opening', () => {
    const { c } = begin(3, 1);
    const side = Math.sign(begin(3, 1).s.girl.x);
    const facing = { heading: side > 0 ? 90 : 270 };
    const ahead = (y: number) => answers({ x: 0, y, ...facing }, c.walls).find((a) => Math.abs(a.angle) < 1);
    expect(ahead(2)).toMatchObject({ far: 2, hollow: false });
    expect(ahead(5.25)).toMatchObject({ far: 2, hollow: true });
    expect(ahead(11.25)).toMatchObject({ far: 2, hollow: true });
  });
});

describe('the bridge has a rail', () => {
  it('stops feet that stray from the deck, with wood under them on it', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { c, s } = begin(6, seed);
      // Onto the deck, then straight on: the way bends, and the rail stops whoever does not.
      let x = go(c, s, () => ({ x: 0, y: 12 }), (v) => v.me.y >= 11.5);
      expect(c.ground(x.me)).toBe('wood');
      if (!x.walking) x = press(c, x, 'walk');
      while (x.me.heading !== 0) x = press(c, x, x.me.heading < 180 ? 'left' : 'right');
      const r = run(c, x, 20);
      expect(r.events.some((e) => e.type === 'rail'), `seed ${seed}`).toBe(true);
      expect(r.state.walking).toBe(false);
      expect(Math.abs(r.state.me.x)).toBeLessThan(5);
    }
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
