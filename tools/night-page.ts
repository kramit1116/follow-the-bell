// What the bot is allowed: to hear a few seconds of the night as the game would sound it, as two arrays.
import { rainLevel, reaches, step, type Event, type State } from '../src/core/river.ts';
import { makeNight, type Options } from '../src/sound/night.ts';

export const RATE = 44100;

/** The game runs on for `seconds` with the player doing nothing; returns what reached the ears, and the game after. */
export async function hear(from: State, seconds: number, options: Options) {
  let state = from;
  const events: { at: number; event: Event }[] = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const r = step(state, null, 0.1);
    state = r.state;
    for (const event of r.events) events.push({ at: t, event });
  }
  const ctx = new OfflineAudioContext(2, Math.round((seconds + 0.4) * RATE), RATE);
  const night = makeNight(ctx, options);
  night.place(reaches(from), true);
  night.rain(rainLevel(state), 0.001);
  for (const { at, event } of events) {
    if (event.type === 'ring') night.ring(at + 0.05 + event.delay);
    else if (event.type === 'bark') night.bark(at + 0.05);
  }
  const b = await ctx.startRendering();
  return { left: b.getChannelData(0), right: b.getChannelData(1), state, events: events.map((e) => e.event) };
}
