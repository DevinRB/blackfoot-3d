import * as THREE from 'three';

/** UV units per metre. int16 then covers +-512 m of wall. */
export const UV_SCALE = 64;

/**
 * Growable quad/triangle builder. Positions are staged as floats and packed to int16 in mesh(), relative to the
 * middle of their own bounds, so geometry that crosses a tile edge can never wrap around.
 */
export class Mesher {
  pos = new Float32Array(4096 * 3);
  nor = new Int8Array(4096 * 4);
  col = new Uint8Array(4096 * 4);
  uv = new Int16Array(4096 * 2);
  id = new Uint16Array(4096);
  idx = new Uint32Array(8192);
  n = 0;
  k = 0;
  bid = 0;

  private grow() {
    const g = (a: any) => { const b = new a.constructor(a.length * 2); b.set(a); return b; };
    this.pos = g(this.pos); this.nor = g(this.nor); this.col = g(this.col); this.uv = g(this.uv); this.id = g(this.id);
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: ArrayLike<number>, layer: number, u: number, v: number): number {
    if ((this.n + 1) * 3 > this.pos.length) this.grow();
    const i = this.n * 4, q = this.n * 3;
    this.pos[q] = x; this.pos[q + 1] = y; this.pos[q + 2] = z;
    this.nor[i] = nx * 127; this.nor[i + 1] = ny * 127; this.nor[i + 2] = nz * 127;
    this.col[i] = c[0]; this.col[i + 1] = c[1]; this.col[i + 2] = c[2]; this.col[i + 3] = layer;
    this.uv[this.n * 2] = Math.round(u * UV_SCALE); this.uv[this.n * 2 + 1] = Math.round(v * UV_SCALE);
    this.id[this.n] = this.bid;
    return this.n++;
  }
  tri(a: number, b: number, c: number) {
    if (this.k + 3 > this.idx.length) { const b2 = new Uint32Array(this.idx.length * 2); b2.set(this.idx); this.idx = b2; }
    this.idx[this.k++] = a; this.idx[this.k++] = b; this.idx[this.k++] = c;
  }
  /** Convex polygon, counter-clockwise seen from outside. p = [x,y,z, u,v]. Normal is computed. */
  poly(p: number[][], c: ArrayLike<number>, layer: number) {
    const [a, b] = p, d = p[p.length - 1];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return;
    nx /= l; ny /= l; nz /= l;
    const s = p.map((q) => this.vert(q[0], q[1], q[2], nx, ny, nz, c, layer, q[3] ?? 0, q[4] ?? 0));
    for (let i = 2; i < s.length; i++) this.tri(s[0], s[i - 1], s[i]);
  }
  /** Packed mesh placed at (ox, oy, oz). */
  mesh(mat: THREE.Material, ox: number, oy: number, oz: number): THREE.Mesh {
    const g = new THREE.BufferGeometry(), n = this.n, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n * 3; i++) { const v = this.pos[i], a = i % 3; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    const c = lo.map((v, a) => (v + hi[a]) / 2), half = Math.max(...hi.map((v, a) => v - c[a]), 1);
    const s = Math.min(128, Math.floor(32767 / half)), q = new Int16Array(n * 4);
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) q[i * 4 + a] = Math.round((this.pos[i * 3 + a] - c[a]) * s);
    g.setAttribute('position', new THREE.BufferAttribute(q, 4));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aB', new THREE.BufferAttribute(this.id.slice(0, n), 1));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.k)) : this.idx.slice(0, this.k), 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.position.set(ox + c[0], oy + c[1], oz + c[2]);
    m.scale.setScalar(1 / s);
    m.matrixAutoUpdate = false; m.updateMatrix();
    return m;
  }
}
