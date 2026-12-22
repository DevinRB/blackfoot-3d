// npm run look -- <building ID> [--facing 270] [--photo reference/x.jpg] [--dist 16] [--hour 9] [--trees]
// Builds the app, stands in front of one side of a building and writes shots/latest/look-<ID>.jpg, with the photo
// above the model if one is given. The ruler counts metres from the left end of that side, at the foot of each wall.
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { load } from './data.mjs';
import { CHROME, serve } from './serve.mjs';

const id = process.argv[2], arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] ?? true; };
const D = await load(), b = D.byId.get(id);
if (!b) { console.error('Give a building ID. Find one with: npm run house -- find "501 N Maple St"'); process.exit(1); }
const S = D.sides(b), turn = (p, q) => Math.abs(((p - q + 540) % 360) - 180);
const street = b.front ? (Math.atan2(b.front[0], -b.front[1]) * 180) / Math.PI : S[0]?.facing ?? 0, want = +arg('facing', street);
const s = S.length ? [...S].sort((p, q) => turn(p.facing, want) - turn(q.facing, want))[0] : { facing: want, width: Math.sqrt(b.area), eave: b.h, mid: [b.x, b.z] };
const r = (s.facing * Math.PI) / 180, n = [Math.sin(r), -Math.cos(r)], dist = +arg('dist', Math.max(9, s.width * 0.8 + 3));
execSync('npx vite build --logLevel error', { stdio: 'inherit' });
const srv = await serve('dist'), br = await chromium.launch(CHROME), W = 1100, H = 620, page = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${srv.url}?tier=high#m=walk&x=${(s.mid[0] + n[0] * dist).toFixed(2)}&z=${(s.mid[1] + n[1] * dist).toFixed(2)}&a=${(s.facing + 180) % 360}&t=3&h=${arg('hour', s.facing > 45 && s.facing < 135 ? 9 : s.facing > 225 && s.facing < 315 ? 17.5 : 13)}`);
await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
await page.evaluate(() => window.__app.fast());
await page.waitForFunction(() => window.__app.settled, null, { timeout: 90000 });
if (!process.argv.includes('--trees')) await page.evaluate(() => { const t = window.__app.layers.find((l) => l.name === 'trees'); for (const m of [...t.full, ...t.mid]) m.visible = false; t.update = () => {}; });
await page.addStyleTag({ content: '#ui, .bar, .card, .stick, .attr { visibility: hidden !important }' });
await page.waitForTimeout(700);
// Metre marks along the foot of the side
const feet = s.foot ? Array.from({ length: Math.floor(s.width) + 1 }, (_, i) => s.foot(i)) : [];
const marks = await page.evaluate(([feet, y]) => { const { camera, THREE } = window.__app; return feet.map(([x, z], i) => { const v = new THREE.Vector3(x, y, z).project(camera); return [i, (v.x + 1) / 2, (1 - v.y) / 2, v.z < 1]; }); }, [feet, b.y]);
const shot = await page.screenshot({ type: 'png' });
await br.close(); srv.close();
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="monospace" font-size="13" font-weight="700" paint-order="stroke" stroke-linejoin="round">${marks.filter((q) => q[3]).map(([i, x, y]) => `<line x1="${x * W}" x2="${x * W}" y1="${y * H}" y2="${y * H + (i % 5 ? 6 : 14)}" stroke="#7a424a"/>${i % 5 && s.width > 12 ? '' : `<text x="${x * W}" y="${y * H + 26}" text-anchor="middle" fill="#7a424a" stroke="#f1f2f2" stroke-width="4">${i}</text>`}`).join('')}</svg>`;
const model = await sharp(shot).composite([{ input: Buffer.from(svg) }]).toBuffer(), parts = [model];
if (arg('photo')) parts.unshift(await sharp(arg('photo')).rotate().resize({ width: W, height: 820, fit: 'inside' }).toBuffer()); // .rotate() applies the phone's orientation
const hs = await Promise.all(parts.map(async (p) => (await sharp(p).metadata()).height)), out = `shots/latest/look-${id}.jpg`;
mkdirSync('shots/latest', { recursive: true });
await sharp({ create: { width: W, height: hs.reduce((a, c) => a + c, 0), channels: 3, background: '#f1f2f2' } }).composite(parts.map((input, i) => ({ input, left: 0, top: i ? hs[0] : 0 }))).jpeg({ quality: 82 }).toFile(out);
console.log(`${out}\nside facing ${s.facing} degrees, ${s.width.toFixed(1)} m wide, wall ${s.eave.toFixed(1)} m high${errors.length ? '\nerrors: ' + errors.join('; ') : ''}`);
process.exit(errors.length ? 1 : 0);
