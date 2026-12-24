// The night, made in code. It runs in a live page and in an OfflineAudioContext, so a bot can hear exactly
// what a player hears.
import { answers, random, type Listener, type Wall } from '../core/world.ts';
import type { Ground, Reach } from '../core/engine.ts';

export interface Options {
  seed?: number;
  /** Makes a thing louder the more squarely one faces it, for a single ear or a phone's speaker. */
  oneEar?: boolean;
  /** For ears that no longer hear high: the anklet two octaves or so lower. */
  deep?: boolean;
  /** 0 silences the anklet: the control for the bot, which must then get nowhere. */
  bell?: number;
}

const made = new Map<string, AudioBuffer>();
/** Noise is made once for each name and shared: on an old phone this is the dearest thing here. */
function buffer(ctx: BaseAudioContext, name: string, seconds: number, fill: (i: number, r: () => number) => number, seed = 1) {
  const key = `${name} ${ctx.sampleRate}`;
  let b = made.get(key);
  if (b) return b;
  b = new AudioBuffer({ length: Math.round(seconds * ctx.sampleRate), sampleRate: ctx.sampleRate });
  const d = b.getChannelData(0), r = random(seed);
  for (let i = 0; i < d.length; i++) d[i] = fill(i, r);
  made.set(key, b);
  return b;
}
const white = (_: number, r: () => number) => r() * 2 - 1;

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, Q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  return f;
}
function source(ctx: BaseAudioContext, b: AudioBuffer, loop = false) {
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = loop;
  return s;
}
function level(ctx: BaseAudioContext, value: number) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/**
 * Puts a mono sound at a place round the head with the browser's measured head. Behind you it is also duller,
 * because no measured head fits every ear and front and back would sound alike.
 */
export function placer(ctx: BaseAudioContext, out: AudioNode, behind = 9, fade = 0.9, near = 1) {
  const input = ctx.createGain(), air = filter(ctx, 'lowpass', 18000), back = filter(ctx, 'highshelf', 3000), focus = ctx.createGain();
  const pan = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, positionZ: -1 });
  input.connect(air).connect(back).connect(focus).connect(pan).connect(out);
  return {
    input,
    set({ far, angle }: { far: number; angle: number }, oneEar = false, now = false) {
      const a = (angle * Math.PI) / 180, t = ctx.currentTime, k = now ? 0.0001 : 0.05;
      pan.positionX.setTargetAtTime(Math.sin(a), t, k);
      pan.positionZ.setTargetAtTime(-Math.cos(a), t, k);
      back.gain.setTargetAtTime(-behind * Math.max(0, -Math.cos(a)), t, k);
      air.frequency.setTargetAtTime(Math.max(1500, 18000 * Math.exp(-far / 70)), t, k);
      focus.gain.setTargetAtTime(oneEar ? 10 ** ((-14 * (1 - Math.cos(a))) / 2 / 20) : 1, t, k);
      // Closer than `near`, a voice grows no louder: nobody's ear should be rung.
      input.gain.setTargetAtTime(1 / Math.max(near, far) ** fade, t, k);
    },
  };
}

/** One footfall of an anklet: a handful of small brass bells, each a few high partials that do not quite agree. */
function jingle(ctx: BaseAudioContext, which: number, deep: boolean) {
  const r = random(61 + which);
  const bells: { at: number; w: number; g: number; decay: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const at = r() * 0.09, base = (deep ? 900 : 2900) + r() * (deep ? 250 : 700), g = 0.35 + 0.65 * r();
    for (const [ratio, amp, decay] of [[1, 0.5, 0.16], [1.47, 0.45, 0.11], [2.09, 0.3, 0.07]] as const) bells.push({ at, w: 2 * Math.PI * base * ratio, g: g * amp, decay });
  }
  return buffer(ctx, `jingle${which}${deep ? 'd' : ''}`, 0.3, (i) => {
    let v = 0;
    for (const b of bells) {
      const t = i / ctx.sampleRate - b.at;
      if (t > 0) v += b.g * Math.min(1, t / 0.002) * Math.exp((-7 * t) / b.decay) * Math.sin(b.w * t);
    }
    return v;
  });
}

/** A seed from every letter of a name, so that `step0` and `step1` are different noise. For what is heard over and over. */
const seedOf = (name: string) => [...name].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/** A short burst of noise with a shape: feet, splashes, leaves. `rate` above 1 is a little higher and shorter. */
function burst(ctx: BaseAudioContext, out: AudioNode, at: number, name: string, seconds: number, fall: number, type: BiquadFilterType, hz: number, gain: number, rise = 0.004, q = 0.7, rate = 1, seed = name.length * 7 + 3) {
  const b = buffer(ctx, name, seconds, (i, r) => (r() * 2 - 1) * Math.exp(-i / fall) * Math.min(1, i / (rise * ctx.sampleRate)), seed);
  const s = source(ctx, b);
  s.playbackRate.value = rate;
  s.connect(filter(ctx, type, hz * rate, q)).connect(level(ctx, gain)).connect(out);
  s.start(at);
}

/** A voice of an animal: a sawtooth through a throat, with a pitch that falls, and for a goat, shakes. */
function cry(ctx: BaseAudioContext, out: AudioNode, at: number, from: number, to: number, length: number, gain: number, shake = 0) {
  const o = ctx.createOscillator(), f = filter(ctx, 'bandpass', shake ? 1300 : 900, 1.5), e = level(ctx, 0);
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + length * 0.8);
  e.gain.setValueAtTime(0, at);
  e.gain.linearRampToValueAtTime(gain, at + 0.03);
  e.gain.exponentialRampToValueAtTime(0.001, at + length);
  o.connect(f).connect(e).connect(out);
  if (shake) {
    const v = ctx.createOscillator(), depth = level(ctx, shake);
    v.frequency.value = 9;
    v.connect(depth).connect(o.frequency);
    v.start(at);
    v.stop(at + length);
  }
  o.start(at);
  o.stop(at + length + 0.02);
}

/** Rain all round: a soft bed that differs between the ears, and single drops on leaves. */
function rain(ctx: BaseAudioContext, out: AudioNode, seed: number) {
  const all = level(ctx, 1);
  const merge = ctx.createChannelMerger(2);
  for (const ear of [0, 1]) {
    const bed = source(ctx, buffer(ctx, `bed${ear}`, 7, white, 1 + ear), true);
    bed.connect(filter(ctx, 'lowpass', 5200, 0.4)).connect(filter(ctx, 'highpass', 500, 0.4)).connect(level(ctx, 0.1)).connect(merge, 0, ear);
    bed.start(0, (seed * 0.37 + ear) % 7);
    let ring = 0;
    const drops = source(ctx, buffer(ctx, `drops${ear}`, 7, (_, r) => {
      if (r() < 45 / ctx.sampleRate) ring = 0.4 + r() * 0.6;
      ring *= 0.985;
      return ring * (r() * 2 - 1);
    }, 11 + ear), true);
    drops.connect(filter(ctx, 'bandpass', 1900, 0.8)).connect(level(ctx, 0.55)).connect(merge, 0, ear);
    drops.start(0, (seed * 0.53 + ear) % 7);
  }
  merge.connect(all).connect(out);
  return all.gain;
}

/** How loud the whole night is, and the ceiling nothing may pass (−6 dBFS). */
export const MASTER = 0.55;
export const CEILING = 0.5;

export function makeNight(ctx: BaseAudioContext, { seed = 1, oneEar = false, deep = false, bell = 1 }: Options = {}) {
  // Everything goes through a gentle limiter and then a soft ceiling, so that nothing can hurt.
  const sum = level(ctx, 1), duck = level(ctx, 1), limit = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper();
  limit.threshold.value = -16;
  limit.ratio.value = 12;
  limit.attack.value = 0.002;
  limit.release.value = 0.15;
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) curve[i] = CEILING * Math.tanh(((i / 512) - 1) / CEILING);
  soft.curve = curve;
  sum.connect(duck).connect(limit).connect(level(ctx, MASTER)).connect(soft).connect(ctx.destination);

  const r = random(seed + 99);
  const wet = rain(ctx, sum, seed);
  const water = [0, 1, 2].map((i) => {
    const s = source(ctx, buffer(ctx, `river${i}`, 5, white, 21 + i), true);
    const f = filter(ctx, 'bandpass', 480 + i * 60, 0.5), wob = ctx.createOscillator(), depth = level(ctx, 130), p = placer(ctx, sum);
    wob.frequency.value = 0.7 + i * 0.23;
    wob.connect(depth).connect(f.frequency);
    wob.start();
    const on = level(ctx, 0);
    s.connect(f).connect(on).connect(p.input);
    s.start(0, (seed * 0.71 + i) % 5);
    return { p, on };
  });
  // Her anklet carries further than nature would let it: it has to be found through the rain.
  const dog = placer(ctx, sum), tap = placer(ctx, sum, 9, 0.7), girl = placer(ctx, sum, 9, 0.7, deep ? 5 : 3);
  const gutter = placer(ctx, sum, 9, 0.7), frogs = placer(ctx, sum, 9, 0.7, 4), wedding = placer(ctx, sum, 6, 0.3);
  const voices = { bell: girl, dog, tap, gutter, frogs, wedding };
  // The water under the bridge: a wide, low rush that drowns whatever is far.
  const roar = [0, 1].map((i) => {
    const s = source(ctx, buffer(ctx, `roar${i}`, 5, white, 31 + i), true), p = placer(ctx, sum, 0, 0.3), on = level(ctx, 0);
    s.connect(filter(ctx, 'lowpass', 900 + i * 150)).connect(on).connect(p.input);
    s.start(0, (seed * 0.43 + i) % 5);
    return { p, on };
  });
  let footfall = 0;
  // A chapter with no river has none to be heard.
  const banks = water.map(() => false);

  return {
    /** Moves everything to where it now is for the listener. */
    place(list: Reach[], now = false) {
      for (const x of list) {
        if (x.kind === 'roar') {
          roar[x.part!]!.p.set(x, false, now);
          roar[x.part!]!.on.gain.value = 0.65;
          continue;
        }
        if (x.kind !== 'river') {
          voices[x.kind].set(x, oneEar, now);
          continue;
        }
        const w = water[x.part!]!;
        w.p.set(x, oneEar, now);
        if (!banks[x.part!]) {
          banks[x.part!] = true;
          w.on.gain.value = 1.1;
        }
      }
    },
    /** Standing still thins the rain; walking brings it back. */
    rain: (value: number, seconds = 0.3) => wet.setTargetAtTime(value, ctx.currentTime, seconds),
    /** How loud the world is under the voice: 1 when nobody speaks. */
    loudness: () => duck.gain.value,
    /** While someone speaks, the world drops by 10 dB. */
    duck: (on: boolean) => duck.gain.setTargetAtTime(on ? 0.32 : 1, ctx.currentTime, 0.12),
    ring(at: number) {
      if (!bell) return;
      const s = source(ctx, jingle(ctx, Math.floor(r() * 8), deep));
      s.connect(level(ctx, deep ? 1.6 : 1.5)).connect(girl.input);
      s.start(at);
    },
    bark(at: number) {
      for (const dt of [0, 0.28]) cry(ctx, dog.input, at + dt, 420, 190, 0.17, 7);
    },
    bleat(at: number) {
      cry(ctx, girl.input, at, 480, 400, 0.7, 1.2, 40);
      cry(ctx, girl.input, at + 0.9, 500, 420, 0.5, 1, 40);
    },
    /**
     * Four grounds, told apart by where their energy lies and how long it lasts. No two footfalls are quite
     * alike: left and right differ, and each is a shade higher or lower, softer or firmer.
     */
    step(at: number, ground: Ground = 'mud') {
      // Twelve recordings for each ground, taken in turn: left has the even ones, right the odd.
      const w = footfall++ % 12, leftFoot = w % 2 === 0;
      const rate = (leftFoot ? 0.96 : 1.04) * (0.96 + 0.08 * r()), weight = (leftFoot ? 0.9 : 1.05) * (0.88 + 0.24 * r());
      const foot = (dt: number, name: string, seconds: number, fall: number, type: BiquadFilterType, hz: number, gain: number, rise: number, q = 0.7) =>
        burst(ctx, sum, at + dt, name, seconds, fall, type, hz, gain * weight, rise, q, rate, seedOf(name));
      if (ground === 'brick') {
        foot(0, `brick${w}`, 0.05, 240, 'bandpass', 2300, 0.9, 0.001);
        foot(0, `heel${w}`, 0.06, 500, 'lowpass', 350, 0.5, 0.004);
      } else if (ground === 'mud') {
        foot(0, `step${w}`, 0.14, 1400, 'lowpass', 500, 0.55, 0.004);
        foot(0.1 + 0.025 * r(), `suck${w}`, 0.14, 1200, 'bandpass', 650, 0.35, 0.05);
      } else if (ground === 'grass') foot(0, `swish${w}`, 0.3, 4200, 'highpass', 4200, 0.3, 0.07);
      else if (ground === 'wood') {
        // A plank: a hollow knock with a short ring.
        foot(0, `plank${w}`, 0.16, 1000, 'bandpass', 225 + ((w * 5) % 12) * 9, 2.2, 0.001, 7);
        foot(0, `tock${w}`, 0.03, 150, 'bandpass', 1100, 0.45, 0.001, 2);
      } else for (let i = 0; i < 7; i++) foot(i * 0.021 + r() * 0.012, `grit${(w + i) % 9}`, 0.012, 90, 'bandpass', 1600 + r() * 2200, 0.8, 0.0005);
    },
    drip(at: number) {
      // Water falling into water: a small note that rises.
      for (const [d, f] of [[0, 420], [0.17, 540]] as const) {
        const o = ctx.createOscillator(), e = level(ctx, 0), t = at + d;
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.06);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.9, t + 0.005);
        e.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        o.connect(e).connect(tap.input);
        o.start(t);
        o.stop(t + 0.1);
      }
    },
    /** A drop falling from a tin spout: a small hard note with a second one after. */
    gutter(at: number) {
      for (const [d, k] of [[0, 1], [0.31, 0.6]] as const) {
        for (const [hz, amp] of [[610, 0.3], [1480, 0.16]] as const) {
          const o = ctx.createOscillator(), e = level(ctx, 0), t = at + d;
          o.frequency.value = hz;
          e.gain.setValueAtTime(0, t);
          e.gain.linearRampToValueAtTime(amp * k, t + 0.002);
          e.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          o.connect(e).connect(gutter.input);
          o.start(t);
          o.stop(t + 0.17);
        }
      }
    },
    /** Two frogs, one answering the other. */
    frogs(at: number) {
      for (const [d, hz] of [[0, 115], [0.55, 150]] as const) {
        const o = ctx.createOscillator(), mouth = filter(ctx, 'bandpass', hz * 6, 3), e = level(ctx, 0), t = at + d;
        o.type = 'sawtooth';
        o.frequency.value = hz;
        e.gain.setValueAtTime(0, t);
        for (let i = 0; i < 9; i++) {
          e.gain.linearRampToValueAtTime(0.9, t + i * 0.034 + 0.008);
          e.gain.linearRampToValueAtTime(0.05, t + i * 0.034 + 0.03);
        }
        e.gain.linearRampToValueAtTime(0, t + 0.33);
        o.connect(mouth).connect(e).connect(frogs.input);
        o.start(t);
        o.stop(t + 0.34);
      }
    },
    /** Somebody's generator, a long way off, and the thump of their drum. */
    wedding(at: number) {
      for (let i = 0; i < 30; i++) burst(ctx, wedding.input, at + i * 0.08, 'chug', 0.07, 900, 'lowpass', 160, 0.55, 0.01);
      for (const d of [0, 0.6, 0.9, 1.2, 1.8]) burst(ctx, wedding.input, at + d, 'dhol', 0.2, 1800, 'bandpass', 190, 1.1, 0.004, 3);
    },
    /** Rain on your own tin roof: many small drums, where there was open sky. */
    roof(at: number) {
      for (const ear of [0, 1]) {
        let ring = 0;
        const tin = source(ctx, buffer(ctx, `tin${ear}`, 6, (_, r) => {
          if (r() < 70 / ctx.sampleRate) ring = 0.3 + r() * 0.7;
          ring *= 0.975;
          return ring * (r() * 2 - 1);
        }, 51 + ear), true);
        const pan = ctx.createStereoPanner(), up = level(ctx, 0);
        pan.pan.value = ear ? 0.6 : -0.6;
        for (const [hz, gain] of [[430, 1.6], [1250, 0.7]] as const) tin.connect(filter(ctx, 'bandpass', hz, 2.5)).connect(level(ctx, gain)).connect(up);
        up.gain.setValueAtTime(0, at);
        up.gain.linearRampToValueAtTime(0.5, at + 2.5);
        up.connect(pan).connect(sum);
        tin.start(at, ear);
      }
    },
    /** One long breath out. */
    breath(at: number) {
      const air = source(ctx, buffer(ctx, 'breath', 3.2, white, 61)), e = level(ctx, 0);
      air.connect(filter(ctx, 'bandpass', 620, 0.7)).connect(filter(ctx, 'lowpass', 1400)).connect(e).connect(sum);
      e.gain.setValueAtTime(0, at);
      e.gain.linearRampToValueAtTime(0.16, at + 1);
      e.gain.linearRampToValueAtTime(0.0, at + 3);
      air.start(at);
    },
    /** A turn is a small shuffle of the feet, two soft scuffs. */
    turn(at: number) {
      burst(ctx, sum, at, 'scuff', 0.1, 1100, 'bandpass', 900, 0.22, 0.02);
      burst(ctx, sum, at + 0.13, 'scuffle', 0.1, 900, 'bandpass', 700, 0.16, 0.02);
    },
    splash(at: number) {
      burst(ctx, sum, at, 'splash', 0.5, 4000, 'bandpass', 1400, 0.5, 0.02);
    },
    /** A hand meeting brick. */
    thud(at: number) {
      burst(ctx, sum, at, 'thud', 0.12, 900, 'lowpass', 300, 0.7);
    },
    /** The power comes back: a fan starts, a radio wakes in the middle of its tune, the lane cheers. */
    powerBack(at: number) {
      const fan = source(ctx, buffer(ctx, 'fan', 3, white, 41), true), g = level(ctx, 0), beat = ctx.createOscillator(), depth = level(ctx, 0.05);
      fan.connect(filter(ctx, 'lowpass', 350)).connect(g).connect(sum);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.42, at + 2.5);
      g.gain.linearRampToValueAtTime(0, at + 11);
      beat.frequency.setValueAtTime(1, at);
      beat.frequency.linearRampToValueAtTime(11, at + 3);
      beat.connect(depth).connect(g.gain);
      fan.start(at);
      fan.stop(at + 11.2);
      beat.start(at);
      beat.stop(at + 11.2);
      // Our own tune, on a small radio: the only tune in the night.
      const small = filter(ctx, 'bandpass', 1500, 0.8), radio = level(ctx, 2.8);
      small.connect(radio).connect(sum);
      [0, 2, 4, 7, 4, 2, 4, 0, -3, 0, 2, 0].forEach((step, i) => {
        const o = ctx.createOscillator(), e = level(ctx, 0), t = at + 1.2 + i * 0.32;
        o.type = 'triangle';
        o.frequency.value = 523 * 2 ** (step / 12);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.12, t + 0.03);
        e.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(e).connect(small);
        o.start(t);
        o.stop(t + 0.32);
      });
      // Many voices at once, far off, rising and falling, and then the far end of the lane takes it up.
      for (let i = 0; i < 18; i++) {
        const t = at + (i < 9 ? 0.3 : 1.5) + r() * 0.6, o = ctx.createOscillator(), e = level(ctx, 0), mouth = filter(ctx, 'bandpass', 700 + r() * 600, 2);
        const f = 180 + r() * 220;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t);
        o.frequency.linearRampToValueAtTime(f * 1.35, t + 0.5);
        o.frequency.linearRampToValueAtTime(f * 1.1, t + 1.4);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.19, t + 0.45);
        e.gain.linearRampToValueAtTime(0, t + 1.5);
        o.connect(mouth).connect(e).connect(sum);
        o.start(t);
        o.stop(t + 1.6);
      }
    },
    /** The click of a switch. */
    click(at: number) {
      burst(ctx, sum, at, 'click', 0.02, 60, 'bandpass', 3000, 0.6, 0.0005);
    },
    /** A hand or a shin meeting the wooden rail. */
    rail(at: number) {
      for (const d of [0, 0.09]) burst(ctx, sum, at + d, 'rail', 0.2, 1400, 'bandpass', 430, 2.4 - d * 12, 0.001, 9);
    },
    hedge(at: number) {
      burst(ctx, sum, at, 'leaves', 0.35, 3000, 'highpass', 2500, 0.25, 0.04);
    },
    /** A hand taking yours: two soft warm notes, and the anklet close by. */
    hand(at: number) {
      for (const [i, f] of [330, 415].entries()) {
        const o = ctx.createOscillator(), e = level(ctx, 0), t = at + i * 0.3;
        o.frequency.value = f;
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.14, t + 0.15);
        e.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
        o.connect(e).connect(sum);
        o.start(t);
        o.stop(t + 1.7);
      }
    },
    /**
     * One clap, and what comes back. Stronger than nature and later, so that a person can hear two things and
     * not one: a wall gives a sharp "tak" from its side, an opening a low empty "hoom".
     */
    clap(at: number, me: Listener, walls: Wall[] = []) {
      // Your own two palms: full and close, so that nobody takes the wall's answer for the clap.
      burst(ctx, sum, at, 'palms', 0.06, 420, 'bandpass', 950, 2.2, 0.001, 0.9);
      burst(ctx, sum, at, 'snap', 0.02, 70, 'highpass', 1500, 0.6, 0.0005);
      for (const a of answers(me, walls)) {
        const p = placer(ctx, sum, 0, 0);
        p.set(a, false, true);
        if (a.hollow) burst(ctx, p.input, at + 0.1, 'hollow', 0.3, 3500, 'bandpass', 330, 3.2, 0.03, 8);
        else burst(ctx, p.input, at + 0.06 + a.far * 0.012, 'wall', 0.06, 700, 'bandpass', 2600, 3 / (1 + a.far * 0.25), 0.001, 1.5);
      }
    },
  };
}
export type Night = ReturnType<typeof makeNight>;
