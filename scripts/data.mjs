// Shared by house.mjs and look.mjs: loads the app's own modules, the committed tiles and the street ranges. Needs no raw data.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createServer } from 'vite';

export async function load() {
  const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const [{ unpack }, { buildHouse }, { Mesher }, { HANDMADE }, { PHOTOS, applyDetail }, { toLonLat, toLocal }] = await Promise.all(
    ['/src/engine/pack.ts', '/src/engine/house.ts', '/src/engine/mesher.ts', '/src/landmarks/index.ts', '/src/photos.ts', '/src/geo.ts'].map((p) => v.ssrLoadModule(p)));
  await v.close();
  const index = JSON.parse(readFileSync('public/tiles/index.json', 'utf8')), all = [];
  for (const k of Object.keys(index.tiles)) {
    const g = gunzipSync(readFileSync(`public/tiles/t/${k}.bin`)), { js } = unpack(g.buffer.slice(g.byteOffset, g.byteOffset + g.length));
    for (const b of js.b) { applyDetail(b); const n = b.ring.length; b.x = b.ring.reduce((a, p) => a + p[0], 0) / n; b.z = b.ring.reduce((a, p) => a + p[1], 0) / n; all.push(b); }
  }
  const sides = (b) => buildHouse(new Mesher(), b, b.x, b.z, b.y);
  const ranges = JSON.parse(readFileSync('data/address-ranges.json', 'utf8'));
  return { all, byId: new Map(all.map((b) => [b.id, b])), sides, HANDMADE, PHOTOS, toLonLat, toLocal, index, ...addresses(ranges) };
}

/** Closest point of a polyline [x, z, x, z ...]: distance, share of its length, and whether p lies to the right of travel. */
export function along(l, x, z) {
  let best = { d: Infinity }, run = 0;
  for (let i = 0; i + 3 < l.length; i += 2) {
    const ax = l[i], az = l[i + 1], dx = l[i + 2] - ax, dz = l[i + 3] - az, L = Math.hypot(dx, dz) || 1e-6;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (L * L))), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best.d) best = { d, at: run + t * L, right: dx * (z - az) - dz * (x - ax) > 0 };
    run += L;
  }
  return { ...best, share: best.at / run };
}
const TYPE = { street: 'st', drive: 'dr', road: 'rd', avenue: 'ave', lane: 'ln', circle: 'cir', court: 'ct', place: 'pl', boulevard: 'blvd', trail: 'trl', highway: 'hwy', north: 'n', south: 's', east: 'e', west: 'w', northwest: 'nw', northeast: 'ne', southwest: 'sw', southeast: 'se' };
const words = (s) => s.toLowerCase().replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean).map((w) => TYPE[w] ?? w);

function addresses(ranges) {
  const segs = Object.entries(ranges).flatMap(([name, l]) => l.map((s) => ({ name, L: [s[0], s[1]], R: [s[2], s[3]], line: s[4] })));
  return {
    /** Rough number and street of a point. */
    near(x, z) {
      let best = null;
      for (const s of segs) {
        const q = along(s.line, x, z), r = q.right ? s.R : s.L;
        if (q.d > 80 || r[0] === null || r[1] === null || (best && q.d >= best.d)) continue;
        best = { d: q.d, street: s.name, num: 2 * Math.round((r[0] + (r[1] - r[0]) * q.share - (r[0] % 2)) / 2) + (r[0] % 2) };
      }
      return best;
    },
    /** Point on the right side of the street for "501 N Maple St". */
    locate(text) {
      const m = text.trim().match(/^(\d+)\s+(.+)$/);
      if (!m) return null;
      const num = +m[1], want = words(m[2].replace(/,?\s*blackfoot.*$/i, ''));
      const name = Object.keys(ranges).map((n) => ({ n, w: words(n) })).filter(({ w }) => want.every((q) => w.includes(q))).sort((p, q) => p.w.length - q.w.length).map((q) => q.n);
      for (const s of segs.filter((q) => name.includes(q.name)).sort((p, q) => name.indexOf(p.name) - name.indexOf(q.name))) for (const [r, sg] of [[s.L, -1], [s.R, 1]]) {
        if (r[0] === null || r[1] === null || r[0] % 2 !== num % 2 || num < Math.min(...r) || num > Math.max(...r)) continue;
        const l = s.line; let left = (r[0] === r[1] ? 0.5 : (num - r[0]) / (r[1] - r[0])) * along(l, l.at(-2), l.at(-1)).at;
        for (let i = 0; i + 3 < l.length; i += 2) {
          const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], L = Math.hypot(dx, dz) || 1e-6;
          if (left <= L + 0.01) return { street: s.name, x: l[i] + (dx * left) / L - (sg * dz * 20) / L, z: l[i + 1] + (dz * left) / L + (sg * dx * 20) / L };
          left -= L;
        }
      }
      return null;
    },
  };
}
