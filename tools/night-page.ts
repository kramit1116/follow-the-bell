// What the bot is allowed: to hear a few seconds of the night as the game would sound it, as two arrays.
import { rainLevel, reaches, step, type Event, type Ground, type State } from '../src/core/engine.ts';
import { chapter } from '../src/core/story.ts';
import { makeNight, type Options } from '../src/sound/night.ts';

export const RATE = 44100;

/** The game runs on for `seconds` with the player doing nothing; returns what reached the ears, and the game after. */
export async function hear(from: State, seconds: number, options: Options, clap = false) {
  const c = chapter(from.chapter, from.seed);
  let state = from;
  const events: { at: number; event: Event }[] = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const r = step(c, state, null, 0.1);
    state = r.state;
    for (const event of r.events) events.push({ at: t, event });
  }
  const ctx = new OfflineAudioContext(2, Math.round((seconds + 0.4) * RATE), RATE);
  const night = makeNight(ctx, options);
  night.place(reaches(c, from), true);
  night.rain(rainLevel(state), 0.001);
  if (clap) night.clap(0.2, from.me, c.walls);
  for (const { at, event } of events) {
    if (event.type === 'ring') night.ring(at + 0.05 + event.delay);
    else if (event.type === 'bark' || event.type === 'drip' || event.type === 'gutter' || event.type === 'frogs' || event.type === 'wedding') night[event.type](at + 0.05);
  }
  const b = await ctx.startRendering();
  return { left: b.getChannelData(0), right: b.getChannelData(1), state, events: events.map((e) => e.event) };
}

/** Three footsteps on a ground, in the rain of someone walking. */
export async function feet(ground: Ground, seed: number) {
  const ctx = new OfflineAudioContext(2, Math.round(1.8 * RATE), RATE);
  const night = makeNight(ctx, { seed });
  night.rain(1, 0.001);
  for (let i = 0; i < 3; i++) night.step(0.1 + i * 0.55, ground);
  const b = await ctx.startRendering();
  return b.getChannelData(0).map((v, i) => (v + b.getChannelData(1)[i]!) / 2);
}

/** Steps on one ground with no rain, each on its own, to see that no two are the same recording. */
export async function footfalls(ground: Ground, count: number) {
  const ctx = new OfflineAudioContext(2, Math.round(count * 0.55 * RATE), RATE);
  const night = makeNight(ctx, { seed: 1 });
  night.rain(0, 0.0001);
  for (let i = 0; i < count; i++) night.step(0.1 + i * 0.55, ground);
  const all = (await ctx.startRendering()).getChannelData(0);
  const size = Math.round(0.55 * RATE);
  // The first is left out: the rain is still dying away under it.
  return Array.from({ length: count - 1 }, (_, i) => all.slice((i + 1) * size, (i + 2) * size));
}
