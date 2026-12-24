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
    await page.click('#left');
    await playThrough(page, (what) => page.evaluate((id) => document.getElementById(id)?.click(), what === 'walk' ? 'walk' : `turn-${what}`));
    await page.locator('#done').waitFor({ timeout: 30000 });
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('done');
    expect(errors).toEqual([]);
  });

  it('can be reached and finished with the keyboard alone', async () => {
    const { page, errors } = await open('chapter=5&seed=7&speed=4&side=right');
    await page.locator('#begin').focus();
    await page.keyboard.press('Enter');
    await page.locator('#right').focus();
    await page.keyboard.press('Enter');
    await playThrough(page, (what) => page.keyboard.press({ walk: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight' }[what]));
    await page.locator('#done').waitFor({ timeout: 30000 });
    expect(errors).toEqual([]);
  });
});

describe('the night in order', () => {
  it('goes from the first chapter to the next, and remembers where they were', async () => {
    const { page, errors } = await open('seed=3&speed=4&side=left');
    await page.click('#begin');
    await page.click('#left');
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

describe('the end of the night', () => {
  it('brings the power back, turns the light off, and says good night', async () => {
    const { page, errors } = await open('chapter=7&seed=3&speed=6&side=left');
    await page.click('#begin');
    await page.click('#left');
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
    await page.locator('#again-all').waitFor({ timeout: 60000 });
    expect(await page.locator('h1').innerText()).toMatch(/Good night|शुभ रात्रि/);
    expect(errors).toEqual([]);
  });
});

describe('the check by ear', () => {
  it('offers one ear after two wrong answers, and keeps the deeper bell', async () => {
    const { page } = await open('side=left');
    await page.click('#begin');
    await page.click('#right');
    expect(await page.locator('#one-ear').count()).toBe(0);
    await page.click('#right');
    expect(await page.locator('#one-ear').count()).toBe(1);
    await page.click('#deeper');
    await page.reload();
    await page.click('#begin');
    expect(await page.locator('#deeper').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('for everyone', () => {
  it('pauses when out of sight and can be taken up again', async () => {
    const { page } = await open('side=left&seed=2');
    await page.click('#begin');
    await page.click('#left');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#go-on').waitFor();
    const where = await page.evaluate(() => document.body.dataset.at);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.body.dataset.at)).toBe(where);
    await page.click('#go-on');
    await page.locator('#walk').waitFor();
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
    await page.click('#left');
    for (const id of ['say', 'pause', 'turn-left', 'turn-right', 'walk', 'clap']) {
      const box = (await page.locator(`#${id}`).boundingBox())!;
      expect(box.y + box.height, id).toBeLessThanOrEqual(641);
      expect(box.height, id).toBeGreaterThanOrEqual(48);
    }
    expect(await wide()).toBeLessThanOrEqual(0);
  });
});
