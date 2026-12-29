/** Building blocks for handmade models. Everything goes into the tile's own mesh, so a landmark costs no extra draw call. */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { S, SIGN } from '../engine/surfaces';

export type RGB = [number, number, number];
export const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
type V3 = [number, number, number];
export type SignKey = keyof typeof SIGN;
const DARK = '#7b7f84', WHITE = '#f4f2ec';
/** Glass keeps its lamp flag in the lowest bit of blue: 1 is lit after dark. */
const glass = (c: RGB, lit: boolean): RGB => [c[0], c[1], (c[2] & 254) | (lit ? 1 : 0)];
export const signUv = (k: SignKey): [number, number, number, number] => { const [x, y, w, h] = SIGN[k]; return [x / 256, 1 - (y + h) / 256, (x + w) / 256, 1 - y / 256]; };

/** Corner list of an outline with a consistent direction, so that outward normals can be computed. */
export function edges(b: Building) {
  let r = b.ring;
  const n = r.length;
  let a = 0;
  for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  if (a < 0) r = [...r].reverse();
  return r.map((p, i) => {
    const q = r[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-6;
    // Seen from outside, q is on the left and p on the right.
    return { left: q, right: p, L, n: [(q[1] - p[1]) / L, -(q[0] - p[0]) / L] as [number, number] };
  });
}

/** A flat frame on the ground or on a wall: x to the right, y up, `out` towards the viewer. */
export class Frame {
  constructor(readonly m: Mesher, readonly o: V3, readonly e: [number, number], readonly n: [number, number]) {}
  /** Frame on the longest outline edge facing `dir`. y = 0 is the building's ground level. */
  static wall(m: Mesher, b: Building, dir: [number, number], ox: number, oz: number, base: number, inset = 0, rank = 0): Frame | null {
    const w = edges(b).filter((q) => q.n[0] * dir[0] + q.n[1] * dir[1] > 0.93).sort((p, q) => q.L - p.L)[rank];
    if (!w) return null;
    const e: [number, number] = [(w.right[0] - w.left[0]) / w.L, (w.right[1] - w.left[1]) / w.L];
    return new Frame(m, [w.left[0] - ox - w.n[0] * inset, b.y - base, w.left[1] - oz - w.n[1] * inset], e, w.n);
  }
  /** Free-standing frame: `ang` is the heading in radians that the front faces, 0 = south. */
  static at(m: Mesher, x: number, y: number, z: number, ang: number): Frame {
    const c = Math.cos(ang), s = Math.sin(ang);
    return new Frame(m, [x, y, z], [c, -s], [s, c]);
  }
  p(x: number, y: number, out: number, u = 0, v = 0): number[] {
    return [this.o[0] + this.e[0] * x + this.n[0] * out, this.o[1] + y, this.o[2] + this.e[1] * x + this.n[1] * out, u, v];
  }
  /** Upright rectangle facing the viewer. */
  quad(x0: number, x1: number, y0: number, y1: number, out: number, c: RGB, layer: number, uv: [number, number, number, number] = [0, 0, 1, 1]) {
    this.m.poly([this.p(x0, y0, out, uv[0], uv[1]), this.p(x1, y0, out, uv[2], uv[1]), this.p(x1, y1, out, uv[2], uv[3]), this.p(x0, y1, out, uv[0], uv[3])], c, layer);
  }
  poly(pts: number[][], c: string, layer: number = S.plain) { this.m.poly(pts, rgb(c), layer); }
  /** Solid block. Bottom is left out unless asked for. */
  box(x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, col: string, layer: number = S.plain, bottom = false, back = false) {
    const c = rgb(col), p = (x: number, y: number, o: number, u: number, v: number) => this.p(x, y, o, u, v);
    this.m.poly([p(x0, y0, o1, x0, y0), p(x1, y0, o1, x1, y0), p(x1, y1, o1, x1, y1), p(x0, y1, o1, x0, y1)], c, layer);
    this.m.poly([p(x0, y1, o1, x0, 0), p(x1, y1, o1, x1, 0), p(x1, y1, o0, x1, o1 - o0), p(x0, y1, o0, x0, o1 - o0)], c, layer);
    this.m.poly([p(x1, y0, o1, 0, y0), p(x1, y0, o0, o1 - o0, y0), p(x1, y1, o0, o1 - o0, y1), p(x1, y1, o1, 0, y1)], c, layer);
    this.m.poly([p(x0, y0, o0, 0, y0), p(x0, y0, o1, o1 - o0, y0), p(x0, y1, o1, o1 - o0, y1), p(x0, y1, o0, 0, y1)], c, layer);
    if (bottom) this.m.poly([p(x0, y0, o0, x0, 0), p(x1, y0, o0, x1, 0), p(x1, y0, o1, x1, o1 - o0), p(x0, y0, o1, x0, o1 - o0)], c, layer);
    if (back) this.m.poly([p(x1, y0, o0, x1, y0), p(x0, y0, o0, x0, y0), p(x0, y1, o0, x0, y1), p(x1, y1, o0, x1, y1)], c, layer);
  }
  /** Convex outline (x, y pairs, counter-clockwise from the front) pushed out to `o1`, with edges back to `o0`. */
  slab(pts: [number, number][], o0: number, o1: number, col: string, layer: number = S.plain, back = false) {
    const c = rgb(col);
    this.m.poly(pts.map(([x, y]) => this.p(x, y, o1, x, y)), c, layer);
    if (back) this.m.poly([...pts].reverse().map(([x, y]) => this.p(x, y, o0, x, y)), c, layer);
    pts.forEach(([x, y], i) => { const [a, d] = pts[(i + 1) % pts.length], l = Math.hypot(a - x, d - y); this.m.poly([this.p(x, y, o1, 0, 0), this.p(x, y, o0, 0, o1 - o0), this.p(a, d, o0, l, o1 - o0), this.p(a, d, o1, l, 0)], c, layer); });
  }
  /** Upright post with n sides, radius r0 at the bottom and r1 at the top. */
  post(x: number, out: number, y0: number, y1: number, r0: number, r1: number, col: string, layer: number = S.plain, n = 6, cap = true) {
    const c = rgb(col), at = (i: number, r: number, y: number, u: number) => { const a = (i / n) * Math.PI * 2; return this.p(x + Math.cos(a) * r, y, out - Math.sin(a) * r, u, y); };
    for (let i = 0; i < n; i++) this.m.poly([at(i + 1, r0, y0, ((i + 1) / n) * r0 * 6), at(i, r0, y0, (i / n) * r0 * 6), at(i, r1, y1, (i / n) * r0 * 6), at(i + 1, r1, y1, ((i + 1) / n) * r0 * 6)], c, layer);
    if (cap) this.m.poly(Array.from({ length: n }, (_, i) => at(n - i, r1, y1, 0)), c, layer);
  }
  /**
   * Open gable roof with its ridge running towards the viewer, between out = o0 and o1. Half widths w0/w1 and ridge
   * heights r0/r1 may differ at the two ends; `k` is the pitch. Both sides are drawn, so it can be seen from below.
   */
  gable(o0: number, o1: number, w0: number, w1: number, r0: number, r1: number, k: number, col: string, layer: number, under: string) {
    const c = rgb(col), d = rgb(under), t = 0.18;
    for (const s of [1, -1]) {
      const P = (o: number, w: number, r: number, dy: number, v: number) => this.p(s * w, r - w * k - dy, o, o, v);
      const up = [P(o1, 0, r1, 0, 0), P(o1, w1, r1, 0, w1 * 1.35), P(o0, w0, r0, 0, w0 * 1.35), P(o0, 0, r0, 0, 0)];
      const dn = [P(o1, 0, r1, t, 0), P(o0, 0, r0, t, 0), P(o0, w0, r0, t, w0), P(o1, w1, r1, t, w1)];
      const front = [P(o1, 0, r1, t, 0), P(o1, w1, r1, t, 1), P(o1, w1, r1, 0, 1), P(o1, 0, r1, 0, 0)];
      const back = [P(o0, w0, r0, t, 0), P(o0, 0, r0, t, 1), P(o0, 0, r0, 0, 1), P(o0, w0, r0, 0, 0)];
      const eave = [P(o1, w1, r1, t, 0), P(o0, w0, r0, t, 1), P(o0, w0, r0, 0, 1), P(o1, w1, r1, 0, 0)];
      for (const [q, cc, l] of [[up, c, layer], [dn, d, S.batten], [front, c, S.plain], [back, c, S.plain], [eave, c, S.plain]] as [number[][], RGB, number][]) this.m.poly(s > 0 ? q : [...q].reverse(), cc, l);
    }
  }
  /** Low-poly ellipsoid. `v0` cuts off the bottom: -1 is a whole one, 0 the upper half. */
  blob(x: number, y: number, out: number, rx: number, ry: number, rz: number, col: string, v0 = -1, wob = 0, n = 14, rows = 7) {
    const c = rgb(col), a0 = Math.asin(v0);
    const at = (i: number, j: number) => {
      const t = ((i % n) / n) * Math.PI * 2, q = a0 + ((Math.PI / 2 - a0) * j) / rows, k = 1 + wob * Math.sin(i * 2.4 + j * 1.7) * (j < rows ? 1 : 0), dip = j === 0 ? wob * 2.2 * Math.sin((i % n) * 2.6) * ry : 0;
      return this.p(x + Math.cos(t) * Math.cos(q) * rx * k, y + Math.sin(q) * ry + dip, out - Math.sin(t) * Math.cos(q) * rz * k, i / n, j / rows);
    };
    // Shared vertices with smooth normals: the one thing here that should not look faceted
    const m = this.m, id: number[][] = [];
    for (let j = 0; j <= rows; j++) id.push(Array.from({ length: n + 1 }, (_, i) => {
      const p = at(i, j), t = ((i % n) / n) * Math.PI * 2, q = a0 + ((Math.PI / 2 - a0) * j) / rows;
      const nx = (Math.cos(t) * Math.cos(q)) / rx, ny = Math.sin(q) / ry, no = (-Math.sin(t) * Math.cos(q)) / rz, l = Math.hypot(nx, ny, no);
      return m.vert(p[0], p[1], p[2], (this.e[0] * nx + this.n[0] * no) / l, ny / l, (this.e[1] * nx + this.n[1] * no) / l, c, S.plain, 0, 0);
    }));
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { m.tri(id[j][i], id[j][i + 1], id[j + 1][i + 1]); if (j < rows - 1) m.tri(id[j][i], id[j + 1][i + 1], id[j + 1][i]); }
  }
  /** Picnic table, 1.8 m long. */
  table(x: number, out: number, col = '#8b6a4c') {
    this.box(x - 0.9, x + 0.9, 0.68, 0.76, out - 0.38, out + 0.38, col, S.plain, true, true);
    for (const o of [-0.7, 0.7]) this.box(x - 0.9, x + 0.9, 0.4, 0.46, out + o - 0.14, out + o + 0.14, col, S.plain, true, true);
    for (const a of [-0.6, 0.6]) this.box(x + a - 0.05, x + a + 0.05, 0, 0.68, out - 0.6, out + 0.6, '#55524e', S.plain, false, true);
  }
}

/**
 * A street front made of measured pieces. Positions are metres from the left end of the wall and up from the pavement,
 * read off open street photos that were projected onto the lidar outline (see pipeline/street.py).
 */
export class Facade {
  readonly f: Frame;
  private lamp = 7;
  constructor(f: Frame) { this.f = f; }
  static on(m: Mesher, b: Building, dir: [number, number], ox: number, oz: number, base: number): Facade | null {
    const f = Frame.wall(m, b, dir, ox, oz, base);
    if (!f) return null;
    // Fitted roof parts can stand a little proud of the outline. Move the front out so that it covers them.
    let push = 0;
    const L = Math.max(...edges(b).filter((q) => q.n[0] * f.n[0] + q.n[1] * f.n[1] > 0.999).map((q) => q.L)), c = Math.cos(b.ang), s = Math.sin(b.ang);
    for (const [cx, cz, hu, hv] of b.parts ?? []) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = cx + i * hu * c - j * hv * s - ox - f.o[0], z = cz + i * hu * s + j * hv * c - oz - f.o[2], d = x * f.n[0] + z * f.n[1], t = x * f.e[0] + z * f.e[1];
      if (d > push && d < 2.2 && t > -1 && t < L + 1) push = d;
    }
    return new Facade(push > 0.05 ? new Frame(m, [f.o[0] + f.n[0] * push, f.o[1], f.o[2] + f.n[1] * push], f.e, f.n) : f);
  }
  private lit() { this.lamp = (this.lamp * 73 + 41) % 101; return this.lamp < 52; }
  /** One shopfront's wall, standing 12 cm proud with a parapet to height h. */
  seg(x0: number, x1: number, h: number, layer: number, col: string, cap?: string) {
    this.f.box(x0, x1, -0.5, h, -0.35, 0.12, col, layer, false, true);
    if (cap) this.f.box(x0 - 0.03, x1 + 0.03, h - 0.02, h + 0.14, -0.4, 0.2, cap);
  }
  /** Horizontal band, pier or panel raised from the wall. */
  band(x0: number, x1: number, y0: number, y1: number, out: number, col: string, layer: number = S.plain) { this.f.box(x0, x1, y0, y1, 0.1, 0.12 + out, col, layer, y0 > 1); }
  panel(x0: number, x1: number, y0: number, y1: number, col: string, layer: number = S.plain, out = 0.02) { this.f.quad(x0, x1, y0, y1, 0.12 + out, rgb(col), layer, [x0, y0, x1, y1]); }
  win(spans: [number, number][], y0: number, y1: number, frame = WHITE, lintel?: string) {
    for (const [a, b] of spans) {
      if (lintel) { this.f.box(a - 0.12, b + 0.12, y1, y1 + 0.22, 0.1, 0.2, lintel, S.plain, true); this.f.box(a - 0.12, b + 0.12, y0 - 0.14, y0, 0.1, 0.22, lintel); }
      this.f.quad(a, b, y0, y1, 0.15, glass(rgb(frame), this.lit()), b - a > 1.9 ? S.picture : S.window);
    }
  }
  /** Large panes, one per 2.4 m or so. */
  shop(x0: number, x1: number, y0: number, y1: number, frame = '#d8d5cc') {
    const n = Math.max(1, Math.round((x1 - x0) / 2.6)), w = (x1 - x0) / n, lit = ((this.lamp = (this.lamp * 73 + 41) % 101) < 82);
    for (let i = 0; i < n; i++) this.f.quad(x0 + i * w, x0 + (i + 1) * w, y0, y1, 0.145, glass(rgb(frame), lit), S.shop);
  }
  /** Tall dark strip of glass without a pale frame. */
  slit(x0: number, x1: number, y0: number, y1: number) { this.f.quad(x0, x1, y0, y1, 0.145, glass(rgb('#5a5e66'), this.lit()), S.picture); }
  door(x0: number, x1: number, h: number, col = '#4a4540') {
    this.f.quad(x0 - 0.08, x1 + 0.08, 0, h + 0.08, 0.14, rgb('#d8d4c8'), S.plain);
    this.f.quad(x0, x1, 0.02, h, 0.155, glass(rgb(col), false), S.door);
  }
  /** Dark recess for an entrance set back from the street. */
  recess(x0: number, x1: number, y1: number) { this.f.quad(x0, x1, 0, y1, 0.14, rgb('#2b2a2b'), S.plain); }
  /** Round-headed window. */
  arch(x0: number, x1: number, y0: number, y1: number, frame = '#e8e2d2') {
    const r = (x1 - x0) / 2, cx = (x0 + x1) / 2, ys = y1 - r;
    const ring = (k: number, o: number, c: RGB, layer: number) => this.f.m.poly([this.f.p(cx - r * k, ys, o, 0.5 - k * 0.3, 0.45), this.f.p(cx + r * k, ys, o, 0.5 + k * 0.3, 0.45),
      ...[1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 6; return this.f.p(cx + Math.cos(a) * r * k, ys + Math.sin(a) * r * k, o, 0.5 + Math.cos(a) * k * 0.3, 0.45 + Math.sin(a) * k * 0.3); })], c, layer);
    ring(1.14, 0.14, rgb(frame), S.plain); ring(0.96, 0.155, glass(rgb('#8b9096'), this.lit()), S.picture);
    this.shop(x0, x1, y0, ys, frame);
  }
  /** Sloping canopy from the wall at y1 down to y0 at `out`. */
  awning(x0: number, x1: number, y0: number, y1: number, out: number, fill: SignKey | string) {
    const key = fill in SIGN ? (fill as SignKey) : null, c = key ? rgb('#ffffff') : rgb(fill), L = key ? S.signs : S.batten;
    const uv = key ? signUv(key) : ([0, 0, 0, 1] as [number, number, number, number]), f = this.f, o = 0.12;
    const n = key ? Math.max(1, Math.round((x1 - x0) / 2.6)) : 1, w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const a = x0 + i * w, b = a + w, [u0, v0, u1, v1] = key ? uv : [a, 0, b, 1.2];
      f.m.poly([f.p(a, y0, o + out, u0, v0), f.p(b, y0, o + out, u1, v0), f.p(b, y1, o + 0.05, u1, v1), f.p(a, y1, o + 0.05, u0, v1)], c, L);
      f.m.poly([f.p(b, y0, o + out - 0.02, u1, v0), f.p(a, y0, o + out - 0.02, u0, v0), f.p(a, y1 - 0.03, o, u0, v1), f.p(b, y1 - 0.03, o, u1, v1)], [90, 86, 84], S.plain);
    }
    const e = key ? '#d9cfc8' : fill;
    f.poly([f.p(x1, y0, o + out), f.p(x1, y0, o), f.p(x1, y1, o + 0.05)], e); f.poly([f.p(x0, y0, o), f.p(x0, y0, o + out), f.p(x0, y1, o + 0.05)], e);
  }
  sign(x0: number, x1: number, y0: number, y1: number, key: SignKey, out = 0.12, edge = DARK) {
    if (out > 0.06) this.f.box(x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, 0.1, 0.11 + out, edge, S.plain, true);
    this.f.quad(x0, x1, y0, y1, 0.13 + out, rgb('#ffffff'), S.signs, signUv(key));
  }
  mural(x0: number, x1: number, y0: number, y1: number, i: 0 | 1 | 2 | 3) {
    const u = (i % 2) / 2, v = i < 2 ? 0.5 : 0;
    this.f.quad(x0, x1, y0, y1, 0.16, rgb('#ffffff'), S.murals, [u, v, u + 0.5, v + 0.5]);
  }
  disc(x: number, y: number, r: number, key: SignKey, out = 0.2) {
    const [u0, v0, u1, v1] = signUv(key), n = 16;
    this.f.m.poly(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return this.f.p(x + c * r, y + s * r, 0.12 + out, u0 + ((c + 1) / 2) * (u1 - u0), v0 + ((s + 1) / 2) * (v1 - v0)); }), rgb('#ffffff'), S.signs);
  }
}
