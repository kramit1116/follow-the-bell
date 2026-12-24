// The whole chapter on the real page, by keyboard alone and by clicks alone, as a screen reader would press.
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { home } from '../../src/core/chapters/home.ts';
// @ts-expect-error a plain script shared with the tools
import { serve } from '../../tools/serve.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let server: { url: string; close: () => Promise<void> };
let browser: Browser;
beforeAll(async () => { server = await serve(); browser = await chromium.launch(); });
afterAll(async () => { await browser.close(); await server.close(); });

async function open(query = '', size = { width: 390, height: 780 }) {
  const page = await browser.newPage({ viewport: size });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${server.url}?${query}`);
  return { page, errors };
}
/** The three bells of the check by ear; `?side=` says where the first is, and they swing from there. */
async function byEar(page: Page, first: 'left' | 'right' = 'left') {
  const other = first === 'left' ? 'right' : 'left';
  for (const side of [first, other, first]) await page.click(`#${side}`);
}
const loud = (page: Page) => page.evaluate(() => Number(document.body.dataset.loud));
const hide = (page: Page, hidden: boolean) => page.evaluate((v) => {
  Object.defineProperty(document, 'hidden', { value: v, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
const at = (page: Page) => page.evaluate(() => document.body.dataset.at!.split(' ').map(Number) as [number, number, number, number, number]);
const stage = (page: Page) => page.evaluate(() => document.body.dataset.stage);

/** Plays to the end, pressing only what `press` presses. It peeks at where she is: finding her by ear is the bot's test. */
async function playThrough(page: Page, press: (what: 'walk' | 'left' | 'right') => Promise<void>) {
  await press('walk');
  await expect.poll(() => stage(page), { timeout: 60000 }).toBe('lost');
  let walking = false;
  for (let i = 0; i < 300; i++) {
    if ((await stage(page)) === 'done') return;
    const [x, y, heading, gx, gy] = await at(page);
    const angle = (((Math.atan2(gx - x, gy - y) * 180) / Math.PI - heading + 540) % 360) - 180;
    if (Math.abs(angle) > 20) {
      // Stand while turning, so that a fast night cannot carry you past her.
      if (walking) { await press('walk'); walking = false; }
      await press(angle > 0 ? 'right' : 'left');
    } else {
      walking = (await page.locator('#walk').getAttribute('aria-pressed').catch(() => 'false')) === 'true';
      if (!walking) { await press('walk'); walking = true; }
      await page.waitForTimeout(120);
    }
  }
  throw new Error('not found');
}

describe('the moment', () => {
  it('can be reached and finished with clicks alone', async () => {
    const { page, errors } = await open('chapter=5&seed=4&speed=4&side=left');
    await page.click('#lang:has-text("English")').catch(() => {});
    await page.click('#begin-reader');
    await byEar(page);
    await playThrough(page, (what) => page.evaluate((id) => document.getElementById(id)?.click(), what === 'walk' ? 'walk' : `turn-${what}`));
    await page.locator('#done').waitFor({ timeout: 30000 });
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('done');
    expect(errors).toEqual([]);
  });

  it('can be reached and finished with the keyboard alone', async () => {
    const { page, errors } = await open('chapter=5&seed=7&speed=4&side=right');
    await page.locator('#begin').focus();
    await page.keyboard.press('Enter');
    for (const side of ['right', 'left', 'right']) {
      await page.locator(`#${side}`).focus();
      await page.keyboard.press('Enter');
    }
    await playThrough(page, (what) => page.keyboard.press({ walk: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight' }[what]));
    await page.locator('#done').waitFor({ timeout: 30000 });
    expect(errors).toEqual([]);
  });
});

describe('the night in order', () => {
  it('goes from the first chapter to the next, and remembers where they were', async () => {
    const { page, errors } = await open('seed=3&speed=4&side=left');
    await page.click('#begin');
    await byEar(page);
    for (const wait of ['tap', 'gate']) {
      await expect.poll(() => stage(page), { timeout: 60000 }).toBe(wait);
      for (let i = 0; i < 200 && (await stage(page)) === wait; i++) {
        const [x, y, heading, gx, gy] = await at(page);
        const angle = (((Math.atan2(gx - x, gy - y) * 180) / Math.PI - heading + 540) % 360) - 180;
        const walking = (await page.locator('#walk').getAttribute('aria-pressed')) === 'true';
        if (Math.abs(angle) > 20) {
          if (walking) await page.click('#walk');
          await page.click(angle > 0 ? '#turn-right' : '#turn-left');
        } else {
          if (!walking) await page.click('#walk');
          await page.waitForTimeout(100);
        }
      }
    }
    await page.locator('#next').waitFor({ timeout: 30000 });
    await page.reload();
    expect(await page.locator('#begin').innerText()).toMatch(/Underfoot|पैरों तले/);
    expect(errors).toEqual([]);
  });
});

/** From the start of the last part to the doorway of home. */
async function goHome(page: Page) {
    await expect.poll(() => stage(page)).toBe('pump');
    // The night can end between a look and a press: press whatever is still there.
    const tap = (id: string) => page.evaluate((i) => document.getElementById(i)?.click(), id);
    // Where the pump and the door are for this night.
    const c = home(3);
    const pump = c.things[0]!.at;
    const [a, b] = c.walls!;
    const door = { x: (a!.to + b!.from) / 2, y: a!.at };
    for (const [target, near] of [[pump, 1.5], [{ x: door.x, y: door.y - 1.2 }, 0.7], [{ x: door.x, y: door.y + 2 }, 0.5]] as const) {
      for (let i = 0; i < 300 && (await stage(page)) !== 'done'; i++) {
        const [x, y, heading] = await at(page);
        if (Math.hypot(target.x - x, target.y - y) < near) break;
        const angle = (((Math.atan2(target.x - x, target.y - y) * 180) / Math.PI - heading + 540) % 360) - 180;
        const walking = (await page.locator('#walk').getAttribute('aria-pressed').catch(() => 'false')) === 'true';
        if (Math.abs(angle) > 16) {
          if (walking) await tap('walk');
          await tap(angle > 0 ? 'turn-right' : 'turn-left');
        } else {
          if (!walking) await tap('walk');
          await page.waitForTimeout(60);
        }
      }
    }
}

describe('the end of the night', () => {
  it('brings the power back, turns the light off, and says good night', async () => {
    const { page, errors } = await open('chapter=7&seed=3&speed=6&side=left');
    await page.click('#begin');
    await byEar(page);
    await goHome(page);
    await page.locator('#again-all').waitFor({ timeout: 60000 });
    expect(await page.locator('h1').innerText()).toMatch(/Good night|शुभ रात्रि/);
    expect(errors).toEqual([]);
  });

  it('is there by light too, down to her last bell', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 3 });
    const page = await context.newPage();
    await page.goto(`${server.url}?chapter=7&seed=3&speed=4`);
    await page.click('#begin-light');
    // Twice the CSS pixels on a sharper screen, and no more.
    await expect.poll(() => page.locator('canvas.light').evaluate((c) => (c as HTMLCanvasElement).width)).toBe(780);
    await goHome(page);
    /** At a moment of the ending, how many pixels are lit at all, and how many are brass. */
    const at_ = (from: number) => page.waitForFunction((t_) => {
      const c = document.querySelector<HTMLCanvasElement>('#ending canvas');
      if (!c || !(Number(c.dataset.t) >= t_)) return false;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let lit = 0, brass = 0;
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!];
        if (r + g + b > 60) lit++;
        if (r > 190 && Math.abs(g / r - 154 / 217) < 0.06 && Math.abs(b / r - 60 / 217) < 0.06) brass++;
      }
      return { lit, brass, t: Number(c.dataset.t) };
    }, from, { timeout: 60000 }).then((h) => h.jsonValue() as Promise<{ lit: number; brass: number; t: number }>);
    const early = await at_(5);
    expect(early.lit).toBeGreaterThan(20000);
    const bell = await at_(24.2);
    expect(bell.t).toBeLessThan(28);
    expect(bell.brass).toBeGreaterThan(200);
  });
});

describe('the check by ear', () => {
  it('asks three times, on both sides, and says whether the press was taken', async () => {
    const { page, errors } = await open('side=left');
    await page.click('#begin');
    await page.click('#left');
    expect(await page.locator('#reply').innerText()).toMatch(/Once more|एक बार और/);
    expect(await page.locator('#walk').count()).toBe(0);
    // The second bell is on the other side: the same answer again is wrong, and starts the three over.
    await page.click('#left');
    expect(await page.locator('#reply').innerText()).toMatch(/other side|दूसरी ओर/);
    await expect.poll(() => page.locator('.sr[aria-live]').innerText()).toMatch(/other side|दूसरी ओर/);
    await byEar(page);
    await page.locator('#walk').waitFor();
    expect(errors).toEqual([]);
  });

  it('offers one ear after two wrong answers, keeps the deeper bell, and drops one ear when two hear', async () => {
    const { page } = await open('side=left');
    await page.click('#begin');
    await page.click('#right');
    expect(await page.locator('#one-ear').count()).toBe(0);
    await page.click('#right');
    await page.click('#deeper');
    await page.click('#one-ear');
    const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('follow-the-bell')!) as { oneEar: boolean });
    expect((await kept()).oneEar).toBe(true);
    await page.click('#pause');
    await page.click('#to-first');
    await page.click('#begin');
    expect(await page.locator('#deeper').getAttribute('aria-pressed')).toBe('true');
    // Offered at once to someone who chose it before, and forgotten when three bells are placed rightly.
    expect(await page.locator('#one-ear').count()).toBe(1);
    await byEar(page);
    expect((await kept()).oneEar).toBe(false);
  });
});

describe('the check by ear, out of sight', () => {
  it('rings no bell while the phone is locked, and rings on return', async () => {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      const Real = AudioContext, all: AudioContext[] = [];
      Object.assign(window, { all, AudioContext: class extends Real { constructor() { super(); all.push(this); } } });
    });
    await page.goto(`${server.url}?side=left&speed=2`);
    const running = () => page.evaluate(() => (window as unknown as { all: AudioContext[] }).all.filter((c) => c.state === 'running').length);
    await page.click('#begin');
    await page.click('#left');
    await hide(page, true);
    await page.waitForTimeout(3000);
    expect(await running()).toBe(0);
    await hide(page, false);
    await expect.poll(running).toBe(1);
  });
});

describe('a line cut off by the next', () => {
  it('does not end the next one early when its own end comes late', async () => {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      let current: { onend?: () => void } | undefined;
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => ['hi-IN', 'en-IN'].map((lang) => ({ lang, localService: true })),
          speak: (u: { onend?: () => void }) => { current = u; },
          // As some browsers do: the cut line reports its end a moment later.
          cancel: () => { const cut = current; current = undefined; setTimeout(() => cut?.onend?.(), 100); },
        },
      });
      Object.assign(window, { SpeechSynthesisUtterance: class { constructor(public text: string) {} } });
    });
    await page.goto(`${server.url}?side=left&seed=2&chapter=5`);
    await page.click('#begin');
    await byEar(page);
    await page.locator('#say').click();
    await page.waitForTimeout(1200);
    expect(await loud(page)).toBeLessThan(0.5);
  });
});

describe('once home', () => {
  it('lets any part be opened', async () => {
    const page = await browser.newPage();
    await page.goto(server.url);
    expect(await page.locator('#parts').count()).toBe(0);
    await page.evaluate(() => localStorage.setItem('follow-the-bell', JSON.stringify({ through: true, lang: 'en' })));
    await page.reload();
    await page.click('#parts');
    await page.click('#part-5');
    expect(await page.locator('#begin').innerText()).toMatch(/The river/);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('begin');
  });
});

describe('the voice', () => {
  /** A voice list that arrives a little after it is first asked for, as Chrome's does. */
  const slowVoices = () => {
    const spoken: string[] = [];
    let list: unknown[] = [];
    let asked = false;
    const synth = Object.assign(new EventTarget(), {
      getVoices() {
        if (!asked) {
          asked = true;
          setTimeout(() => {
            list = ['hi-IN', 'en-IN'].map((lang) => ({ lang, localService: true }));
            synth.dispatchEvent(new Event('voiceschanged'));
          }, 600);
        }
        return list;
      },
      speak: (u: { text: string }) => { spoken.push(u.text); },
      cancel: () => {},
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    Object.assign(window, { spoken, SpeechSynthesisUtterance: class { constructor(public text: string) {} } });
  };
  const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);

  it('speaks the very first line, even when the voices are slow to come', async () => {
    const page = await browser.newPage();
    await page.addInitScript(slowVoices);
    // Straight to the night by light, before the list has arrived.
    await page.goto(`${server.url}?chapter=1&seed=2`);
    await page.click('#begin-light');
    await expect.poll(() => spoken(page)).toHaveLength(1);
    expect((await spoken(page))[0]).toMatch(/nal|नल|tap/i);
  });

  it('says on the first screen when there is no voice', async () => {
    const { page } = await open('speed=4');
    await expect.poll(() => page.locator('.note').innerText()).toMatch(/voice|आवाज़/);
  });
});

describe('for everyone', () => {
  it('pauses when out of sight and can be taken up again', async () => {
    const { page } = await open('side=left&seed=2');
    await page.click('#begin');
    await byEar(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#go-on').waitFor();
    const where = await page.evaluate(() => document.body.dataset.at);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.body.dataset.at)).toBe(where);
    await page.click('#go-on');
    await page.locator('#walk').waitFor();
  });

  it('says a cut line again after a pause, and the world comes back to full', async () => {
    const { page } = await open('side=left&seed=2&chapter=5');
    await page.click('#begin');
    await byEar(page);
    await expect.poll(() => loud(page)).toBeLessThan(0.5);
    await page.click('#pause');
    await page.click('#go-on');
    expect(await page.locator('.sr[aria-live]').count()).toBe(1);
    // The first line is said over (about four seconds), and then nothing holds the world down.
    await expect.poll(() => loud(page), { timeout: 15000 }).toBeGreaterThan(0.95);
  });

  it('keeps the phone awake during a night, and lets it sleep when paused', async () => {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      const log: string[] = [];
      Object.assign(window, { wakes: log });
      Object.defineProperty(navigator, 'wakeLock', { value: { request: () => { log.push('awake'); return Promise.resolve({ release: () => { log.push('asleep'); return Promise.resolve(); } }); } } });
    });
    await page.goto(`${server.url}?side=left&seed=2`);
    const wakes = () => page.evaluate(() => (window as unknown as { wakes: string[] }).wakes.at(-1));
    await page.click('#begin');
    await byEar(page);
    await expect.poll(wakes).toBe('awake');
    await hide(page, true);
    await expect.poll(wakes).toBe('asleep');
    await hide(page, false);
    await page.click('#go-on');
    await expect.poll(wakes).toBe('awake');
  });

  it('is silent when out of sight on any screen', async () => {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      const Real = AudioContext, all: AudioContext[] = [];
      Object.assign(window, { all, AudioContext: class extends Real { constructor() { super(); all.push(this); } } });
    });
    await page.goto(`${server.url}?side=left&seed=2`);
    const state = () => page.evaluate(() => (window as unknown as { all: AudioContext[] }).all.at(-1)!.state);
    await page.click('#begin');
    await expect.poll(state).toBe('running');
    await hide(page, true);
    await expect.poll(state).toBe('suspended');
    await hide(page, false);
    await expect.poll(state).toBe('running');
  });

  it.each([[390, 780], [820, 1180], [1440, 900]])('has nothing for axe to say at %sx%s, and large targets', async (width, height) => {
    mkdirSync('results/pictures', { recursive: true });
    const { page } = await open('side=left&seed=2', { width, height });
    const check = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({ content: axe });
      const found = await page.evaluate(`axe.run(document).then((r) => r.violations.map((v) => v.id + ' ' + v.nodes[0].target))`);
      expect(found, name).toEqual([]);
      const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 48).map((b) => b.textContent));
      expect(small, name).toEqual([]);
      await page.screenshot({ path: `results/pictures/${name}-${width}.png` });
    };
    await check('first');
    await page.click('#begin');
    await check('by-ear');
    await page.click('#left');
    await check('night');
  });

  it('works with no network after one visit', async () => {
    const { page } = await open();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.context().setOffline(true);
    await page.reload();
    await page.locator('#begin').waitFor();
  });
});

describe('sound as light', () => {
  it('draws the night from the start, with the words shown, and can be walked by clicks', async () => {
    mkdirSync('results/pictures', { recursive: true });
    const { page, errors } = await open('chapter=5&seed=4&speed=2');
    await page.click('#begin-light');
    await page.locator('canvas.light').waitFor();
    expect(await page.locator('.line').innerText()).toMatch(/Kaanu|कानू/);
    await page.click('#walk');
    await expect.poll(() => stage(page), { timeout: 60000 }).toBe('lost');
    await page.waitForTimeout(2500);
    const lit = await page.locator('canvas.light').evaluate((el) => {
      const c = el as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! > 60) n++;
      return n;
    });
    expect(lit).toBeGreaterThan(200);
    await page.screenshot({ path: 'results/pictures/light-390.png' });
    await page.addScriptTag({ content: axe });
    expect(await page.evaluate(`axe.run(document).then((r) => r.violations.map((v) => v.id))`)).toEqual([]);
    expect(errors).toEqual([]);
  });
});

describe('large text', () => {
  it.each(['hi', 'en'])('keeps every place to press on the screen at 200%% on a small phone, %s', async (lang) => {
    const { page } = await open('side=left&seed=2&chapter=5&speed=2', { width: 360, height: 640 });
    if ((await page.locator('html').getAttribute('lang')) !== lang) await page.click('#lang');
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await wide()).toBeLessThanOrEqual(0);
    await page.click('#begin');
    await byEar(page);
    for (const id of ['say', 'pause', 'turn-left', 'turn-right', 'walk', 'clap']) {
      const box = (await page.locator(`#${id}`).boundingBox())!;
      expect(box.y + box.height, id).toBeLessThanOrEqual(641);
      expect(box.height, id).toBeGreaterThanOrEqual(48);
    }
    expect(await wide()).toBeLessThanOrEqual(0);
  });
});
