// npm run house -- find "501 N Maple St" | find 43.19444,-112.34444 | find <building ID>
// npm run house -- todo            what photos are still needed: both zones, then PHOTO: marks in the code
// npm run house -- import FILE     takes "wall colours" out of a Report the owner pasted into FILE
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { along, load } from './data.mjs';

const [cmd, ...rest] = process.argv.slice(2), arg = rest.join(' ');
const D = await load(), DIR = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], SITE = 'https://devinrb.github.io/blackfoot-3d/';
const compass = (a) => `${a} (${DIR[Math.round(a / 45) % 8]})`;
const state = (b) => (D.HANDMADE[b.id] ? 'handmade model in src/landmarks' : b.detail ? `${b.detail.source}${b.detail.fronts ? ', openings placed' : ''}` : b.ws ?? (b.wall ? 'confirmed' : 'guess'));

function describe(b, away) {
  const ll = D.toLonLat(b.x, b.z), n = D.near(b.x, b.z), s = D.HANDMADE[b.id] ? [] : D.sides(b);
  console.log(`${b.id}  ${b.name ?? b.use}${away === undefined ? '' : `, ${away.toFixed(0)} m from the point`}`);
  console.log(`  about ${n ? `${n.num} ${n.street} (estimate)` : 'no street near'} | ${ll.lat.toFixed(5)},${ll.lon.toFixed(5)} | ${b.area.toFixed(0)} m2, ${b.h.toFixed(1)} m high`);
  console.log(`  walls: ${state(b)}`);
  for (const q of s) console.log(`  side facing ${compass(q.facing)}: ${q.width.toFixed(1)} m wide, wall ${q.eave.toFixed(1)} m high${b.front && Math.sin((q.facing * Math.PI) / 180) * b.front[0] - Math.cos((q.facing * Math.PI) / 180) * b.front[1] > 0.7 ? '  <- street side' : ''}`);
  if (!s.length && !D.HANDMADE[b.id]) console.log('  irregular outline: openings need a model in src/landmarks');
  console.log(`  ${SITE}#m=orbit&x=${b.x.toFixed(0)}&z=${b.z.toFixed(0)}&a=${s[0] ? Math.round((s.find((q) => b.front && Math.sin((q.facing * Math.PI) / 180) * b.front[0] - Math.cos((q.facing * Math.PI) / 180) * b.front[1] > 0.7) ?? s[0]).facing + 180) % 360 : 0}&d=45&p=65&b=${b.id}\n`);
}

if (cmd === 'find' && arg) {
  if (D.byId.has(arg)) describe(D.byId.get(arg));
  else {
    const m = arg.match(/^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/);
    let p = null;
    if (m) { const [x, z] = Object.values(D.toLocal(+m[2], +m[1])); p = { x, z }; } else p = D.locate(arg);
    if (!p) { console.error(`Nothing found for "${arg}". Use a building ID, "lat,lon" or "number street".`); process.exit(1); }
    if (!m) console.log(`"${arg}" is an estimate from Census ranges. Check the candidates against the photo.\n`);
    D.all.filter((b) => b.use === 'house' || b.use === 'large').map((b) => [Math.hypot(b.x - p.x, b.z - p.z), b]).sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([d, b]) => describe(b, d));
  }
} else if (cmd === 'todo') {
  for (const [k, z] of Object.entries(D.index.zones)) {
    const lines = z.streets.map((s) => s.flat());
    const L = D.all.filter((b) => b.use === 'house').map((b) => ({ b, d: Math.min(...lines.map((l) => Math.min(...b.ring.map((p) => along(l, p[0], p[1]).d)))), n: D.near(b.x, b.z) })).filter((q) => q.d < 45)
      .sort((p, q) => (p.n?.street ?? '').localeCompare(q.n?.street ?? '') || (p.n?.num ?? 0) - (q.n?.num ?? 0));
    console.log(`Zone ${k}, ${z.name}: ${L.filter((q) => state(q.b) !== 'guess').length} of ${L.length} houses have a sourced wall colour, ${L.filter((q) => q.b.detail?.fronts).length} have openings from photos`);
    for (const { b, n } of L) console.log(`  ${b.id.padEnd(22)} ${(n ? `~${n.num} ${n.street}` : '').padEnd(22)} ${state(b)}`);
  }
  console.log('\nPlaces in the code that wait for a photo:');
  for (const f of readdirSync('src/landmarks')) readFileSync(`src/landmarks/${f}`, 'utf8').split('\n').forEach((l, i) => { const m = l.match(/PHOTO: (.*?)(\*\/)?$/); if (m) console.log(`  src/landmarks/${f}:${i + 1}  ${m[1]}`); });
} else if (cmd === 'import' && arg) {
  const file = 'data/photo-details.json', J = JSON.parse(readFileSync(file, 'utf8'));
  let n = 0, skip = [];
  for (const [, id, c] of readFileSync(arg, 'utf8').matchAll(/^\s*((?:osm|ms|lidar)-\S+)\s+(#[0-9a-fA-F]{6})\s*$/gm)) {
    if (!D.byId.has(id) || D.HANDMADE[id]) { skip.push(id); continue; }
    J.buildings[id] = { source: 'owner', ...J.buildings[id], wall: c.toLowerCase() }; n++;
  }
  writeFileSync(file, JSON.stringify(J, null, 2) + '\n');
  console.log(`${n} wall colours written to ${file}${skip.length ? `; skipped ${skip.join(', ')}` : ''}`);
} else { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 3).join('\n').replace(/^\/\/ /gm, '')); process.exit(cmd ? 1 : 0); }
