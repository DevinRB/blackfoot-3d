// npm run smoke: drives the real page by touch: menus, walk, drive, tap, report, winter, context loss, tile freeing.
import { chromium } from 'playwright';
import { CHROME, serve } from './serve.mjs';

const srv = await serve('dist'), browser = await chromium.launch(CHROME);
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage(), problems = [];
page.on('console', (m) => m.type() === 'error' && problems.push('console: ' + m.text().slice(0, 300)));
page.on('pageerror', (e) => problems.push('page: ' + e.message));
const ok = (n, c, extra = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n} ${extra}`); if (!c) problems.push(n); };
const settle = () => page.waitForFunction(() => window.__app.settled, null, { timeout: 60000, polling: 100 });
const pos = () => page.evaluate(() => ({ x: __app.controls.target.x, z: __app.controls.target.z, az: __app.controls.az, cy: __app.world.ground(__app.controls.target.x, __app.controls.target.z) }));

await page.goto(`${srv.url}?tier=low`);
await page.waitForFunction(() => window.__app?.settled, null, { timeout: 60000 });
await page.evaluate(() => __app.fast());

await page.tap('text=Places');
await page.tap('.place:has-text("Lynn Dr, overhead")');
await settle();
const small = await page.evaluate(() => [...document.querySelectorAll('button,input,a')].filter((e) => {
  if (!e.offsetParent) return false;
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2; // count padding drawn by ::before as part of the target
  let h = 0; for (let y = Math.max(0, r.top - 30); y < Math.min(innerHeight, r.bottom + 30); y++) if (e.contains(document.elementFromPoint(x, y))) h++;
  return Math.max(h, r.height) < 44 || r.width < 44;
}).map((e) => `${e.textContent || e.type} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
ok('visible targets are at least 44 px', small.length === 0, small.join(', '));
ok('page does not scroll', await page.evaluate(() => { scrollTo(0, 200); return scrollY === 0 && document.documentElement.scrollHeight <= innerHeight; }));

// Tap the first building that projects inside the free part of the screen.
const tap = await page.evaluate(() => {
  const { camera, THREE, world } = { camera: __app.camera, ...__app };
  for (const l of world.buildings.values()) for (const b of l) {
    if (b.use !== 'house') continue;
    const c = b.ring.reduce((a, p) => [a[0] + p[0] / b.ring.length, a[1] + p[1] / b.ring.length], [0, 0]);
    const v = new THREE.Vector3(c[0], b.y + b.h * 0.5, c[1]).project(camera), x = (v.x + 1) * innerWidth / 2, y = (1 - v.y) * innerHeight / 2;
    if (v.z < 1 && x > 60 && x < innerWidth - 60 && y > 200 && y < innerHeight - 200) return { x, y, id: b.id };
  }
});
await page.touchscreen.tap(tap.x, tap.y);
await page.waitForTimeout(400);
const card = await page.locator('.card').innerText();
ok('tap shows building data', card.includes(tap.id) && /sourced|inferred/i.test(card), card.replace(/\s+/g, ' ').slice(0, 130));

const col = async () => page.evaluate((id) => { let n = 0; __app.scene.traverse((o) => { const g = o.geometry, a = g?.attributes?.aB, c = g?.attributes?.aCol; if (!a || !c) return; for (let i = 0; i < a.count; i += 3) n = (n * 31 + c.array[i * 4] + c.array[i * 4 + 1]) % 1e9; }); return n; });
const c0 = await col();
await page.locator('.walls input').evaluate((e) => { e.value = '#336699'; e.dispatchEvent(new Event('change')); });
ok('a wall colour can be set and shows', (await col()) !== c0 && (await page.locator('.card').innerText()).includes('your colour'));

await page.tap('text=Report');
await page.waitForTimeout(400);
const rep = await page.locator('.report textarea').inputValue();
ok('report has url, build, device, building', ['url: http', 'build:', 'device:', 'where: 43.', tap.id, 'tris:', `${tap.id} #336699`].every((k) => rep.includes(k)));
ok('report is on the clipboard', (await page.evaluate(() => navigator.clipboard.readText())) === rep);
await page.locator('.report button:has-text("Close")').tap();

const hold = async (dx, dy, ms) => {
  const b = await page.locator('.stick').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const ev = (type, x, y) => page.locator('.stick').dispatchEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true });
  await ev('pointerdown', cx, cy); await ev('pointermove', cx + dx, cy + dy); await page.waitForTimeout(ms); await ev('pointerup', cx + dx, cy + dy);
};
for (const mode of ['Walk', 'Drive']) {
  await page.evaluate(() => __app.go('b-street')); await page.tap(`text=${mode}`); await settle();
  const a = await pos(); await hold(0, -48, 2500); const b = await pos();
  ok(`${mode.toLowerCase()} moves forward along the street`, Math.hypot(b.x - a.x, b.z - a.z) > 1.5 && b.z > a.z, `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m`);
}
await page.evaluate(() => { __app.controls.setMode('walk'); __app.controls.set({ x: 640, z: 1735 }); });
const inside = await page.evaluate(() => { let n = 0; for (const l of __app.world.buildings.values()) for (const b of l) { const c = b.ring[0]; const m = __app.world.collide(c[0], c[1], 0.4); if (m.hit) n++; } return n; });
ok('buildings block walking', inside > 20, `${inside} outlines tested`);

await page.tap('text=View'); await page.tap('text=Winter'); await page.waitForTimeout(500);
ok('winter switches on', await page.evaluate(() => location.hash.includes('s=winter') || new Promise((r) => setTimeout(() => r(location.hash.includes('s=winter')), 1500))));
await page.tap('text=View');

const before = await page.evaluate(() => __app.renderer.info.memory.geometries);
await page.evaluate(() => __app.go('airport')); await settle();
await page.evaluate(() => __app.go('city')); await settle();
const after = await page.evaluate(() => ({ g: __app.renderer.info.memory.geometries, t: __app.stats.tiles }));
ok('leaving an area frees its tiles', after.t === 0 && after.g < before, `geometries ${before} -> ${after.g}`);

{
  await page.evaluate(() => __app.go('b-over')); await settle();
  await page.evaluate(() => __app.loseContext()); await page.waitForTimeout(500);
  await page.evaluate(() => __app.restoreContext()); await page.waitForTimeout(2500);
  const t = await page.evaluate(() => __app.stats);
  const px = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(document.getElementById('view'), 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; const s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); r(s.size); })));
  ok('recovers from context loss', t.tris > 50000 && px > 20, `${t.tris} triangles, ${px} colours`);
}
problems.push(...(await page.evaluate(() => __app.errors())).map((e) => 'app: ' + e));
await browser.close(); srv.close();
ok('no errors', problems.length === 0, problems.join('\n'));
process.exit(problems.length ? 1 : 0);
