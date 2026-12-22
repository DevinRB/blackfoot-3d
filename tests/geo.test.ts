import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NX, NZ, REGION, TILE, X0, X1, Z0, Z1 } from '../src/config';
import { tileIndex, tileOfChunk } from '../src/engine/materials';
import { toLocal, toLonLat } from '../src/geo';

const fx: { lat: number; lon: number; x: number; z: number }[] = JSON.parse(readFileSync('data/projection-fixture.json', 'utf8'));

describe('projection', () => {
  it('matches PROJ within 1 mm across the city', () => {
    for (const p of fx) { const q = toLocal(p.lon, p.lat); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.001); }
  });
  it('round-trips within 1 mm', () => {
    for (const p of fx) { const g = toLonLat(p.x, p.z), q = toLocal(g.lon, g.lat); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.001); }
  });
  it('is not mirrored: east is +X, north is -Z', () => {
    const { lat, lon } = REGION.origin;
    expect(toLocal(lon, lat)).toEqual({ x: 0, z: -0 });
    expect(toLocal(lon + 0.01, lat).x).toBeGreaterThan(800);
    expect(toLocal(lon, lat + 0.01).z).toBeLessThan(-1100);
  });
  it('keeps real relationships: river west of downtown, museum north-east of its street corner', () => {
    const river = toLocal(-112.364, 43.196), town = toLocal(-112.3449, 43.1887), fair = toLocal(-112.34167, 43.19717);
    expect(river.x).toBeLessThan(town.x);
    expect(fair.z).toBeLessThan(town.z);
  });
});

describe('tile grid', () => {
  it('covers the region with whole tiles', () => { expect(X1 - X0).toBe(NX * TILE); expect(Z1 - Z0).toBe(NZ * TILE); });
  it('maps chunk-local tiles to the same mask cell as the tile key', () => {
    const n = REGION.chunkTiles;
    for (const [ix, iz] of [[-12, -16], [0, 0], [14, 15], [2, 7]]) {
      const a = ix - REGION.tileMin[0], b = iz - REGION.tileMin[1];
      expect(tileOfChunk(Math.floor(a / n), Math.floor(b / n), (b % n) * n + (a % n))).toBe(tileIndex(ix, iz));
    }
  });
});
