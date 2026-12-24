// The page: a first screen, a check by ear, and then four large places to press in the dark.
// The rules are in core/, the sound in sound/.
import { rainLevel, reaches, start as startChapter, step, type Action, type Chapter, type Event, type State } from '../core/engine.ts';
import { after, chapter as chapterOf, NUMBERS } from '../core/story.ts';
import { say, type Key, type Lang } from '../strings.ts';
import { makeNight, type Night } from '../sound/night.ts';
import { age, draw, ending, glint, LAST, type Ping, type View } from '../light/light.ts';
import { button, h } from './dom.ts';

const query = new URLSearchParams(location.search);
// `?seed=4` plays a night again; `?speed=8` lets the browser tests walk fast.
const fixedSeed = Number(query.get('seed')) || 0;
const speed = Math.max(1, Number(query.get('speed')) || 1);

interface Kept { lang: Lang; reader: boolean; deep: boolean; oneEar: boolean; chapter: number; light: boolean; through: boolean }
const KEY = 'follow-the-bell';
function load(): Kept {
  const first: Kept = { lang: navigator.language.startsWith('en') ? 'en' : 'hi', reader: false, deep: false, oneEar: false, chapter: 1, light: false, through: false };
  try { return { ...first, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>) }; } catch { return first; }
}

export function start(root: HTMLElement) {
  const kept = load();
  const keep = (change: Partial<Kept>) => {
    Object.assign(kept, change);
    try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* remembered for this visit only */ }
  };
  const t = (k: Key) => say(k, kept.lang);

  let ctx: AudioContext | undefined;
  let night: Night | undefined;
  let state: State;
  let chapter: Chapter;
  let began = 1;
  let seed = 1;
  let timer = 0;
  let last = 0;
  let speaking = 0; // seconds of speech still to come
  let said: Key = 'lightStart';
  let paused = false;

  const live = h('p', { class: 'sr', 'aria-live': 'assertive' });
  const shown = h('p', { class: 'line', 'aria-hidden': 'true' });

  // Sound as light, when asked for: what has just sounded, and the canvas it is drawn on, behind the buttons.
  let pings: Ping[] = [];
  let ground: View['ground'] = null;
  const canvas = h('canvas', { class: 'light', 'aria-hidden': 'true' });
  let drawn = 0;
  function shine() {
    if (!kept.light || !canvas.isConnected) return;
    const now = performance.now(), dt = Math.min(0.1, (now - drawn) / 1000);
    drawn = now;
    pings = age(pings, ground, dt);
    const { c, w, h: tall } = fit(canvas);
    draw(c, w, tall, { reaches: reaches(chapter, state), pings, ground, rain: rainLevel(state) });
    requestAnimationFrame(shine);
  }
  /** As sharp as the screen, up to twice: more would be slow on an old phone. Drawing is in CSS pixels. */
  function fit(el: HTMLCanvasElement) {
    const w = el.clientWidth, h_ = el.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
    const wide = Math.round(w * k), high = Math.round(h_ * k);
    if (el.width !== wide || el.height !== high) Object.assign(el, { width: wide, height: high });
    const c = el.getContext('2d')!;
    c.setTransform(k, 0, 0, k, 0, 0);
    return { c, w, h: h_ };
  }
  /** Each thing under your feet, and each clap, has its own short shake as well. */
  function shake(e: Event) {
    if (e.type === 'clap') navigator.vibrate?.(20);
    else if (e.type === 'step') navigator.vibrate?.({ brick: [15], wood: [25], mud: [45], grass: [8, 30, 8], gravel: [6, 10, 6, 10, 6] }[e.ground]);
  }

  const synth = window.speechSynthesis as SpeechSynthesis | undefined;
  const voice = () => synth?.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(kept.lang));
  // A browser fills its list of voices a little after it is first asked, so ask now and wait for it.
  let listed = !synth || synth.getVoices().length > 0;
  const voicesListed = new Promise<void>((resolve) => {
    const done = () => { listed = true; resolve(); };
    if (listed) return done();
    synth!.addEventListener?.('voiceschanged', done, { once: true });
    window.setTimeout(done, 2000 / speed);
  });
  // A line that is cut off by the next may report its end after the next has begun.
  let line = 0;
  function speak(text: string, v: SpeechSynthesisVoice, onend?: () => void) {
    const mine = ++line;
    synth!.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/^(बिन्नी|Binni): /, ''));
    u.voice = v;
    u.lang = v.lang;
    u.pitch = text.startsWith('बिन्नी') || text.startsWith('Binni') ? 1.6 : 1;
    if (onend) u.onend = () => { if (mine === line) onend(); };
    synth!.speak(u);
  }
  /** A line is spoken by the phone's voice, or given to the screen reader, never both. */
  function tell(key: Key) {
    said = key;
    const text = t(key);
    if (!kept.reader && !listed) {
      // Hold the night for the voice, and say it when the list has come.
      speaking = 3 / speed;
      night?.duck(true);
      const n = night;
      void voicesListed.then(() => { if (night === n && said === key && !paused) tell(key); });
      return;
    }
    live.textContent = '';
    window.setTimeout(() => { live.textContent = text; }, 30);
    speaking = (0.8 + text.length * 0.075) / speed;
    const v = kept.reader ? undefined : voice();
    if (v) {
      live.setAttribute('aria-live', 'off');
      speak(text, v, () => { speaking = Math.min(speaking, 0.2); });
    } else live.setAttribute('aria-live', 'assertive');
    // With no voice and no reader, the words are there to be read.
    // Someone who plays by light reads the words too.
    shown.textContent = !kept.light && (v || kept.reader) ? '' : text;
    night?.duck(true);
  }

  function hushVoice() {
    synth?.cancel();
    speaking = 0;
    night?.duck(false);
  }

  // The screen is black and the player stands still to listen: ask the phone not to sleep meanwhile.
  let lock: Promise<WakeLockSentinel | undefined> | undefined;
  function wake(on: boolean) {
    void lock?.then((l) => l?.release()).catch(() => {});
    lock = on ? navigator.wakeLock?.request('screen').catch(() => undefined) : undefined;
  }

  function audio() {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  function fresh() {
    void ctx?.close();
    ctx = undefined;
    night = makeNight(audio(), { seed, deep: kept.deep, oneEar: kept.oneEar });
    return night;
  }

  function screen(...children: (Node | false)[]) {
    root.replaceChildren(...children.filter((c): c is Node => !!c), live);
    document.documentElement.lang = kept.lang;
    document.title = t('title');
  }

  /** A bell that fell due while the page was out of sight. */
  let unheard: (() => void) | undefined;

  function stop() {
    unheard = undefined;
    clearInterval(timer);
    wake(false);
    hushVoice();
    void ctx?.close();
    ctx = undefined;
    night = undefined;
  }

  // ---------- the first screen ----------

  function first() {
    stop();
    paused = false;
    live.textContent = '';
    const note = h('p', { class: 'note' });
    void voicesListed.then(() => { if (!voice()) note.textContent = t('noVoice'); });
    screen(h('div', { class: 'page' },
      h('h1', {}, t('title')),
      h('p', {}, t('intro')),
      note,
      button(kept.chapter > 1 ? `${t('cont')}: ${t(`c${kept.chapter}` as Key)}` : t('begin'), () => { keep({ reader: false, light: false }); check(); }, { id: 'begin', class: 'main' }),
      button(t('beginReader'), () => { keep({ reader: true, light: false }); check(); }, { id: 'begin-reader' }),
      button(t('beginLight'), () => { keep({ reader: false, light: true }); play(); }, { id: 'begin-light' }),
      kept.chapter > 1 && button(t('fromStart'), () => { keep({ chapter: 1 }); first(); document.getElementById('begin')!.focus(); }, { id: 'from-start' }),
      // Once someone has been home, any part can be opened: to hand a friend the river, and only the river.
      kept.through && button(t('parts'), () => parts(), { id: 'parts' }),
      button(t('otherLang'), () => { keep({ lang: kept.lang === 'hi' ? 'en' : 'hi' }); first(); document.getElementById('lang')!.focus(); }, { id: 'lang', lang: kept.lang === 'hi' ? 'en' : 'hi' })));
  }

  function parts() {
    const back = (id: string) => { first(); document.getElementById(id)!.focus(); };
    screen(h('div', { class: 'page' },
      h('h1', {}, t('parts')),
      ...NUMBERS.map((n) => button(t(`c${n}` as Key), () => { keep({ chapter: n }); back('begin'); }, { id: `part-${n}` })),
      button(t('back'), () => back('parts'), { id: 'back' })));
    document.getElementById('part-1')!.focus();
  }

  // ---------- the check by ear ----------

  /** Three bells, not all on one side: a lucky guess, a phone's speaker or one dead ear will not get through. */
  function sides() {
    const hook = query.get('side');
    const one = hook ? (hook === 'left' ? -90 : 90) : Math.random() < 0.5 ? -90 : 90;
    return [one, -one, hook || Math.random() < 0.5 ? one : -one];
  }

  function check(asks = sides(), right = 0, wrong = 0, reply?: Key) {
    stop();
    const side = asks[right]!;
    let later = 0;
    const ring = () => {
      clearTimeout(later);
      if (document.hidden) {
        unheard = ring;
        return;
      }
      unheard = undefined;
      const n = fresh();
      n.rain(0, 0.001);
      n.place([{ kind: 'bell', angle: side, far: 2 }], true);
      for (let i = 0; i < 4; i++) n.ring(ctx!.currentTime + 0.1 + i * 0.35);
    };
    const answer = (angle: number) => {
      clearTimeout(later);
      synth?.cancel();
      if (angle !== side) return check(sides(), 0, wrong + 1, 'otherSide');
      if (right < 2) return check(asks, right + 1, wrong, 'yesAgain');
      // Heard with two ears: forget any earlier night that was played with one.
      keep({ oneEar: false });
      play();
    };
    const oneEarOffered = wrong > 1 || kept.oneEar;
    screen(h('div', { class: 'page' },
      h('h1', {}, t('which')),
      !!reply && h('p', { 'aria-hidden': 'true', id: 'reply' }, t(reply)),
      wrong > 1 && h('p', {}, t('oneEar')),
      h('div', { class: 'row' }, button(t('left'), () => answer(-90), { id: 'left', class: 'main' }), button(t('right'), () => answer(90), { id: 'right', class: 'main' })),
      button(t('again'), ring, { id: 'again' }),
      button(t('deeper'), () => {
        keep({ deep: !kept.deep });
        document.getElementById('deeper')!.setAttribute('aria-pressed', String(kept.deep));
        ring();
      }, { id: 'deeper', 'aria-pressed': String(kept.deep) }),
      oneEarOffered && button(t('oneEarPlay'), () => { clearTimeout(later); keep({ oneEar: true }); play(); }, { id: 'one-ear' })));
    document.getElementById('again')!.focus();
    live.textContent = '';
    if (!reply) return ring();
    // Say whether the press was taken, then ring again.
    const text = `${t(reply)}${wrong > 1 && reply === 'otherSide' ? ` ${t('oneEar')}` : ''}`;
    live.setAttribute('aria-live', 'assertive');
    window.setTimeout(() => { live.textContent = text; }, 30);
    const v = kept.reader ? undefined : voice();
    if (v) { live.setAttribute('aria-live', 'off'); speak(text, v); }
    fresh();
    const n = night;
    later = window.setTimeout(() => { if (night === n) ring(); }, (400 + text.length * 70) / speed);
  }

  // ---------- the night ----------

  function sound(events: Event[]) {
    const n = night!, at = ctx!.currentTime + 0.03;
    if (kept.light) {
      ground = glint(events, reaches(chapter, state), state.me, chapter.walls, pings, ground);
      events.forEach(shake);
    }
    for (const e of events) {
      if (e.type === 'ring') n.ring(at + e.delay);
      else if (e.type === 'say') tell(e.key);
      else if (e.type === 'clap') n.clap(at, state.me, chapter.walls);
      else if (e.type === 'step') n.step(at, e.ground);
      else n[e.type](at);
    }
  }

  function advance(action: Action | null, dt: number) {
    const r = step(chapter, state, action, dt, speaking > 0);
    state = r.state;
    if (speaking > 0) {
      speaking = Math.max(0, speaking - dt);
      if (speaking === 0) night!.duck(false);
    }
    night!.place(reaches(chapter, state));
    night!.rain(rainLevel(state), state.walking ? 0.3 : 1);
    sound(r.events);
    const walk = document.getElementById('walk');
    walk?.setAttribute('aria-pressed', String(state.walking));
    document.body.dataset.at = `${state.me.x.toFixed(1)} ${state.me.y.toFixed(1)} ${state.me.heading} ${state.girl.x.toFixed(1)} ${state.girl.y.toFixed(1)}`;
    document.body.dataset.stage = state.stage;
    if (state.stage === 'done' && speaking === 0) end();
  }

  const act = (a: Action) => { if (!paused && night) advance(a, 0); };

  function run() {
    clearInterval(timer);
    last = performance.now();
    timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.2, (now - last) / 1000) * speed;
      last = now;
      if (paused) return;
      // Small steps, so that a fast test walks the same path as a slow player.
      for (let left = dt; left > 0 && state.stage !== 'done'; left -= 0.1) advance(null, Math.min(0.1, left));
      if (state.stage === 'done') advance(null, 0.05 * speed);
      document.body.dataset.loud = night?.loudness().toFixed(2) ?? '';
    }, 50);
  }

  /** `again` keeps the night: the same hands, the same hiding places. */
  function play(again = false) {
    stop();
    seed = fixedSeed || (again ? seed : 1 + Math.floor(Math.random() * 100000));
    began = NUMBERS.includes(Number(query.get('chapter')) as 1) ? Number(query.get('chapter')) : kept.chapter;
    chapter = chapterOf(began, seed);
    fresh();
    paused = false;
    const opening = startChapter(chapter, seed);
    state = opening.state;
    showPlay();
    night!.place(reaches(chapter, state), true);
    sound(opening.events);
    run();
    wake(true);
  }

  function showPlay() {
    screen(
      h('div', { class: 'play' },
        h('h1', { class: 'sr' }, t('title')),
        kept.light && canvas,
        shown,
        h('div', { class: 'strip' },
          button(t('sayAgain'), () => tell(said), { id: 'say' }),
          button(t('pause'), pause, { id: 'pause' })),
        button(t('turnLeft'), () => act('left'), { id: 'turn-left', class: 'turn' }),
        button(t('turnRight'), () => act('right'), { id: 'turn-right' }),
        button(t('walk'), () => act('walk'), { id: 'walk', class: 'wide', 'aria-pressed': 'false' }),
        button(t('clap'), () => act('clap'), { id: 'clap', class: 'wide' })));
    document.getElementById('walk')!.focus();
    pings = [];
    drawn = performance.now();
    requestAnimationFrame(shine);
  }

  function pause() {
    if (!night || paused) return;
    paused = true;
    const cut = speaking > 0;
    hushVoice();
    wake(false);
    void ctx?.suspend();
    screen(h('div', { class: 'page' },
      h('h1', {}, t('paused')),
      button(t('goOn'), () => {
        paused = false;
        void ctx!.resume();
        showPlay();
        last = performance.now();
        wake(true);
        // A line that was cut off is said again, from the start.
        if (cut) tell(said);
      }, { id: 'go-on', class: 'main' }),
      button(t('restart'), () => play(true), { id: 'restart' }),
      button(t('toFirst'), () => { first(); document.getElementById('begin')!.focus(); }, { id: 'to-first' }),
      button(t('otherLang'), () => {
        keep({ lang: kept.lang === 'hi' ? 'en' : 'hi' });
        paused = false;
        // Pausing anew must still know that a line was cut off.
        speaking = cut ? 0.1 : 0;
        pause();
        document.getElementById('lang')!.focus();
      }, { id: 'lang' })));
    document.getElementById('go-on')!.focus();
  }

  function end() {
    clearInterval(timer);
    const next = after(chapter.n);
    keep({ chapter: next ?? 1, through: kept.through || !next });
    if (!next) return lastMoments();
    wake(false);
    live.textContent = '';
    screen(h('div', { class: 'page' },
      h('h1', { id: 'done', tabindex: '-1' }, t(`done${chapter.n}` as Key)),
      button(`${t('nextPart')}: ${t(`c${next}` as Key)}`, () => play(), { id: 'next', class: 'main' }),
      button(t('restart'), () => { keep({ chapter: chapter.n }); play(true); }, { id: 'restart' })));
    document.getElementById('done')!.focus();
  }

  /** Home: the power comes back, she asks for the light off, and the screen stays black. */
  function lastMoments() {
    const n = night!;
    // Its own canvas, so that nothing left over from the night draws on it.
    const finale = h('canvas', { class: 'light', 'aria-hidden': 'true' });
    screen(h('div', { class: 'page', id: 'ending' }, kept.light && finale, shown, h('h1', { class: 'sr' }, t('done7'))));
    n.duck(false);
    /** A line, and the world back at full when it has been said. */
    const line = (key: Key) => {
      tell(key);
      window.setTimeout(() => { if (night === n) { speaking = 0; n.duck(false); } }, (800 + t(key).length * 75) / speed);
    };
    // The fan, the radio and the lane are heard first, at their full loudness, and only then named.
    const script: [number, () => void][] = [
      [LAST.power, () => n.powerBack(ctx!.currentTime + 0.05)],
      [LAST.cheer, () => line('cheer')],
      [LAST.lightOff, () => line('lightOff')],
      [LAST.click, () => { n.click(ctx!.currentTime + 0.05); shown.textContent = ''; }],
      // Indoors: the same rain, on your own roof now.
      [LAST.roof, () => { n.rain(0.15, 1); n.roof(ctx!.currentTime + 0.05); }],
      [LAST.breath, () => n.breath(ctx!.currentTime + 0.05)],
      // Her bell once, from across the room, as she turns over.
      [LAST.bell, () => { n.place([{ kind: 'bell', angle: 70, far: 4 }], true); n.ring(ctx!.currentTime + 0.05); }],
      // Then nothing at all for ten seconds, before there is anything to press.
      [LAST.end, () => {
        clearInterval(timer);
        wake(false);
        live.textContent = '';
        screen(h('div', { class: 'page' },
          h('h1', { id: 'done', tabindex: '-1' }, t('theEnd')),
          button(t('fromStart'), () => first(), { id: 'again-all', class: 'main' })));
        document.getElementById('done')!.focus();
      }],
    ];
    // Its own clock, which waits while the screen is out of sight.
    let at = 0, ticked = performance.now();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show() {
      if (!finale.isConnected || night !== n) return;
      const t_ = at + Math.min(0.1, (performance.now() - ticked) / 1000) * speed;
      const { c, w, h: tall } = fit(finale);
      ending(c, w, tall, t_, still);
      finale.dataset.t = t_.toFixed(1);
      requestAnimationFrame(show);
    }
    if (kept.light) requestAnimationFrame(show);
    timer = window.setInterval(() => {
      ticked = performance.now();
      if (document.hidden) return;
      at += 0.1 * speed;
      while (script.length && at >= script[0]![0] && night === n) script.shift()![1]();
      document.body.dataset.loud = n.loudness().toFixed(2);
    }, 100);
  }

  addEventListener('keydown', (e) => {
    if (e.repeat || !night || !document.querySelector('.play')) return;
    const act_ = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'walk', ArrowDown: 'clap', KeyC: 'clap' } as Record<string, Action>)[e.code];
    if (act_) { e.preventDefault(); act(act_); }
    else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); act('walk'); }
    else if (e.code === 'Escape') pause();
  });
  // Out of sight, nothing sounds, whichever screen it is; and a night being played pauses.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (document.querySelector('.play')) pause();
      else void ctx?.suspend();
    } else {
      if (!paused) void ctx?.resume();
      unheard?.();
    }
  });

  first();
}
