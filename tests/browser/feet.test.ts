// The most heard sound of the night: no two footfalls in a row may be the same recording.
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let server: ViteDevServer;
let browser: Browser;
beforeAll(async () => {
  server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent' });
  await server.listen();
  browser = await chromium.launch();
});
afterAll(async () => { await browser.close(); await server.close(); });

describe('footsteps', () => {
  it.each(['brick', 'mud', 'grass', 'wood', 'gravel'])('never sound twice the same on %s', async (ground) => {
    const page = await browser.newPage();
    await page.goto(server.resolvedUrls!.local[0]!);
    // Written as text, so that the test runner leaves the import for the page's own server.
    const alike = await page.evaluate<number[]>(`(async () => {
      const { footfalls } = await import('/tools/night-page.ts');
      const steps = await footfalls('${ground}', 13);
      // How alike two steps are, whatever their loudness: 1 is the same signal.
      const same = (a, b) => {
        let ab = 0, aa = 0, bb = 0;
        for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; }
        return ab / Math.sqrt(aa * bb);
      };
      return steps.flatMap((a, i) => steps.slice(i + 1).map((b) => same(a, b)));
    })()`);
    expect(alike).toHaveLength(66);
    expect(Math.max(...alike)).toBeLessThan(0.9);
    await page.close();
  });
});
