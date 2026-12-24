// What every chapter shares: turning, walking, the ground underfoot, the rain that thins when you stand still,
// and when her anklet sounds. Pure: the same state, action and time give the same next state.
import type { Key } from '../strings.ts';
import { bearing, type Listener, type Point, type Wall } from './world.ts';

export const SPEED = 1.1;
export const TURN = 30;

export type Ground = 'brick' | 'mud' | 'grass' | 'gravel' | 'wood';
export interface Rect { x0: number; x1: number; y0: number; y1: number }
export const inside = (p: Point, r: Rect) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;

export interface State {
  chapter: number;
  seed: number;
  me: Listener;
  girl: Point;
  /** Where the chapter is in its story. Every chapter ends at 'done'. */
  stage: string;
  /** Where she is going next, when the chapter sends her somewhere. */
  goal: Point;
  walking: boolean;
  /** Seconds since the feet stopped. */
  still: number;
  time: number;
  /** Seconds to the next thing each voice does. */
  ringIn: number;
  thingIn: number;
  stepIn: number;
  /** For helping someone who is stuck: what they are making for, the closest they have come to it, and how long ago they last came closer. */
  aim: string;
  closest: number;
  stuck: number;
  /** Seconds since the feet left the path, or whether they are in a wrong yard. */
  off: number;
  /** How often something that is said only the first time has happened. */
  told: number;
  /** Seconds left of an extra hush in the rain, when she asks you to listen. */
  hush: number;
}

export type Action = 'left' | 'right' | 'walk' | 'clap';

export type Event =
  | { type: 'ring'; delay: number }
  | { type: 'bark' | 'drip' | 'gutter' | 'frogs' | 'wedding' | 'bleat' | 'splash' | 'hedge' | 'thud' | 'rail' | 'clap' | 'turn' | 'hand' }
  | { type: 'step'; ground: Ground }
  | { type: 'say'; key: Key };

/** Something that makes a sound where it stands. */
export interface Thing { kind: 'dog' | 'tap'; at: Point; every: number }
/** More of the village: each keeps its own time, and frogs fall silent when someone comes near. */
export interface Extra { kind: 'gutter' | 'frogs' | 'wedding'; at: Point; every: number; shy?: number }

export interface Chapter {
  n: number;
  title: Key;
  bounds: Rect;
  /** A river runs north to south here; the feet stop at its soft edge. */
  river?: number;
  /** Brick that stops the feet and answers a clap. */
  walls?: Wall[];
  /** Water that never stops roaring, from these places. */
  roar?: Point[];
  things: Thing[];
  extras?: Extra[];
  ground(p: Point): Ground;
  begin(seed: number): { me: Listener; girl: Point; goal: Point; stage: string; say: Key };
  /** A rail that the feet cannot pass. */
  rail?(from: Point, to: Point): boolean;
  /** Moves her and the story on. While `speaking`, she does not run off before her line is over. */
  update(s: State, dt: number, emit: (e: Event) => void, speaking: boolean): void;
  /** How her anklet sounds now: calling from where she stands, step by step as she walks, or not at all. */
  anklet(s: State): 'calling' | 'walking' | null;
}

/** A hand's breadth in front of a wall, the feet stop. */
export const REACH = 0.3;
function blocks(w: Wall, from: Point, to: Point): boolean {
  const [a, b, along] = w.axis === 'x' ? [from.x, to.x, to.y] : [from.y, to.y, to.x];
  if (along < w.from - 0.1 || along > w.to + 0.1) return false;
  // Coming closer than a hand, or through; walking away is always allowed.
  return Math.abs(b - w.at) < Math.abs(a - w.at) && (Math.abs(b - w.at) < REACH || (a - w.at) * (b - w.at) < 0);
}

export const far = (s: State) => bearing(s.me, s.girl).far;

export function towards(from: Point, to: Point, metres: number): Point {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (d <= metres) return { x: to.x, y: to.y };
  return { x: from.x + ((to.x - from.x) / d) * metres, y: from.y + ((to.y - from.y) / d) * metres };
}

/**
 * Counts how long since they last came a metre closer to what they are making for. Gives 1, 2, 3 and so on each
 * time another `every` seconds have passed like that, and otherwise 0.
 */
export function stuck(s: State, dt: number, every: number, aim: string, to: Point): number {
  const d = bearing(s.me, to).far;
  if (s.aim !== aim || d < s.closest - 1) {
    s.aim = aim;
    s.closest = d;
    s.stuck = 0;
    return 0;
  }
  const before = Math.floor(s.stuck / every);
  s.stuck += dt;
  const now = Math.floor(s.stuck / every);
  return now > before ? now : 0;
}

/**
 * Turning is by thirty degrees, so from far off the nearest heading can pass well beside her. Someone walking
 * nearly at her finds she has stepped onto their line.
 */
export function meetLine(s: State, dt: number) {
  const { far: d, angle } = bearing(s.me, s.girl);
  if (!s.walking || Math.abs(angle) > 20 || d > 9 || d < 1) return;
  const a = (s.me.heading * Math.PI) / 180;
  s.girl = towards(s.girl, { x: s.me.x + Math.sin(a) * d, y: s.me.y + Math.cos(a) * d }, 0.7 * dt);
}

/** What she says about where a place lies, for someone facing as they are now. */
export function whichWay(s: State, to: Point): Key {
  const { angle } = bearing(s.me, to);
  return Math.abs(angle) <= 45 ? 'wayAhead' : Math.abs(angle) >= 135 ? 'wayBehind' : angle > 0 ? 'wayRight' : 'wayLeft';
}

export function start(chapter: Chapter, seed: number): { state: State; events: Event[] } {
  const b = chapter.begin(seed);
  return {
    state: { chapter: chapter.n, seed, me: b.me, girl: b.girl, goal: b.goal, stage: b.stage, walking: false, still: 0, time: 0, ringIn: 0.6, thingIn: 3, stepIn: 0, aim: '', closest: Infinity, stuck: 0, off: 0, told: 0, hush: 0 },
    events: [{ type: 'say', key: b.say }],
  };
}

/** How much of the rain is heard: standing still, the world opens. */
export const rainLevel = (s: State) =>
  // Someone who has been stuck a while gets a breath in the rain, four seconds long.
  s.hush > 0 ? 0.15 : s.stuck >= 40 && s.stuck % 40 < 4 ? 0.15 : s.walking ? 1 : 1 - 0.6 * Math.min(1, s.still / 3);

/** While `speaking`, nothing that matters is sounded, so that no bell is lost under a voice. */
export function step(chapter: Chapter, from: State, action: Action | null, dt: number, speaking = false): { state: State; events: Event[] } {
  const s: State = { ...from, me: { ...from.me }, girl: { ...from.girl } };
  const events: Event[] = [];
  const emit = (e: Event) => events.push(e);
  if (s.stage === 'done') return { state: s, events };

  if (action === 'left' || action === 'right') {
    s.me.heading = (s.me.heading + (action === 'left' ? -TURN : TURN) + 360) % 360;
    emit({ type: 'turn' });
  } else if (action === 'walk') {
    s.walking = !s.walking;
    s.stepIn = 0;
  } else if (action === 'clap') {
    emit({ type: 'clap' });
    // She answers a clap, if she can hear it.
    if (chapter.anklet(s) === 'calling' && far(s) < 30) s.ringIn = Math.min(s.ringIn, 0.7);
  }

  s.time += dt;
  s.hush = Math.max(0, s.hush - dt);
  s.still = s.walking ? 0 : s.still + dt;

  if (s.walking) {
    const a = (s.me.heading * Math.PI) / 180;
    const x = s.me.x + Math.sin(a) * SPEED * dt, y = s.me.y + Math.cos(a) * SPEED * dt;
    const wall = chapter.walls?.find((w) => blocks(w, s.me, { x, y }));
    if (wall || chapter.rail?.(s.me, { x, y })) {
      s.walking = false;
      emit({ type: wall ? 'thud' : 'rail' });
    } else {
      s.me.x = x;
      s.me.y = y;
    }
    s.stepIn -= dt;
    if (s.stepIn <= 0) {
      emit({ type: 'step', ground: chapter.ground(s.me) });
      s.stepIn = 0.55;
    }
    const edge = chapter.river === undefined ? -Infinity : chapter.river + 1.5;
    const b = chapter.bounds;
    if (s.me.x < edge) {
      s.me.x = edge;
      s.walking = false;
      emit({ type: 'splash' });
    }
    if (s.me.x < b.x0 || s.me.x > b.x1 || s.me.y < b.y0 || s.me.y > b.y1) {
      s.me.x = Math.max(b.x0, Math.min(b.x1, s.me.x));
      s.me.y = Math.max(b.y0, Math.min(b.y1, s.me.y));
      s.walking = false;
      emit({ type: 'hedge' });
    }
  }

  chapter.update(s, dt, emit, speaking);

  // Her anklet. Three strokes and a rest while she stands; with every few steps while she moves.
  s.ringIn -= dt;
  if (s.ringIn <= 0 && !speaking) {
    const how = chapter.anklet(s);
    if (how === 'calling') {
      emit({ type: 'ring', delay: 0 });
      emit({ type: 'ring', delay: 0.4 });
      emit({ type: 'ring', delay: 0.8 });
      s.ringIn = 2.8;
    } else if (how === 'walking') {
      emit({ type: 'ring', delay: 0 });
      s.ringIn = 0.56;
    }
  }
  s.thingIn -= dt;
  if (s.thingIn <= 0 && !speaking) {
    for (const thing of chapter.things) {
      emit({ type: thing.kind === 'dog' ? 'bark' : 'drip' });
      s.thingIn = thing.every;
    }
  }
  for (const x of chapter.extras ?? []) {
    const due = Math.floor(s.time / x.every) > Math.floor((s.time - dt) / x.every);
    if (due && !speaking && (!x.shy || bearing(s.me, x.at).far > x.shy)) emit({ type: x.kind });
  }
  return { state: s, events };
}

export interface Reach { kind: 'bell' | 'dog' | 'tap' | 'gutter' | 'frogs' | 'wedding' | 'river' | 'roar'; angle: number; far: number; /** Which of the river's or the roar's places. */ part?: number }

/** Everything that reaches the head, from where. Sound, light and tests all read this one list. */
export function reaches(chapter: Chapter, s: State): Reach[] {
  const list: Reach[] = [{ kind: 'bell', ...bearing(s.me, s.girl) }];
  for (const t of [...chapter.things, ...(chapter.extras ?? [])]) list.push({ kind: t.kind, ...bearing(s.me, t.at) });
  chapter.roar?.forEach((at, part) => list.push({ kind: 'roar', part, ...bearing(s.me, at) }));
  // A river is long, so it is heard from three places along its near bank.
  if (chapter.river !== undefined) [-14, 0, 14].forEach((along, part) => list.push({ kind: 'river', part, ...bearing(s.me, { x: chapter.river!, y: s.me.y + along }) }));
  return list;
}
