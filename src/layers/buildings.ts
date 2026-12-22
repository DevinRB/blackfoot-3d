import * as THREE from 'three';
import { TILE, YBASE } from '../config';
import { U } from '../engine/env';
import { buildHouse } from '../engine/house';
import { buildingMaterial, farBuildingMaterial, tileOfChunk } from '../engine/materials';
import { Mesher } from '../engine/mesher';
import { hash } from '../engine/rng';
import { HANDMADE } from '../landmarks';
import { applyDetail } from '../photos';
import type { Building, Frame, Layer, Unit } from './types';

/** Detailed buildings near the camera, one merged mesh per tile. */
export class BuildingLayer implements Layer {
  readonly name = 'buildings';
  readonly mat = buildingMaterial();
  private m = new Map<string, THREE.Mesh>();
  selected: Building | null = null;
  constructor(private scene: THREE.Scene) {}

  private units = new Map<string, Unit>();
  /** Wall colours chosen on this device, by building ID. They end up in the Report, not on a server. */
  readonly mine: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem('bf3d.walls') ?? '{}'); } catch { return {}; } })();
  paint(b: Building, colour: string | null) {
    if (colour) this.mine[b.id] = colour; else delete this.mine[b.id];
    try { localStorage.setItem('bf3d.walls', JSON.stringify(this.mine)); } catch { /* private mode: kept until reload */ }
    for (const u of this.units.values()) if (u.js.b.includes(b)) { this.unload(u); for (const _ of this.load(u)); break; }
  }

  *load(u: Unit): Generator<void> {
    if (u.kind !== 'tile') return;
    const list: Building[] = u.js.b;
    if (!list.length) return;
    this.units.set(u.key, u);
    const k = new Mesher();
    for (let i = 0; i < list.length; i++) {
      k.bid = u8(list[i].id);
      applyDetail(list[i]);
      const raw = list[i], own = this.mine[raw.id], b: Building = own ? { ...raw, wall: own } : raw, custom = HANDMADE[b.id];
      if (custom) { raw.tag = 'handmade'; raw.note ??= custom.note; }
      if (custom) custom.build(k, b, u.ox, u.oz, u.js.base); else buildHouse(k, b, u.ox, u.oz, u.js.base);
      if (i % 6 === 5) yield;
    }
    const m = k.mesh(this.mat, u.ox, u.js.base, u.oz);
    m.castShadow = m.receiveShadow = true;
    this.m.set(u.key, m);
    this.scene.add(m);
  }
  select(b: Building | null) { this.selected = b; U.uPick.value = b ? u8(b.id) : -1; }
  unload(u: Unit) {
    this.units.delete(u.key);
    const m = this.m.get(u.key);
    if (m) { this.scene.remove(m); m.geometry.dispose(); this.m.delete(u.key); }
  }
  update(_: Frame) {}
  dispose() { for (const m of this.m.values()) { this.scene.remove(m); m.geometry.dispose(); } this.m.clear(); this.mat.dispose(); }
}
/** 16-bit id used for highlighting in the shader. */
const u8 = (id: string) => hash(id) & 0xffff;

const FAR_WALLS = [[214, 207, 192], [190, 182, 166], [168, 170, 166], [200, 192, 178], [156, 130, 112], [180, 184, 186]];

/** Simple roofed boxes for the whole city; each hides when its detailed tile is loaded. */
export class FarBuildingLayer implements Layer {
  readonly name = 'far-buildings';
  private mat = farBuildingMaterial();
  private m: THREE.Mesh[] = [];
  constructor(private scene: THREE.Scene) {}

  load(u: Unit) {
    if (u.kind !== 'chunk') return;
    const f: Int16Array = u.buf.far, n = f.length / 13;
    const P: number[] = [], Q: number[] = [], C: number[] = [], T: number[] = [], main: number[] = [], small: number[] = [];
    let I = main;
    const face = (v: number[][], c: number[], t: number) => {
      const a = v[0], b = v[1], d = v[v.length - 1], s = P.length / 3;
      const nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      const l = Math.hypot(nx, ny, nz) || 1;
      for (const q of v) { P.push(q[0], q[1], q[2]); Q.push((nx / l) * 127, (ny / l) * 127, (nz / l) * 127, 0); C.push(c[0], c[1], c[2], 255); T.push(t); }
      for (let i = 2; i < v.length; i++) I.push(s, s + i - 1, s + i);
    };
    for (let i = 0; i < n; i++) {
      const o = i * 13;
      I = f[o + 2] * f[o + 3] < 15 * 2500 ? small : main; // under 60 m2: sheds and small garages
      const x = (f[o] + 16384) / 16, z = (f[o + 1] + 16384) / 16;
      let hu = f[o + 2] / 50, hv = f[o + 3] / 50, a = f[o + 4] / 1000, t = f[o + 5];
      let e = f[o + 6] / 10, r = f[o + 7] / 10;
      const y = (f[o + 8] + 16384) / 100 + YBASE, rc = [f[o + 9], f[o + 10], f[o + 11]], ti = tileOfChunk(u.ix, u.iz, f[o + 12]);
      if (t === 2 || (t === 3 && hu < hv)) { [hu, hv] = [hv, hu]; a += Math.PI / 2; }
      if (t >= 4) { e = r = (e + r) / 2; t = 0; }
      const c = Math.cos(a), s = Math.sin(a), wc = FAR_WALLS[(i * 7 + f[o]) % 6 < 0 ? 0 : (i * 7 + Math.abs(f[o])) % 6];
      const p = (uu: number, v: number, h: number) => [x + uu * c - v * s, y + h, z + uu * s + v * c];
      const b = -0.8, gable = t === 1 || t === 2;
      face([p(-hu, hv, b), p(hu, hv, b), p(hu, hv, e), p(-hu, hv, e)], wc, ti);
      face([p(hu, -hv, b), p(-hu, -hv, b), p(-hu, -hv, e), p(hu, -hv, e)], wc, ti);
      const k = gable ? hu : Math.max(0, hu - hv);
      if (gable) {
        face([p(hu, hv, b), p(hu, -hv, b), p(hu, -hv, e), p(hu, 0, r), p(hu, hv, e)], wc, ti);
        face([p(-hu, -hv, b), p(-hu, hv, b), p(-hu, hv, e), p(-hu, 0, r), p(-hu, -hv, e)], wc, ti);
      } else {
        face([p(hu, hv, b), p(hu, -hv, b), p(hu, -hv, e), p(hu, hv, e)], wc, ti);
        face([p(-hu, -hv, b), p(-hu, hv, b), p(-hu, hv, e), p(-hu, -hv, e)], wc, ti);
      }
      if (t === 0) face([p(-hu, -hv, e), p(-hu, hv, e), p(hu, hv, e), p(hu, -hv, e)], rc, ti);
      else {
        face([p(-k, 0, r), p(-hu, hv, e), p(hu, hv, e), p(k, 0, r)], rc, ti);
        face([p(k, 0, r), p(hu, -hv, e), p(-hu, -hv, e), p(-k, 0, r)], rc, ti);
        if (!gable) { face([p(k, 0, r), p(hu, hv, e), p(hu, -hv, e)], rc, ti); face([p(-k, 0, r), p(-hu, -hv, e), p(-hu, hv, e)], rc, ti); }
      }
    }
    I = main;
    for (const [ti0, y, h, cr, cg, cb, flat] of u.js.rings) {
      const ring: THREE.Vector2[] = [];
      for (let i = 0; i < flat.length; i += 2) ring.push(new THREE.Vector2(flat[i], flat[i + 1]));
      if (THREE.ShapeUtils.area(ring) > 0) ring.reverse();
      const ti = tileOfChunk(u.ix, u.iz, ti0);
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; face([[p.x, y - 0.8, p.y], [q.x, y - 0.8, q.y], [q.x, y + h, q.y], [p.x, y + h, p.y]], FAR_WALLS[ti0 % 4], ti); });
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, [])) {
        const up = (ring[b].x - ring[a].x) * (ring[c].y - ring[a].y) - (ring[b].y - ring[a].y) * (ring[c].x - ring[a].x) < 0;
        face((up ? [ring[a], ring[b], ring[c]] : [ring[a], ring[c], ring[b]]).map((p) => [p.x, y + h, p.y]), [cr, cg, cb], ti);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(Q), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(Uint8Array.from(C), 4, true));
    g.setAttribute('aTile', new THREE.BufferAttribute(Uint16Array.from(T), 1));
    g.setIndex([...main, ...small]);
    const m = new THREE.Mesh(g, this.mat);
    m.position.set(u.ox, 0, u.oz);
    m.userData = { main: main.length, all: main.length + small.length, box: new THREE.Box3(new THREE.Vector3(u.ox, 1300, u.oz), new THREE.Vector3(u.ox + u.js.nx * TILE, 1420, u.oz + u.js.nz * TILE)) };
    this.m.push(m);
    this.scene.add(m);
  }
  unload(_: Unit) {}
  /** Sheds are left out of chunks that are far away. */
  update(f: Frame) { for (const m of this.m) m.geometry.setDrawRange(0, m.userData.box.distanceToPoint(f.camera.position) < f.spec.farSheds ? m.userData.all : m.userData.main); }
  dispose() { for (const m of this.m) { this.scene.remove(m); m.geometry.dispose(); } this.m = []; this.mat.dispose(); }
}
