// Chapter five: the river. Keep it on your left; a goat bolts, she runs after it, and you have lost her.
import { bearing, random, type Listener, type Point } from './world.ts';
import type { Key } from '../strings.ts';

export const RIVER_X = -9;
/** The ground goes soft here and the feet stop by themselves: nobody falls in. */
export const EDGE = RIVER_X + 1.5;
export const BOUNDS = { x1: 30, y0: -35, y1: 45 };
export const DOG: Point = { x: 12, y: -55 };
/** How far north they walk together before the goat. */
export const GOAT_AT = 9;
export const SPEED = 1.1;
export const TURN = 30;

export type Phase = 'together' | 'chase' | 'lost' | 'meet' | 'found';

export interface State {
  me: Listener;
  girl: Point;
  /** Where the goat leads her. */
  goat: Point;
  phase: Phase;
  walking: boolean;
  /** Seconds since the feet stopped. */
  still: number;
  time: number;
  /** Seconds to the next thing each voice does. */
  ringIn: number;
  barkIn: number;
  stepIn: number;
  /** For helping someone who is lost: the closest they have come, and how long ago they last came closer. */
  closest: number;
  stuck: number;
}

export type Action = 'left' | 'right' | 'walk' | 'clap';

export type Event =
  | { type: 'ring'; delay: number }
  | { type: 'bark' | 'bleat' | 'splash' | 'hedge' | 'clap' | 'turn' | 'hand' }
  | { type: 'step' }
  | { type: 'say'; key: Key };

/** A new night. The seed decides where the goat goes and which way you face afterwards. */
export function begin(seed: number): { state: State; events: Event[] } {
  const r = random(seed * 7919 + 3);
  const far = 14 + r() * 10;
  // Anywhere round the place where she left, but not in the river.
  let angle = r() * Math.PI * 2;
  if (Math.sin(angle) * far < -6) angle = -angle;
  const goat = { x: Math.sin(angle) * far, y: GOAT_AT + Math.cos(angle) * far };
  return {
    state: { me: { x: 0, y: 0, heading: 0 }, girl: { x: 1.2, y: 0.4 }, goat, phase: 'together', walking: false, still: 0, time: 0, ringIn: 0.6, barkIn: 4, stepIn: 0, closest: Infinity, stuck: 0 },
    events: [{ type: 'say', key: 'riverStart' }],
  };
}

/** How much of the rain is heard: standing still, the world opens. */
export const rainLevel = (s: State) =>
  // Someone who has been lost a while gets a breath in the rain, four seconds long.
  s.phase === 'lost' && s.stuck > 40 && s.stuck < 44 ? 0.15 : s.walking ? 1 : 1 - 0.6 * Math.min(1, s.still / 3);

export const far = (s: State) => bearing(s.me, s.girl).far;

function towards(from: Point, to: Point, metres: number): Point {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (d <= metres) return { ...to };
  return { x: from.x + ((to.x - from.x) / d) * metres, y: from.y + ((to.y - from.y) / d) * metres };
}

/**
 * One moment of the night. Pure: the same state, action and time give the same next state.
 * While `speaking`, nothing that matters is sounded, so that no bell is lost under a voice.
 */
export function step(from: State, action: Action | null, dt: number, speaking = false): { state: State; events: Event[] } {
  const s: State = { ...from, me: { ...from.me }, girl: { ...from.girl } };
  const events: Event[] = [];
  if (s.phase === 'found') return { state: s, events };

  if (action === 'left' || action === 'right') {
    s.me.heading = (s.me.heading + (action === 'left' ? -TURN : TURN) + 360) % 360;
    events.push({ type: 'turn' });
  } else if (action === 'walk') {
    s.walking = !s.walking;
    s.stepIn = 0;
  } else if (action === 'clap') {
    events.push({ type: 'clap' });
    // She answers a clap, if she can hear it.
    if (s.phase !== 'together' && far(s) < 30) s.ringIn = Math.min(s.ringIn, 0.7);
  }

  s.time += dt;
  s.still = s.walking ? 0 : s.still + dt;

  if (s.walking) {
    const a = (s.me.heading * Math.PI) / 180;
    s.me.x += Math.sin(a) * SPEED * dt;
    s.me.y += Math.cos(a) * SPEED * dt;
    s.stepIn -= dt;
    if (s.stepIn <= 0) {
      events.push({ type: 'step' });
      s.stepIn = 0.55;
    }
    if (s.me.x < EDGE) {
      s.me.x = EDGE;
      s.walking = false;
      events.push({ type: 'splash' });
    }
    if (s.me.x > BOUNDS.x1 || s.me.y < BOUNDS.y0 || s.me.y > BOUNDS.y1) {
      s.me.x = Math.min(s.me.x, BOUNDS.x1);
      s.me.y = Math.max(BOUNDS.y0, Math.min(BOUNDS.y1, s.me.y));
      s.walking = false;
      events.push({ type: 'hedge' });
    }
  }

  if (s.phase === 'together') {
    // She walks at your right hand, ringing as she goes.
    const a = ((s.me.heading + 90) * Math.PI) / 180;
    s.girl = towards(s.girl, { x: s.me.x + Math.sin(a) * 1.2, y: s.me.y + Math.cos(a) * 1.2 }, 2 * dt);
    if (s.me.y >= GOAT_AT) {
      s.phase = 'chase';
      s.walking = false;
      events.push({ type: 'bleat' }, { type: 'say', key: 'goat' });
    }
  } else if (s.phase === 'chase') {
    s.girl = towards(s.girl, s.goat, 4 * dt);
    if (s.girl.x === s.goat.x && s.girl.y === s.goat.y) {
      s.phase = 'lost';
      s.closest = far(s);
      s.stuck = 0;
      s.ringIn = 3;
      events.push({ type: 'say', key: 'lost' });
    }
  } else if (s.phase === 'lost') {
    const d = far(s);
    if (d < s.closest - 1) {
      s.closest = d;
      s.stuck = 0;
    } else s.stuck += dt;
    // Being lost costs nothing: after a while the rain takes a breath, and later she comes part of the way.
    if (s.stuck > 40 && from.stuck <= 40) {
      s.ringIn = 0.5;
    }
    if (s.stuck > 120) {
      s.girl = towards(s.girl, s.me, d / 2);
      s.closest = far(s);
      s.stuck = 0;
      events.push({ type: 'say', key: 'comingBack' });
    }
    if (far(s) < 4) {
      s.phase = 'meet';
      events.push({ type: 'say', key: 'heard' });
    }
  } else if (s.phase === 'meet') {
    s.girl = towards(s.girl, s.me, 0.8 * dt);
    if (far(s) < 1.5) {
      s.phase = 'found';
      s.walking = false;
      events.push({ type: 'hand' }, { type: 'say', key: 'found' });
    }
  }

  // Her anklet. Three strokes and a rest while she stands; with every few steps while she moves.
  s.ringIn -= dt;
  if (s.ringIn <= 0 && !speaking) {
    if (s.phase === 'lost') {
      events.push({ type: 'ring', delay: 0 }, { type: 'ring', delay: 0.4 }, { type: 'ring', delay: 0.8 });
      s.ringIn = 2.8;
    } else if (s.phase !== 'found' && (s.phase !== 'together' || s.walking)) {
      events.push({ type: 'ring', delay: 0 });
      s.ringIn = 0.56;
    }
  }
  s.barkIn -= dt;
  if (s.barkIn <= 0 && !speaking) {
    events.push({ type: 'bark' });
    s.barkIn = 8;
  }
  return { state: s, events };
}

export interface Reach { kind: 'bell' | 'dog' | 'river'; angle: number; far: number; /** Which of the river's three places. */ part?: number }

/** Everything that reaches the head, from where. Sound, light and tests all read this one list. */
export function reaches(s: State): Reach[] {
  return [
    { kind: 'bell', ...bearing(s.me, s.girl) },
    { kind: 'dog', ...bearing(s.me, DOG) },
    // The river is long, so it is heard from three places along its near bank.
    ...[-14, 0, 14].map((along, part): Reach => ({ kind: 'river', part, ...bearing(s.me, { x: RIVER_X, y: s.me.y + along }) })),
  ];
}
