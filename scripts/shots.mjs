// npm run shots -- [--only id,id] [--size phone,land,desk] [--baseline] [--tier medium] [--scale 1]
// Captures the 16 fixed views and prints draw calls, triangles and memory for each. Cloud rendering is
// software-only, so frame rates seen here say nothing about a phone.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { CHROME, serve } from './serve.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]?.startsWith('--') ? true : process.argv[i + 1] ?? true; };
export const VIEWS = [
  ['01-zoneA-overhead', 'a-over', 14], ['02-zoneA-street', 'a-street', 15], ['03-zoneB-overhead', 'b-over', 14], ['04-zoneB-street', 'b-street', 15],
  ['05-city-overhead', 'city', 14], ['06-downtown-overhead', 'downtown', 15], ['07-potato-museum', 'potato', 16], ['08-historic-downtown', 'historic', 16],
  ['09-jensen-grove', 'jensen', 15], ['10-fairgrounds', 'fair', 15], ['11-historical-museum', 'museum', 15], ['12-courthouse', 'court', 11],
  ['13-snake-river', 'river', 17], ['14-dusk-zoneB', 'b-street', 21.25], ['15-pavilion', 'pavilion', 14], ['16-main-street', 'main', 11],
];
const SIZES = { phone: [412, 915], land: [915, 412], desk: [1440, 900] };
const only = arg('only', '').toString().split(',').filter(Boolean), sizes = arg('size', 'phone,land,desk').split(','), tier = arg('tier', 'medium');
const out = arg('baseline', false) ? 'shots/baseline' : 'shots/latest', season = arg('season', 'summer');
mkdirSync(out, { recursive: true });

const srv = await serve('dist'), rows = [], problems = [];
const views = VIEWS.filter(([n, id]) => !only.length || only.some((o) => n.includes(o) || id === o));
// One browser per size in parallel; each walks through the views so tile streaming and disposal are exercised too.
await Promise.all(sizes.map(async (sz) => {
  const browser = await chromium.launch(CHROME), [width, height] = SIZES[sz], page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: +arg('scale', 1), hasTouch: sz !== 'desk', isMobile: sz !== 'desk' });
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader|GroupMarker/i.test(m.text()))) problems.push(`${sz}: ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => problems.push(`${sz}: ${e.message}`));
  await page.goto(`${srv.url}?tier=${tier}&debug=${arg('debug', 0)}`);
  await page.waitForFunction(() => window.__app, null, { timeout: 120000 });
  await page.evaluate(() => window.__app.fast());
  for (const [name, id, hour] of views) {
    await page.evaluate(([i, h, s]) => { window.__app.setTime(h, s); window.__app.go(i); }, [id, hour, season]);
    await page.waitForFunction(() => window.__app.settled, null, { timeout: 120000, polling: 100 });
    await page.screenshot({ path: `${out}/${name}-${sz}.jpg`, type: 'jpeg', quality: 72 });
    const s = await page.evaluate(() => window.__app.stats);
    rows.push({ view: name, size: sz, calls: s.calls, tris: s.tris, gpuMB: Math.round(s.mem.total / 1e6), tiles: s.tiles });
  }
  problems.push(...(await page.evaluate(() => window.__app.errors())).map((e) => `${sz}: app ${e}`));
  await browser.close();
}));
srv.close();
console.table(rows);
// A narrowed run replaces only its own rows
const made = new Set(rows.map((r) => r.view + r.size));
try { rows.push(...JSON.parse(readFileSync(`${out}/stats.json`, 'utf8')).rows.filter((r) => !made.has(r.view + r.size))); } catch { /* first run */ }
rows.sort((a, b) => (a.view + a.size < b.view + b.size ? -1 : 1));
writeFileSync(`${out}/stats.json`, JSON.stringify({ tier, rows, problems }, null, 1));
if (problems.length) { console.error('Problems:\n' + [...new Set(problems)].slice(0, 20).join('\n')); process.exitCode = 1; }
