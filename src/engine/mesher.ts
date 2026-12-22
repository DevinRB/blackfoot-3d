import * as THREE from 'three';

/** Growable quad/triangle builder in the packed building format: int16 position (1/128 m), int8 normal, rgb+layer, int16 uv. */
export class Mesher {
  pos = new Int16Array(4096 * 4);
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
    if ((this.n + 1) * 4 > this.pos.length) this.grow();
    const i = this.n * 4;
    this.pos[i] = Math.round(x * 128); this.pos[i + 1] = Math.round(y * 128); this.pos[i + 2] = Math.round(z * 128);
    this.nor[i] = nx * 127; this.nor[i + 1] = ny * 127; this.nor[i + 2] = nz * 127;
    this.col[i] = c[0]; this.col[i + 1] = c[1]; this.col[i + 2] = c[2]; this.col[i + 3] = layer;
    this.uv[this.n * 2] = Math.round(u * 128); this.uv[this.n * 2 + 1] = Math.round(v * 128);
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
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 4), 4));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aB', new THREE.BufferAttribute(this.id.slice(0, n), 1));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.k)) : this.idx.slice(0, this.k), 1));
    return g;
  }
}
export const MESH_SCALE = 1 / 128;
