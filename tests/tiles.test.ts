import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STEP, TILE } from '../src/config';
import { buildHouse } from '../src/engine/house';
import { Mesher } from '../src/engine/mesher';
import { unpack } from '../src/engine/pack';
import { nearestEdge } from '../src/engine/world';
import type { Building, TileJson } from '../src/layers/types';

const read = (k: string) => { const b = gunzipSync(readFileSync(`public/tiles/t/${k}.bin`)); return unpack<TileJson>(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
const index = JSON.parse(readFileSync('public/tiles/index.json', 'utf8'));
const keys = Object.keys(index.tiles);
const all = keys.map((k) => ({ k, ...read(k) }));
const mat = new THREE.MeshBasicMaterial();

describe('tiles', () => {
  it('has one file per grid cell, each far below 20 MB', () => {
    expect(readdirSync('public/tiles/t').length).toBe(keys.length);
    for (const d of ['t', 'g', 'c']) for (const f of readdirSync(`public/tiles/${d}`)) expect(statSync(`public/tiles/${d}/${f}`).size).toBeLessThan(20e6);
  });
  it('gives every building a unique id, a tag, a source and a sane height', () => {
    const ids = new Set<string>();
    for (const t of all) for (const b of t.js.b) {
      expect(ids.has(b.id), b.id).toBe(false); ids.add(b.id);
      expect(['sourced', 'inferred', 'handmade']).toContain(b.tag);
      expect(b.src.length).toBeGreaterThan(0);
      expect(b.h).toBeGreaterThan(1); expect(b.h).toBeLessThan(60);
      expect(b.ring.length).toBeGreaterThan(2);
    }
    expect(ids.size).toBe(index.buildings);
  });
  it('stores no personal data', () => { for (const t of all) for (const b of t.js.b) for (const k of Object.keys(b)) expect(k).not.toMatch(/owner|resident|parcel|phone|email/i); });
  it('keeps ground decals on the terrain', () => {
    for (const t of all) {
      const p = t.buf.pos as Int16Array, h = t.buf.ter as Int16Array, n = TILE / STEP + 1;
      let bad = 0;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i] / 128, z = p[i + 2] / 128, c = Math.min(n - 2, Math.max(0, Math.floor(x / STEP))), r = Math.min(n - 2, Math.max(0, Math.floor(z / STEP)));
        const q = [h[r * n + c], h[r * n + c + 1], h[(r + 1) * n + c], h[(r + 1) * n + c + 1]].map((v) => v / 100), y = p[i + 1] / 200;
        if (y < Math.min(...q) - 0.1 || y > Math.max(...q) + 0.35) bad++;
      }
      expect(bad / Math.max(1, p.length / 3), t.k).toBeLessThan(0.002);
    }
  });
});

describe('buildings', () => {
  const sample = all.filter((_, i) => i % 9 === 0).flatMap((t) => t.js.b.map((b) => ({ b, t })));
  it('stand on the ground, never float', () => {
    const lift: number[] = [];
    for (const { b } of sample) { lift.push(b.y - b.ymin); expect(b.ymin, b.id).toBeLessThanOrEqual(b.y + 0.01); }
    expect(Math.max(...lift)).toBeLessThan(12);
  });
  it('have roofs facing up and geometry inside their outline', () => {
    let up = 0, n = 0;
    for (const { b, t } of sample) {
      const [ix, iz] = t.k.split('_').map(Number), m = new Mesher();
      buildHouse(m, b, ix * TILE, iz * TILE, t.js.base);
      expect(m.n, b.id).toBeGreaterThan(8);
      let hi = -Infinity;
      for (let i = 0; i < m.n; i++) {
        hi = Math.max(hi, m.pos[i * 3 + 1]);
        const e = nearestEdge(b.ring, m.pos[i * 3] + ix * TILE, m.pos[i * 3 + 2] + iz * TILE);
        n++; if (e.inside || e.d < 2.5) up++;
      }
      let top = 0;
      for (let k = 0; k < m.k; k += 3) if (m.nor[m.idx[k] * 4 + 1] > 40) top++;
      expect(top, b.id).toBeGreaterThan(0);
      expect(hi + t.js.base - b.y, b.id).toBeLessThan(b.h + 4);
    }
    expect(up / n).toBeGreaterThan(0.97);
  });
  it('triangle winding agrees with stored normals', () => {
    const { b, t } = sample.find((s) => s.b.use === 'house' && s.b.parts!.length > 1)!, m = new Mesher(), [ix, iz] = t.k.split('_').map(Number);
    buildHouse(m, b as Building, ix * TILE, iz * TILE, t.js.base);
    const v = (i: number) => new THREE.Vector3(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]);
    for (let k = 0; k < m.k; k += 3) {
      const [a, c, d] = [v(m.idx[k]), v(m.idx[k + 1]), v(m.idx[k + 2])], g = c.sub(a).cross(d.sub(a));
      if (g.length() < 1e-4) continue;
      const i = m.idx[k] * 4;
      expect(g.normalize().dot(new THREE.Vector3(m.nor[i], m.nor[i + 1], m.nor[i + 2]).normalize())).toBeGreaterThan(0.9);
    }
  });
});

describe('mesher', () => {
  it('survives geometry far outside its tile (int16 must not wrap)', () => {
    const m = new Mesher();
    m.poly([[-90, 0, 0, 0, 0], [420, 0, 0, 500, 0], [420, 9, 0, 500, 9], [-90, 9, 0, 0, 9]], [1, 2, 3], 0);
    const o = m.mesh(mat, 1000, 5, 0);
    const p = new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position, 1).applyMatrix4(o.matrix);
    expect(p.x).toBeCloseTo(1420, 1); expect(p.y).toBeCloseTo(5, 1);
  });
});
