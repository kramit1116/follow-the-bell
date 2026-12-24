// The page: a first screen, a check by ear, and then four large places to press in the dark.
// The rules are in core/, the sound in sound/.
import { rainLevel, reaches, start as startChapter, step, type Action, type Chapter, type Event, type State } from '../core/engine.ts';
import { after, chapter as chapterOf, NUMBERS } from '../core/story.ts';
import { say, type Key, type Lang } from '../strings.ts';
import { makeNight, type Night } from '../sound/night.ts';
import { age, draw, glint, type Ping, type View } from '../light/light.ts';
import { button, h } from './dom.ts';

const query = new URLSearchParams(location.search);
// `?seed=4` plays a night again; `?speed=8` lets the browser tests walk fast.
const fixedSeed = Number(query.get('seed')) || 0;
const speed = Math.max(1, Number(query.get('speed')) || 1);

interface Kept { lang: Lang; reader: boolean; deep: boolean; oneEar: boolean; chapter: number; light: boolean }
const KEY = 'follow-the-bell';
function load(): Kept {
  const first: Kept = { lang: navigator.language.startsWith('en') ? 'en' : 'hi', reader: false, deep: false, oneEar: false, chapter: 1, light: false };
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
    const w = canvas.clientWidth, h_ = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h_) Object.assign(canvas, { width: w, height: h_ });
    draw(canvas.getContext('2d')!, w, h_, { reaches: reaches(chapter, state), pings, ground, rain: rainLevel(state) });
    requestAnimationFrame(shine);
  }
  /** Each thing under your feet, and each clap, has its own short shake as well. */
  function shake(e: Event) {
    if (e.type === 'clap') navigator.vibrate?.(20);
    else if (e.type === 'step') navigator.vibrate?.({ brick: [15], mud: [45], grass: [8, 30, 8], gravel: [6, 10, 6, 10, 6] }[e.ground]);
  }

  const voice = () => window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(kept.lang));
  /** A line is spoken by the phone's voice, or given to the screen reader, never both. */
  function tell(key: Key) {
    said = key;
    const text = t(key);
    live.textContent = '';
    window.setTimeout(() => { live.textContent = text; }, 30);
    speaking = (0.8 + text.length * 0.075) / speed;
    const v = kept.reader ? undefined : voice();
    if (v) {
      live.setAttribute('aria-live', 'off');
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/^(बिन्नी|Binni): /, ''));
      u.voice = v;
      u.lang = v.lang;
      u.pitch = text.startsWith('बिन्नी') || text.startsWith('Binni') ? 1.6 : 1;
      u.onend = () => { speaking = Math.min(speaking, 0.2); };
      window.speechSynthesis.speak(u);
    } else live.setAttribute('aria-live', 'assertive');
    // With no voice and no reader, the words are there to be read.
    // Someone who plays by light reads the words too.
    shown.textContent = !kept.light && (v || kept.reader) ? '' : text;
    night?.duck(true);
  }

  function hushVoice() {
    window.speechSynthesis?.cancel();
    speaking = 0;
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

  function stop() {
    clearInterval(timer);
    hushVoice();
    void ctx?.close();
    ctx = undefined;
    night = undefined;
  }

  // ---------- the first screen ----------

  function first() {
    stop();
    screen(h('div', { class: 'page' },
      h('h1', {}, t('title')),
      h('p', {}, t('intro')),
      button(kept.chapter > 1 ? `${t('cont')}: ${t(`c${kept.chapter}` as Key)}` : t('begin'), () => { keep({ reader: false, light: false }); check(); }, { id: 'begin', class: 'main' }),
      button(t('beginReader'), () => { keep({ reader: true, light: false }); check(); }, { id: 'begin-reader' }),
      button(t('beginLight'), () => { keep({ reader: false, light: true }); play(); }, { id: 'begin-light' }),
      kept.chapter > 1 && button(t('fromStart'), () => { keep({ chapter: 1 }); first(); document.getElementById('begin')!.focus(); }, { id: 'from-start' }),
      button(t('otherLang'), () => { keep({ lang: kept.lang === 'hi' ? 'en' : 'hi' }); first(); document.getElementById('lang')!.focus(); }, { id: 'lang', lang: kept.lang === 'hi' ? 'en' : 'hi' })));
  }

  // ---------- the check by ear ----------

  function check(wrong = 0) {
    stop();
    const side = Math.random() < 0.5 ? -90 : 90;
    const fixed = query.has('side') ? (query.get('side') === 'left' ? -90 : 90) : side;
    const ring = () => {
      const n = fresh();
      n.rain(0, 0.001);
      n.place([{ kind: 'bell', angle: fixed, far: 2 }], true);
      for (let i = 0; i < 4; i++) n.ring(ctx!.currentTime + 0.1 + i * 0.35);
    };
    const answer = (angle: number) => {
      if (angle === fixed) return play();
      check(wrong + 1);
    };
    screen(h('div', { class: 'page' },
      h('h1', {}, t('which')),
      wrong > 1 && h('p', { role: 'status' }, t('oneEar')),
      h('div', { class: 'row' }, button(t('left'), () => answer(-90), { id: 'left', class: 'main' }), button(t('right'), () => answer(90), { id: 'right', class: 'main' })),
      button(t('again'), ring, { id: 'again' }),
      button(t('deeper'), () => {
        keep({ deep: !kept.deep });
        document.getElementById('deeper')!.setAttribute('aria-pressed', String(kept.deep));
        ring();
      }, { id: 'deeper', 'aria-pressed': String(kept.deep) }),
      wrong > 1 && button(t('oneEarPlay'), () => { keep({ oneEar: true }); play(); }, { id: 'one-ear' })));
    ring();
    document.getElementById('again')!.focus();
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
    }, 50);
  }

  function play() {
    stop();
    seed = fixedSeed || 1 + Math.floor(Math.random() * 100000);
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
    hushVoice();
    void ctx?.suspend();
    screen(h('div', { class: 'page' },
      h('h1', {}, t('paused')),
      button(t('goOn'), () => { paused = false; void ctx!.resume(); showPlay(); last = performance.now(); }, { id: 'go-on', class: 'main' }),
      button(t('restart'), play, { id: 'restart' }),
      button(t('otherLang'), () => { keep({ lang: kept.lang === 'hi' ? 'en' : 'hi' }); paused = false; pause(); }, { id: 'lang' })));
    document.getElementById('go-on')!.focus();
  }

  function end() {
    clearInterval(timer);
    const next = after(chapter.n);
    keep({ chapter: next ?? 1 });
    if (!next) return lastMoments();
    screen(h('div', { class: 'page' },
      h('h1', { id: 'done', tabindex: '-1' }, t(`done${chapter.n}` as Key)),
      button(`${t('nextPart')}: ${t(`c${next}` as Key)}`, play, { id: 'next', class: 'main' }),
      button(t('restart'), () => { keep({ chapter: chapter.n }); play(); }, { id: 'restart' })));
    document.getElementById('done')!.focus();
  }

  /** Home: the power comes back, she asks for the light off, and the screen stays black. */
  function lastMoments() {
    const n = night!;
    screen(h('div', { class: 'page', id: 'ending' }, shown, h('h1', { class: 'sr' }, t('done7'))));
    n.duck(false);
    const later = (seconds: number, what: () => void) => window.setTimeout(() => { if (night === n) what(); }, (seconds * 1000) / speed);
    later(1.5, () => { n.powerBack(ctx!.currentTime + 0.05); tell('cheer'); });
    later(10, () => { n.duck(false); tell('lightOff'); });
    later(14, () => { n.duck(false); n.click(ctx!.currentTime + 0.05); shown.textContent = ''; });
    later(16, () => n.rain(0.5, 2));
    later(19, () => n.ring(ctx!.currentTime + 0.05));
    later(22, () => {
      screen(h('div', { class: 'page' },
        h('h1', { id: 'done', tabindex: '-1' }, t('theEnd')),
        button(t('fromStart'), () => first(), { id: 'again-all', class: 'main' })));
      document.getElementById('done')!.focus();
    });
  }

  addEventListener('keydown', (e) => {
    if (e.repeat || !night || !document.querySelector('.play')) return;
    const act_ = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'walk', ArrowDown: 'clap', KeyC: 'clap' } as Record<string, Action>)[e.code];
    if (act_) { e.preventDefault(); act(act_); }
    else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); act('walk'); }
    else if (e.code === 'Escape') pause();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && document.querySelector('.play')) pause(); });

  first();
}
