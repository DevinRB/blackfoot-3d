// npm run budgets: file sizes, first download, and draw calls / triangles / memory in the heaviest views.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { CHROME, serve } from './serve.mjs';

const LIMIT = { calls: 150, tris: 500_000, gpuMB: 250, initialMB: 8, fileMB: 20 };
const bad = [], ok = (name, v, max, unit = '') => { console.log(`${v <= max ? 'ok  ' : 'FAIL'} ${name}: ${v}${unit} (max ${max}${unit})`); if (v > max) bad.push(name); };
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk('dist');
ok('largest file', +(Math.max(...files.map((f) => statSync(f).size)) / 1e6).toFixed(2), LIMIT.fileMB, ' MB');
ok('reference photos in dist', files.filter((f) => /reference/i.test(f)).length, 0);
console.log(`     dist total ${(files.reduce((a, f) => a + statSync(f).size, 0) / 1e6).toFixed(1)} MB in ${files.length} files`);

const srv = await serve('dist'), VIEWS = [['b-over', 14], ['potato', 16], ['historic', 16], ['main', 11], ['museum', 15], ['b-street', 15]];
// The museum comes before downtown on purpose: its tiles stay loaded and make downtown the heaviest view.
const problems = [];
// Landscape phone is the worst case for triangles: widest field of view on a small screen.
const run = async (tier, first) => {
  const browser = await chromium.launch(CHROME), page = await browser.newPage({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  let bytes = 0;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`${srv.url}?tier=${tier}`);
  await page.waitForFunction(() => window.__app?.settled, null, { timeout: 60000 });
  if (first) ok('first download', +(bytes / 1e6).toFixed(2), LIMIT.initialMB, ' MB');
  await page.evaluate(() => window.__app.fast());
  let m = { calls: 0, tris: 0, gpu: 0 };
  for (const [id, h] of VIEWS) {
    await page.evaluate(([i, t]) => { window.__app.setTime(t, 'summer'); window.__app.go(i); window.__app.resetPeak(); }, [id, h]);
    await page.waitForFunction(() => window.__app.settled, null, { timeout: 60000 });
    await page.waitForTimeout(800); // memory is sampled every 700 ms
    const s = await page.evaluate(() => window.__app.stats);
    m = { calls: Math.max(m.calls, s.peakCalls), tris: Math.max(m.tris, s.peakTris), gpu: Math.max(m.gpu, s.mem.total / 1e6) };
  }
  ok(`${tier} draw calls`, m.calls, LIMIT.calls);
  ok(`${tier} triangles`, m.tris, LIMIT.tris);
  ok(`${tier} estimated GPU memory`, Math.round(m.gpu), LIMIT.gpuMB, ' MB');
  problems.push(...(await page.evaluate(() => window.__app.errors())));
  await browser.close();
};
await Promise.all([run('low', true), run('medium'), run('high')]);
srv.close();
ok('console errors', problems.length, 0);
if (problems.length) console.log([...new Set(problems)].slice(0, 5).join('\n'));
if (bad.length) { console.error('Over budget: ' + bad.join(', ')); process.exit(1); }
