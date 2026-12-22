import { NX, REGION, STEP, TILE, X0, X1, Z0, Z1, CHUNK } from '../config';
import type { Building, Unit } from '../layers/types';

/** Ground height, bridge decks and building outlines for camera, walking, driving and picking. */
export class World {
  private fine = new Map<string, { h: Int16Array; base: number }>();
  private coarse = new Map<string, { h: Float32Array; nx: number }>();
  private decks: { x0: number; z0: number; x1: number; z1: number; v: Float32Array }[] = [];
  readonly buildings = new Map<string, Building[]>();
  signs = new Map<string, any[]>();

  addTile(u: Unit) {
    this.fine.set(u.key, { h: u.buf.ter, base: u.js.base });
    this.buildings.set(u.key, u.js.b);
    this.signs.set(u.key, u.js.s);
  }
  dropTile(u: Unit) { this.fine.delete(u.key); this.buildings.delete(u.key); this.signs.delete(u.key); }

  addChunk(u: Unit) {
    this.coarse.set(u.key, { h: u.buf.ter, nx: u.js.nx });
    const p: Float32Array = u.buf.bpos, ix: Uint32Array = u.buf.bidx;
    for (let i = 0; i < ix.length; i += 3) {
      const v = new Float32Array(9);
      for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) v[k * 3 + c] = p[ix[i + k] * 3 + c];
      const ny = (v[5] - v[2]) * (v[6] - v[0]) - (v[3] - v[0]) * (v[8] - v[2]);
      if (Math.abs(ny) < 0.2) continue;
      this.decks.push({ x0: Math.min(v[0], v[3], v[6]), x1: Math.max(v[0], v[3], v[6]), z0: Math.min(v[2], v[5], v[8]), z1: Math.max(v[2], v[5], v[8]), v });
    }
  }

  /** Bare terrain. */
  ground(x: number, z: number): number {
    x = Math.min(Math.max(x, X0 + 0.01), X1 - 0.01);
    z = Math.min(Math.max(z, Z0 + 0.01), Z1 - 0.01);
    const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE);
    const t = this.fine.get(`${ix}_${iz}`);
    if (t) {
      const n = TILE / STEP + 1, fx = (x - ix * TILE) / STEP, fz = (z - iz * TILE) / STEP;
      return t.base + cell(t.h, n, fx, fz, 0) / 100;
    }
    const cx = Math.floor((x - X0) / CHUNK), cz = Math.floor((z - Z0) / CHUNK), c = this.coarse.get(`${cx}_${cz}`);
    if (!c) return 1370;
    const tx = ix - REGION.tileMin[0] - cx * REGION.chunkTiles, tz = iz - REGION.tileMin[1] - cz * REGION.chunkTiles;
    return cell(c.h, 5, ((x - ix * TILE) / TILE) * 4, ((z - iz * TILE) / TILE) * 4, (tz * c.nx + tx) * 25);
  }

  /** Surface to stand on: a bridge deck if there is one near height `near`, otherwise terrain. */
  floor(x: number, z: number, near: number): number {
    let y = this.ground(x, z);
    for (const d of this.decks) {
      if (x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) continue;
      const v = d.v, ax = v[3] - v[0], az = v[5] - v[2], bx = v[6] - v[0], bz = v[8] - v[2], px = x - v[0], pz = z - v[2];
      const D = ax * bz - bx * az, s = (px * bz - bx * pz) / D, t = (ax * pz - px * az) / D;
      if (s < -0.01 || t < -0.01 || s + t > 1.01) continue;
      const h = v[1] + s * (v[4] - v[1]) + t * (v[7] - v[1]);
      if (h > y && h < near + 1.2) y = h;
    }
    return y;
  }

  /** Push a circle of radius r out of building outlines. */
  collide(x: number, z: number, r: number): { x: number; z: number; hit: boolean } {
    let hit = false;
    const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const b of this.buildings.get(`${ix + a}_${iz + c}`) ?? []) {
      if (b.kind === 'roof' || b.kind === 'carport') continue;
      const p = b.ring[0];
      if (Math.abs(p[0] - x) > 160 || Math.abs(p[1] - z) > 160) continue;
      const q = nearestEdge(b.ring, x, z);
      const d = q.inside ? -q.d : q.d;
      const pad = b.use === 'house' ? -0.35 : -0.1; // walls stand inside the roof outline
      if (d < r + pad) {
        const k = (r + pad - d) / Math.max(q.d, 1e-3) * (q.inside ? -1 : 1);
        x += (x - q.x) * k; z += (z - q.z) * k; hit = true;
      }
    }
    return { x, z, hit };
  }

  /** Nearest building along a ray, testing the outline extruded to the measured height. */
  pick(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, maxDist: number): { b: Building; t: number } | null {
    let best: { b: Building; t: number } | null = null;
    for (const list of this.buildings.values()) for (const b of list) {
      const cx = b.ring[0][0] - o.x, cz = b.ring[0][1] - o.z, along = cx * d.x + cz * d.z;
      if (along < -150 || Math.abs(cx * d.z - cz * d.x) > 150) continue;
      const y0 = b.y - 0.5, y1 = b.y + b.h;
      const hits: number[] = [];
      const n = b.ring.length;
      for (let i = 0; i < n; i++) {
        const [ax, az] = b.ring[i], [bx, bz] = b.ring[(i + 1) % n];
        const ex = bx - ax, ez = bz - az, D = d.x * ez - d.z * ex;
        if (Math.abs(D) < 1e-9) continue;
        const t = ((ax - o.x) * ez - (az - o.z) * ex) / D, s = ((ax - o.x) * d.z - (az - o.z) * d.x) / D;
        if (t > 0 && s >= 0 && s <= 1) hits.push(t);
      }
      if (nearestEdge(b.ring, o.x, o.z).inside) hits.push(0);
      hits.sort((p, q) => p - q);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        let a = hits[i], e = hits[i + 1];
        if (Math.abs(d.y) > 1e-6) {
          const p = (y0 - o.y) / d.y, q = (y1 - o.y) / d.y;
          a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q));
        } else if (o.y < y0 || o.y > y1) continue;
        if (a <= e && a > 0.3 && a < maxDist && (!best || a < best.t)) { best = { b, t: a }; break; }
      }
    }
    return best;
  }
}

function cell(h: ArrayLike<number>, n: number, fx: number, fz: number, off: number): number {
  const i = Math.min(n - 2, Math.max(0, fx | 0)), j = Math.min(n - 2, Math.max(0, fz | 0)), u = fx - i, v = fz - j, k = off + j * n + i;
  const a = h[k], b = h[k + 1], c = h[k + n], d = h[k + n + 1];
  return u >= v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
}

export function nearestEdge(ring: [number, number][], x: number, z: number) {
  let d = Infinity, qx = 0, qz = 0, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], ex = bx - ax, ez = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    const px = ax + ex * t, pz = az + ez * t, k = Math.hypot(x - px, z - pz);
    if (k < d) { d = k; qx = px; qz = pz; }
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return { d, x: qx, z: qz, inside };
}
export { NX };
