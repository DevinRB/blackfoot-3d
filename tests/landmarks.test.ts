import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/config';
import { Mesher } from '../src/engine/mesher';
import { unpack } from '../src/engine/pack';
import { HANDMADE } from '../src/landmarks';
import { DOWNTOWN } from '../src/landmarks/downtown';
import { edges, Facade, Frame } from '../src/landmarks/kit';
import type { Building, TileJson } from '../src/layers/types';

const index = JSON.parse(readFileSync('public/tiles/index.json', 'utf8'));
const found = new Map<string, { b: Building; k: string; base: number }>();
for (const k of Object.keys(index.tiles)) {
  const g = gunzipSync(readFileSync(`public/tiles/t/${k}.bin`)), { js } = unpack<TileJson>(g.buffer.slice(g.byteOffset, g.byteOffset + g.length) as ArrayBuffer);
  for (const b of js.b) if (HANDMADE[b.id]) found.set(b.id, { b, k, base: js.base });
}

describe('handmade landmarks', () => {
  it('replace buildings that exist in the data', () => { for (const id of Object.keys(HANDMADE)) expect(found.has(id), id).toBe(true); });
  it('build finite geometry near their outline, at a bounded cost', () => {
    let total = 0;
    for (const [id, { b, k, base }] of found) {
      const [ix, iz] = k.split('_').map(Number), m = new Mesher();
      HANDMADE[id].build(m, b, ix * TILE, iz * TILE, base);
      expect(m.k, id).toBeGreaterThan(60);
      expect(m.k / 3, `${id} triangles`).toBeLessThan(6000);
      total += m.k / 3;
      const reach = id === 'osm-w1487067903' || id === 'osm-w1532174168' ? 110 : 22;
      const xs = b.ring.map((p) => p[0] - ix * TILE), zs = b.ring.map((p) => p[1] - iz * TILE);
      for (let i = 0; i < m.n; i++) {
        const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
        expect(Number.isFinite(x + y + z), id).toBe(true);
        if (x < Math.min(...xs) - reach || x > Math.max(...xs) + reach || z < Math.min(...zs) - reach || z > Math.max(...zs) + reach || y + base < b.ymin - 4 || y + base > b.y + 16) throw new Error(`${id}: vertex ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)} is far from its building`);
      }
    }
    console.log(`handmade: ${found.size} buildings, ${total} triangles`);
  });
  it('fit every measured front onto a real wall', () => {
    for (const [id, d] of Object.entries(DOWNTOWN)) {
      const { b } = found.get(id)!;
      for (const [dir, draw] of d.fronts) {
        const L = Math.max(...edges(b).filter((q) => q.n[0] * dir[0] + q.n[1] * dir[1] > 0.93).map((q) => q.L));
        const m = new Mesher(), f = Frame.wall(m, b, dir, 0, 0, b.y);
        expect(f, `${id} has no wall facing ${dir}`).not.toBeNull();
        draw(new Facade(f!));
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < m.n; i++) { const x = (m.pos[i * 3] - f!.o[0]) * f!.e[0] + (m.pos[i * 3 + 2] - f!.o[2]) * f!.e[1]; lo = Math.min(lo, x); hi = Math.max(hi, x); }
        expect(lo, `${id} ${dir}`).toBeGreaterThan(-1.1); expect(hi, `${id} ${dir} wall ${L.toFixed(1)}`).toBeLessThan(L + 1.1);
      }
    }
  });
});
