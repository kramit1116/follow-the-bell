// The night, made in code. Works in a live page and in an OfflineAudioContext, so a bot can hear exactly what a player hears.
// The world: x is east, y is north, in metres. Heading 0 looks north and grows clockwise, in degrees.
export const RATE = 44100;
const C = 343;

export function random(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Where a thing is for someone standing at `me`: metres away, and degrees clockwise from the nose (-180 to 180). */
export function bearing(me, to) {
  const dx = to.x - me.x, dy = to.y - me.y;
  const a = (Math.atan2(dx, dy) * 180) / Math.PI - me.heading;
  return { far: Math.hypot(dx, dy), angle: ((((a + 180) % 360) + 360) % 360) - 180 };
}

const made = new Map();
/** Noise is made once for each name and shared: on an old phone this is the dearest thing here. */
function noise(ctx, name, seconds, seed, make = (r) => r() * 2 - 1) {
  const key = `${name} ${ctx.sampleRate}`;
  let b = made.get(key);
  if (b) return b;
  b = new AudioBuffer({ length: Math.round(seconds * ctx.sampleRate), sampleRate: ctx.sampleRate });
  const d = b.getChannelData(0), r = random(seed);
  for (let i = 0; i < d.length; i++) d[i] = make(r, i);
  made.set(key, b);
  return b;
}
function filter(ctx, type, frequency, Q = 0.7, gain = 0) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  f.gain.value = gain;
  return f;
}

/**
 * Puts a mono sound at a place round the head. `kind`:
 *  hrtf  the browser's measured head (PannerNode)
 *  head  our own: two delays, two shadows, nothing measured
 * Both also grow duller behind the listener by `behind` decibels above 3 kHz, because no measured head fits every ear.
 */
export function placer(ctx, out, kind = 'hrtf', behind = 9) {
  const input = ctx.createGain(), air = filter(ctx, 'lowpass', 18000), back = filter(ctx, 'highshelf', 3000, 0.7, 0), focus = ctx.createGain();
  input.connect(air).connect(back).connect(focus);
  let aim;
  if (kind === 'hrtf') {
    const p = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, positionZ: -1 });
    focus.connect(p).connect(out);
    aim = (a, t, k) => { p.positionX.setTargetAtTime(Math.sin(a), t, k); p.positionZ.setTargetAtTime(-Math.cos(a), t, k); };
  } else {
    const merge = ctx.createChannelMerger(2);
    const ears = [-1, 1].map((side, i) => {
      const d = ctx.createDelay(0.01), s = filter(ctx, 'highshelf', 1500, 0.5, 0), g = ctx.createGain();
      focus.connect(d).connect(s).connect(g).connect(merge, 0, i);
      return { side, d, s, g };
    });
    merge.connect(out);
    aim = (a, t, k) => {
      const lateral = Math.asin(Math.sin(a));
      for (const e of ears) {
        const towards = lateral * e.side; // positive when the sound is on this ear's side
        e.d.delayTime.setTargetAtTime(0.001 - (0.0875 / C / 2) * (towards + Math.sin(towards)) , t, k);
        e.s.gain.setTargetAtTime(towards < 0 ? 16 * Math.sin(towards) : 3 * Math.sin(towards), t, k);
        e.g.gain.setTargetAtTime(10 ** ((towards < 0 ? 4 : 1) * Math.sin(towards) / 20), t, k);
      }
    };
  }
  return {
    input,
    /** `oneEar` makes a thing louder the more squarely one faces it, for a single ear or a phone's speaker. */
    set({ far, angle }, { oneEar = false, now = false } = {}) {
      const a = (angle * Math.PI) / 180, t = ctx.currentTime, k = now ? 0.0001 : 0.05;
      aim(a, t, k);
      back.gain.setTargetAtTime(-behind * Math.max(0, -Math.cos(a)), t, k);
      air.frequency.setTargetAtTime(Math.max(1500, 18000 * Math.exp(-far / 70)), t, k);
      focus.gain.setTargetAtTime(oneEar ? 10 ** ((-14 * (1 - Math.cos(a))) / 2 / 20) : 1, t, k);
      input.gain.setTargetAtTime(1 / Math.max(1, far) ** 0.9, t, k);
    },
  };
}

/** One footfall of an anklet: a handful of small brass bells, each a few high partials that do not quite agree. */
function jingle(ctx, which) {
  const r = random(61 + which), bells = [];
  for (let i = 0; i < 5; i++) {
    const at = r() * 0.09, base = 2900 + r() * 700, g = 0.35 + 0.65 * r();
    for (const [ratio, amp, decay] of [[1, 0.5, 0.16], [1.47, 0.45, 0.11], [2.09, 0.3, 0.07]]) bells.push({ at, w: 2 * Math.PI * base * ratio, g: g * amp, decay });
  }
  return noise(ctx, `jingle${which}`, 0.3, 1, (_, i) => {
    let v = 0;
    for (const b of bells) { const t = i / ctx.sampleRate - b.at; if (t > 0) v += b.g * Math.min(1, t / 0.002) * Math.exp((-7 * t) / b.decay) * Math.sin(b.w * t); }
    return v;
  });
}
export function anklet(ctx, out, at, r, level = 1) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = jingle(ctx, Math.floor(r() * 8));
  g.gain.value = level;
  s.connect(g).connect(out);
  s.start(at);
}

export function bark(ctx, out, at, level = 1) {
  for (const dt of [0, 0.28]) {
    const o = ctx.createOscillator(), f = filter(ctx, 'bandpass', 900, 1.5), e = ctx.createGain(), t = at + dt;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(190, t + 0.14);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(level * 3, t + 0.015);
    e.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(f).connect(e).connect(out);
    o.start(t);
    o.stop(t + 0.2);
  }
}

/** Rain all round: a soft bed that differs between the ears, and single drops on leaves. */
function rain(ctx, out, level, seed) {
  const all = ctx.createGain();
  all.connect(out);
  const merge = ctx.createChannelMerger(2);
  for (const ear of [0, 1]) {
    const bed = ctx.createBufferSource(), low = filter(ctx, 'lowpass', 5200, 0.4), high = filter(ctx, 'highpass', 500, 0.4), g = ctx.createGain();
    bed.buffer = noise(ctx, `bed${ear}`, 7, 1 + ear);
    bed.loop = true;
    g.gain.value = level * 0.1;
    bed.connect(low).connect(high).connect(g).connect(merge, 0, ear);
    bed.start(0, (seed * 0.37 + ear) % 7);
    const drops = ctx.createBufferSource(), d = filter(ctx, 'bandpass', 1900, 0.8), dg = ctx.createGain();
    let ring = 0;
    drops.buffer = noise(ctx, `drops${ear}`, 7, 11 + ear, (r) => { if (r() < 45 / ctx.sampleRate) ring = 0.4 + r() * 0.6; ring *= 0.985; return ring * (r() * 2 - 1); });
    drops.loop = true;
    dg.gain.value = level * 0.55;
    drops.connect(d).connect(dg).connect(merge, 0, ear);
    drops.start(0, (seed * 0.53 + ear) % 7);
  }
  merge.connect(all);
  return all.gain;
}

/** The river is long, so it is heard from three places along its near bank. */
function river(ctx, out, kind, seed) {
  return [-14, 0, 14].map((along, i) => {
    const s = ctx.createBufferSource(), f = filter(ctx, 'bandpass', 480 + i * 60, 0.5), wob = ctx.createOscillator(), wg = ctx.createGain(), g = ctx.createGain(), p = placer(ctx, out, kind);
    s.buffer = noise(ctx, `river${i}`, 5, 21 + i);
    s.loop = true;
    wob.frequency.value = 0.7 + i * 0.23;
    wg.gain.value = 130;
    wob.connect(wg).connect(f.frequency);
    wob.start();
    g.gain.value = 1.1;
    s.connect(f).connect(g).connect(p.input);
    s.start(0, (seed * 0.71 + i) % 5);
    return { along, p };
  });
}

/** One clap and what the walls give back: one mirror image for each wall, dulled and late. */
export function clap(ctx, out, me, walls, kind, at) {
  const sound = (into, t, g, cut) => {
    const s = ctx.createBufferSource(), f = filter(ctx, 'lowpass', cut), e = ctx.createGain();
    s.buffer = noise(ctx, 'clap', 0.02, 5, (r, i) => (r() * 2 - 1) * Math.exp(-i / 60));
    e.gain.value = g;
    s.connect(f).connect(e).connect(into);
    s.start(t);
  };
  sound(out, at, 0.35, 9000);
  for (const w of walls) {
    // Walls run north to south at x = w.x, from w.y0 to w.y1.
    if (me.y < w.y0 || me.y > w.y1) continue;
    const b = bearing(me, { x: 2 * w.x - me.x, y: me.y });
    const p = placer(ctx, out, kind, 0);
    p.set(b, { now: true });
    sound(p.input, at + b.far / C, 2.4, 6000);
  }
}

/** The whole night. `world` holds the places of things; `move` tells it where the listener now is. */
export function night(ctx, world, { kind = 'hrtf', seed = 1, oneEar = false, bell = 1.5, rainLevel = 1 } = {}) {
  const sum = ctx.createGain(), limit = ctx.createDynamicsCompressor(), master = ctx.createGain();
  limit.threshold.value = -14;
  limit.ratio.value = 12;
  limit.attack.value = 0.002;
  limit.release.value = 0.15;
  master.gain.value = 0.7;
  sum.connect(limit).connect(master).connect(ctx.destination);
  const r = random(seed + 99);
  const wet = rain(ctx, sum, rainLevel, seed);
  const water = river(ctx, sum, kind, seed);
  const dog = placer(ctx, sum, kind), girl = placer(ctx, sum, kind);
  const move = (me, now = false) => {
    for (const w of water) w.p.set(bearing(me, { x: world.riverX, y: me.y + w.along }), { oneEar, now });
    dog.set(bearing(me, world.dog), { oneEar, now });
    girl.set(bearing(me, world.girl), { oneEar, now });
  };
  return {
    sum,
    move,
    /** Standing still thins the rain; walking brings it back. */
    rain: (level, seconds) => wet.setTargetAtTime(level, ctx.currentTime, seconds / 3),
    ring: (at) => bell && anklet(ctx, girl.input, at, r, bell),
    bark: (at) => bark(ctx, dog.input, at, 2.5),
    step: (at) => {
      const s = ctx.createBufferSource(), f = filter(ctx, 'lowpass', 700), e = ctx.createGain();
      const which = Math.floor(r() * 6);
      s.buffer = noise(ctx, `step${which}`, 0.12, 31 + which, (q, i) => (q() * 2 - 1) * Math.exp(-i / 1400));
      e.gain.value = 0.4;
      s.connect(f).connect(e).connect(sum);
      s.start(at);
    },
    clap: (at, me) => clap(ctx, sum, me, world.walls, kind, at),
  };
}

/** A few seconds of the night as a player would hear it standing still at `me`. Two arrays, left and right. */
export async function listen(me, world, { seconds = 2.2, only, clapAt, ...options } = {}) {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  const n = night(ctx, world, options);
  n.move(me, true);
  if (only !== 'rain') for (let t = 0.25; t < seconds - 0.3; t += 0.56) n.ring(t);
  if (!only) n.bark(0.9);
  if (clapAt !== undefined) n.clap(clapAt, me);
  const b = await ctx.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}
