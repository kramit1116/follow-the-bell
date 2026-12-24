// What it weighs to arrive, and what the sound costs a slow processor. `npm run build && node tools/measure.mjs`.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const files = [];
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const path = `${dir}/${f}`;
    if (statSync(path).isDirectory()) walk(path);
    else files.push({ file: path.slice(5).replace(/-[\w-]{8}(?=\.\w+$)/, ''), bytes: statSync(path).size, gzip: gzipSync(readFileSync(path)).length });
  }
};
walk('dist');
const sum = (k) => files.reduce((n, f) => n + f[k], 0);

const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(server.resolvedUrls.local[0]);
/** Ten seconds of the river chapter, with everything sounding, rendered as fast as the processor can. */
const render = () => page.evaluate(async () => {
  const { start, reaches } = await import('/src/core/engine.ts');
  const { chapter } = await import('/src/core/story.ts');
  const { makeNight } = await import('/src/sound/night.ts');
  const c = chapter(5, 1), { state } = start(c, 1);
  const once = async () => {
    const ctx = new OfflineAudioContext(2, 441000, 44100);
    const night = makeNight(ctx);
    night.place(reaches(c, state), true);
    for (let t = 0.2; t < 9.5; t += 0.56) night.ring(t);
    for (let t = 1; t < 9.5; t += 3) night.bark(t);
    const t0 = performance.now();
    await ctx.startRendering();
    return (performance.now() - t0) / 1000;
  };
  await once(); // the noise is made once and kept: the first run pays for it
  return [await once(), await once(), await once()].sort((a, b) => a - b)[1];
});
const cdp = await page.context().newCDPSession(page);
const cost = {};
for (const rate of [1, 4]) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  cost[`cpuSlowed${rate}x`] = { secondsToRender10: +(await render()).toFixed(2) };
}
await browser.close();
await server.close();
mkdirSync('results', { recursive: true });
writeFileSync('results/weight.json', `${JSON.stringify({ budgetBytes: 400_000, bytes: sum('bytes'), gzipBytes: sum('gzip'), files }, null, 2)}\n`);
writeFileSync('results/cost.json', `${JSON.stringify({ note: 'offline rendering on the build machine; the browser may not slow its audio thread with the page, and no phone was measured', ...cost }, null, 2)}\n`);
console.log({ bytes: sum('bytes'), cost });
