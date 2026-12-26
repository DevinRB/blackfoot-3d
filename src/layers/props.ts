import * as THREE from 'three';
import { buildingMaterial, waterMaterial } from '../engine/materials';
import { Mesher } from '../engine/mesher';
import { hash, rng } from '../engine/rng';
import { S } from '../engine/surfaces';
import { HANDMADE } from '../landmarks';
import type { World } from '../engine/world';
import type { Frame, Layer, Unit } from './types';

type RGB = [number, number, number];

/** Fences traced from lidar. Material (wood, vinyl, chain link) is inferred from height, brightness and density. */
export class FenceLayer implements Layer {
  readonly name = 'fences';
  private mat = buildingMaterial(0.35);
  private m = new Map<string, THREE.Mesh>();
  constructor(private scene: THREE.Scene, private world: World) {}

  load(u: Unit) {
    if (u.kind !== 'tile') return;
    const k = new Mesher(), base = u.js.base;
    k.bid = 65535;
    // Collect driveway aprons and house front-lawn zones to filter out false lidar fence intrusions
    const aprons: [number, number][] = [];
    const frontYards: [number, number, number, number, number, number][] = [];
    // Cross-tile civic plaza clearance zones (US Post Office & City Hall lawns) + tile-local HANDMADE landmarks
    const landmarkZones: [number, number, number][] = [
      [212.7, -78.8, 30.0],
      [145.0, -35.0, 24.0],
      [-1243.2, -742.0, 28.0],
    ];
    for (const b of u.js.b) {
      if (b.door && b.front) {
        aprons.push([b.door[0] + b.front[0] * 2.4, b.door[1] + b.front[1] * 2.4]);
      }
      if (b.use === 'house' && b.front && b.ring?.length) {
        const [fx, fz] = b.front, rx = -fz, rz = fx;
        let fMax = -1e9, rMax = 0;
        for (const [px, pz] of b.ring) {
          const dx2 = px - b.x, dz2 = pz - b.z;
          const af = dx2 * fx + dz2 * fz;
          const ar = Math.abs(dx2 * rx + dz2 * rz);
          if (af > fMax) fMax = af;
          if (ar > rMax) rMax = ar;
        }
        frontYards.push([b.x, b.z, fx, fz, fMax, rMax]);
      }
      if (b.id in HANDMADE && b.ring?.length) {
        let rad = 0;
        for (const [px, pz] of b.ring) {
          const d = Math.hypot(px - b.x, pz - b.z);
          if (d > rad) rad = d;
        }
        landmarkZones.push([b.x, b.z, rad + 10.5]);
      }
    }
    for (const [ax, az, bx, bz, h, kind] of u.js.f) {
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 3.4) continue; // drop short isolated lidar noise fragments
      const pts3: [number, number][] = [
        [ax + (bx - ax) * 0.25, az + (bz - az) * 0.25],
        [(ax + bx) * 0.5, (az + bz) * 0.5],
        [ax + (bx - ax) * 0.75, az + (bz - az) * 0.75],
      ];
      if (pts3.some(([px, pz]) => aprons.some(([dx2, dz2]) => Math.hypot(px - dx2, pz - dz2) < 3.6))) continue;
      if (pts3.some(([px, pz]) => landmarkZones.some(([lx, lz, lr]) => Math.hypot(px - lx, pz - lz) < lr))) continue;
      if (pts3.some(([px, pz]) => frontYards.some(([hx, hz, fx, fz, fMax, rMax]) => {
        const dx2 = px - hx, dz2 = pz - hz;
        const af = dx2 * fx + dz2 * fz;
        const ar = Math.abs(dx2 * -fz + dz2 * fx);
        return af > fMax + 0.25 && af < fMax + 22.0 && ar < rMax + 1.8;
      }))) continue;
      const n = Math.max(1, Math.round(L / 2.6)), r = rng(hash(`${ax},${az}`));
      const wood = r(), c: RGB = kind === 'v' ? [242, 241, 236] : kind === 'c' ? [196, 200, 204] : wood < 0.5 ? [154, 126, 96] : wood < 0.8 ? [136, 128, 118] : [124, 88, 62];
      const layer = kind === 'c' ? S.chain : S.boards, dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
      const P = (t: number) => { const x = ax + dx * t, z = az + dz * t; return [x - u.ox, this.world.ground(x, z) - base, z - u.oz]; };
      for (let i = 0; i <= n; i++) {
        const t0 = (i * L) / n, [x, y, z] = P(t0), w = kind === 'c' ? 0.032 : 0.052, ph = h + (kind === 'c' ? 0.05 : 0.09);
        const pc: RGB = kind === 'c' ? [156, 160, 164] : [c[0] * 0.90, c[1] * 0.90, c[2] * 0.90];
        // Crisp two-crossed-quad fence post (half the triangles of a 4-face box, clean from every angle on DoubleSide material)
        k.poly([[x - dx * w, y - 0.1, z - dz * w], [x + dx * w, y - 0.1, z + dz * w], [x + dx * w, y + ph, z + dz * w], [x - dx * w, y + ph, z - dz * w]], pc, S.plain);
        k.poly([[x - nx * w, y - 0.1, z - nz * w], [x + nx * w, y - 0.1, z + nz * w], [x + nx * w, y + ph, z + nz * w], [x - nx * w, y + ph, z - nz * w]], pc, S.plain);
        if (i === n) break;
        const t1 = ((i + 1) * L) / n, [x1, y1, z1] = P(t1);
        k.poly([[x, y - 0.05, z, t0, 0], [x1, y1 - 0.05, z1, t1, 0], [x1, y1 + h, z1, t1, h], [x, y + h, z, t0, h]], c, layer);
        // Top rail cap for vinyl, wood, and chain-link fences
        const rc: RGB = kind === 'c' ? [164, 168, 172] : kind === 'v' ? [246, 245, 240] : [c[0] * 0.86, c[1] * 0.86, c[2] * 0.86];
        k.poly([[x, y + h - 0.03, z], [x1, y1 + h - 0.03, z1], [x1, y1 + h + 0.04, z1], [x, y + h + 0.04, z]], rc, S.plain);
      }
    }
    const osmPoles: [number, number, number, string][] = [];
    for (const [x, z, kind] of u.js.p) {
      const lx = x - u.ox, ly = this.world.ground(x, z) - base, lz = z - u.oz;
      pole(k, lx, ly, lz, kind);
      osmPoles.push([lx, ly, lz, kind]);
    }
    // Connect sequential OSM power poles/towers in the tile with sagging overhead conductors
    for (let i = 0; i < osmPoles.length; i++) {
      const [ax, ay, az, ak] = osmPoles[i];
      let best = -1, bd = ak === 'tower' ? 180 : 95;
      for (let j = i + 1; j < osmPoles.length; j++) {
        if (osmPoles[j][3] !== ak) continue;
        const d = Math.hypot(ax - osmPoles[j][0], az - osmPoles[j][2]);
        if (d > 14 && d < bd) { bd = d; best = j; }
      }
      if (best >= 0) {
        const [bx, by, bz] = osmPoles[best];
        const hWire = ak === 'tower' ? 14.8 : 9.25;
        const offsets = ak === 'tower' ? [-3.2, 0, 3.2] : [-1.0, 0, 1.0];
        for (const off of offsets) {
          wireSag(k, ax + off, ay + hWire, az, bx + off, by + hWire, bz, ak === 'tower' ? 1.8 : 0.85);
        }
      }
    }
    if (!k.n) return;
    const m = k.mesh(this.mat, u.ox, base, u.oz);
    m.receiveShadow = true;
    this.m.set(u.key, m);
    this.scene.add(m);
  }
  unload(u: Unit) { const m = this.m.get(u.key); if (m) { this.scene.remove(m); m.geometry.dispose(); this.m.delete(u.key); } }
  update(_: Frame) {}
  dispose() { for (const m of this.m.values()) { this.scene.remove(m); m.geometry.dispose(); } this.m.clear(); this.mat.dispose(); }
}

/** Power poles and towers mapped in OSM. Heights are typical values, not measured. */
function pole(k: Mesher, x: number, y: number, z: number, kind: string) {
  const box = (cx: number, y0: number, cz: number, wx: number, h: number, wz: number, c: RGB) => {
    const a = cx - wx, b = cx + wx, d = cz - wz, e = cz + wz, t = y0 + h;
    k.poly([[a, y0, e], [b, y0, e], [b, t, e], [a, t, e]], c, S.plain); k.poly([[b, y0, d], [a, y0, d], [a, t, d], [b, t, d]], c, S.plain);
    k.poly([[b, y0, e], [b, y0, d], [b, t, d], [b, t, e]], c, S.plain); k.poly([[a, y0, d], [a, y0, e], [a, t, e], [a, t, d]], c, S.plain);
  };
  const w: RGB = [112, 92, 74], ins: RGB = [214, 220, 224], xfm: RGB = [138, 144, 150];
  if (kind === 'tower') {
    box(x - 1.6, y, z, 0.18, 17, 0.18, w); box(x + 1.6, y, z, 0.18, 17, 0.18, w); box(x, y + 14.5, z, 4, 0.3, 0.15, w);
    for (const ox of [-3.2, 0, 3.2]) box(x + ox, y + 14.8, z, 0.09, 0.28, 0.09, ins);
  } else {
    box(x, y, z, 0.14, 10, 0.14, w); box(x, y + 9, z, 1.2, 0.16, 0.08, w);
    for (const ox of [-1.0, 0, 1.0]) box(x + ox, y + 9.16, z, 0.06, 0.18, 0.06, ins);
    if ((Math.abs(Math.round(x * 7 + z * 13)) % 4) === 0) box(x + 0.34, y + 7.4, z, 0.22, 0.85, 0.22, xfm);
  }
}

/** Sagging overhead power line between two poles/towers. */
function wireSag(k: Mesher, ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number) {
  const c: RGB = [48, 50, 54], segs = 4, w = 0.03;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const s0 = -sag * 4 * t0 * (1 - t0), s1 = -sag * 4 * t1 * (1 - t1);
    const x0 = ax + (bx - ax) * t0, y0 = ay + (by - ay) * t0 + s0, z0 = az + (bz - az) * t0;
    const x1 = ax + (bx - ax) * t1, y1 = ay + (by - ay) * t1 + s1, z1 = az + (bz - az) * t1;
    k.poly([[x0, y0 - w, z0], [x1, y1 - w, z1], [x1, y1 + w, z1], [x0, y0 + w, z0]], c, S.plain);
  }
}

const ATLAS = { w: 2048, h: 2048, cw: 512, ch: 64 }; // 127 unique street-name slots (prevents blank grey overflow)

/** Street-name signs at intersections, about 1.5 times real size so they can be read on a phone. Names are from OSM; the exact corner is inferred. */
export class SignLayer implements Layer {
  readonly name = 'signs';
  private cv = document.createElement('canvas');
  private cx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private mat: THREE.MeshLambertMaterial;
  private slots = new Map<string, { s: number; refs: number }>();
  private names = new Map<string, string[]>();
  private m = new Map<string, THREE.Mesh>();

  constructor(private scene: THREE.Scene, private world: World, aniso: number) {
    this.cv.width = ATLAS.w; this.cv.height = ATLAS.h;
    this.cx = this.cv.getContext('2d')!;
    this.cx.fillStyle = '#9aa0a6'; this.cx.fillRect(0, 0, ATLAS.w, ATLAS.h);
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = Math.max(4, aniso);
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, emissiveMap: this.tex, emissive: 0x626262 });
  }

  /** Atlas cell for a name. Cells are reference counted so a name is never overwritten while visible. */
  private slot(text: string): number {
    let e = this.slots.get(text);
    if (!e) {
      let s = this.slots.size + 1; // cell 0 stays grey for posts
      if (s > 127) {
        const old = [...this.slots].find(([, v]) => v.refs === 0);
        if (!old) return 0;
        this.slots.delete(old[0]);
        s = old[1].s;
      }
      e = { s, refs: 0 };
      this.slots.set(text, e);
      const x = (s % 4) * ATLAS.cw, y = ((s / 4) | 0) * ATLAS.ch, c = this.cx;
      c.fillStyle = '#0c623d'; c.fillRect(x, y, ATLAS.cw, ATLAS.ch);
      c.strokeStyle = '#f7f7f2'; c.lineWidth = 4; c.strokeRect(x + 4, y + 4, ATLAS.cw - 8, ATLAS.ch - 8);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let px = 50;
      do { c.font = `700 ${px}px "Arial Narrow", Arial, sans-serif`; px -= 2; } while (c.measureText(text).width > ATLAS.cw - 34 && px > 18);
      c.fillText(text, x + ATLAS.cw / 2, y + ATLAS.ch / 2 + 2);
      this.tex.needsUpdate = true;
    }
    e.refs++;
    return e.s;
  }

  load(u: Unit) {
    if (u.kind !== 'tile' || !u.js.s.length) return;
    const P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], uv: number[]) => {
      const s = P.length / 3;
      P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) N.push(...n);
      T.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); I.push(s, s + 1, s + 2, s, s + 2, s + 3);
    };
    const grey = [0.01, 0.975, 0.04, 0.992]; // strictly inside cell 0 (galvanized silver-gray)
    this.names.set(u.key, u.js.s.flatMap((s: any) => s.n.map((q: any) => q[0])));
    for (const s of u.js.s) {
      const [x, z] = s.p, y = this.world.ground(x, z), w = 0.035;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tx = az, tz = -ax;
        quad([x + (ax - tx) * w, y, z + (az - tz) * w], [x + (ax + tx) * w, y, z + (az + tz) * w], [x + (ax + tx) * w, y + 3.46, z + (az + tz) * w], [x + (ax - tx) * w, y + 3.46, z + (az - tz) * w], [ax, 0, az], grey);
      }
      const ARTERIAL = /\b(MAIN|BRIDGE|SHILLING|FISHER|BROADWAY|JUDICIAL|RICH|WALKER|ALICE|MERIDIAN|HARMONY|LYNN|SPRUCE|UNIVERSITY)\b/i;
      let mastBuilt = false;
      s.n.forEach(([text, a]: [string, number], i: number) => {
        const k = this.slot(text), u0 = ((k % 4) * ATLAS.cw + 2) / ATLAS.w, u1 = u0 + (ATLAS.cw - 4) / ATLAS.w, v1 = 1 - (((k / 4) | 0) * ATLAS.ch + 1) / ATLAS.h, v0 = v1 - (ATLAS.ch - 2) / ATLAS.h;
        const dx = Math.cos(a), dz = Math.sin(a), L = 1.04, y0 = y + 2.74 + i * 0.32, h = 0.295;
        for (const q of [1, -1]) { // both faces read left to right
          const X = dx * q, Z = dz * q, nx = -Z, nz = X, o = 0.012;
          quad([x - X * L + nx * o, y0, z - Z * L + nz * o], [x + X * L + nx * o, y0, z + Z * L + nz * o], [x + X * L + nx * o, y0 + h, z + Z * L + nz * o], [x - X * L + nx * o, y0 + h, z - Z * L + nz * o], [nx, 0, nz], [u0, v0, u1, v1]);
        }
        // Overhead arterial mast-arm street blade for major Blackfoot corridors (zero extra draw calls)
        if (!mastBuilt && ARTERIAL.test(text)) {
          mastBuilt = true;
          const ax = -dz, az = dx; // perpendicular arm out over the roadway
          const armL = 3.8, mh = 5.45, mw = 0.045;
          // Extend galvanized mast post up to 5.75 m + horizontal cantilever bar
          for (const [px, pz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const tx = pz, tz = -px;
            quad([x + (px - tx) * mw, y + 3.42, z + (pz - tz) * mw], [x + (px + tx) * mw, y + 3.42, z + (pz + tz) * mw], [x + (px + tx) * mw, y + mh + 0.32, z + (pz + tz) * mw], [x + (px - tx) * mw, y + mh + 0.32, z + (pz - tz) * mw], [px, 0, pz], grey);
          }
          quad([x, y + mh + 0.16, z], [x + ax * armL, y + mh + 0.16, z + az * armL], [x + ax * armL, y + mh + 0.28, z + az * armL], [x, y + mh + 0.28, z], [-az, 0, ax], grey);
          quad([x + ax * armL, y + mh + 0.16, z + az * armL], [x, y + mh + 0.16, z], [x, y + mh + 0.28, z], [x + ax * armL, y + mh + 0.28, z + az * armL], [az, 0, -ax], grey);
          // Wide overhead arterial street-name blade (2.64 m x 0.42 m) readable from far down the block
          const mx = x + ax * (armL * 0.62), mz = z + az * (armL * 0.62), mL = 1.32, bh = 0.42, by0 = y + mh - 0.14;
          for (const q of [1, -1]) {
            const X = ax * q, Z = az * q, nx = -Z, nz = X, o = 0.018;
            quad([mx - X * mL + nx * o, by0, mz - Z * mL + nz * o], [mx + X * mL + nx * o, by0, mz + Z * mL + nz * o], [mx + X * mL + nx * o, by0 + bh, mz + Z * mL + nz * o], [mx - X * mL + nx * o, by0 + bh, mz - Z * mL + nz * o], [nx, 0, nz], [u0, v0, u1, v1]);
          }
        }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
    const m = new THREE.Mesh(g, this.mat);
    m.userData.c = [u.ox + 125, u.oz + 125];
    this.m.set(u.key, m);
    this.scene.add(m);
  }
  unload(u: Unit) {
    const m = this.m.get(u.key);
    if (!m) return;
    this.scene.remove(m); m.geometry.dispose(); this.m.delete(u.key);
    for (const n of this.names.get(u.key) ?? []) { const e = this.slots.get(n); if (e && e.refs) e.refs--; }
    this.names.delete(u.key);
  }
  update(f: Frame) {
    const c = f.camera.position;
    for (const m of this.m.values()) m.visible = Math.hypot(m.userData.c[0] - c.x, m.userData.c[1] - c.z, c.y - f.focus.y) < f.spec.signRange + 170;
  }
  dispose() { for (const m of this.m.values()) { this.scene.remove(m); m.geometry.dispose(); } this.m.clear(); this.mat.dispose(); this.tex.dispose(); }
}

/** River, ponds and lakes from OSM outlines; levels from lidar. */
export class WaterLayer implements Layer {
  readonly name = 'water';
  private mat = waterMaterial();
  private bankMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  private m: THREE.Mesh[] = [];
  constructor(private scene: THREE.Scene) {}
  load(u: Unit) {
    if (u.kind !== 'chunk' || !u.buf.widx.length) return;
    const g = new THREE.BufferGeometry(), idx: Uint32Array = u.buf.widx.slice(), p: Float32Array = u.buf.wpos;
    for (let i = 0; i < idx.length; i += 3) { // face up
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      if ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, this.mat);
    this.m.push(m);
    this.scene.add(m);

    // Extract true OSM/lidar shoreline boundary edges and add a subtle sloped sand/cobble riparian bank collar.
    // Key by quantized XZ coordinates so shared internal grid seams cancel out (cnt >= 2), leaving only true outer shorelines.
    const ptKey = (vi: number) => `${Math.round(p[vi * 3] * 4)},${Math.round(p[vi * 3 + 2] * 4)}`;
    const edgeCount = new Map<string, [number, number, number]>();
    for (let i = 0; i < idx.length; i += 3) {
      const tri = [idx[i], idx[i + 1], idx[i + 2]];
      for (let e = 0; e < 3; e++) {
        const a = tri[e], b = tri[(e + 1) % 3];
        const ka = ptKey(a), kb = ptKey(b);
        if (ka === kb) continue;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const prev = edgeCount.get(key);
        if (prev) prev[2]++; else edgeCount.set(key, [a, b, 1]);
      }
    }
    const bp: number[] = [], bc: number[] = [], bi: number[] = [];
    for (const [a, b, cnt] of edgeCount.values()) {
      if (cnt !== 1) continue;
      const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
      const bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 3.8 || L > 120) continue;
      // Outward shoreline normal (perpendicular to boundary edge)
      const nx = dz / L, nz = -dx / L;
      const w = 2.6;
      const s = bp.length / 3;
      // Inner wet gravel edge slightly below waterline, outer warm sand/cobble bank slightly above
      bp.push(
        ax - nx * 0.25, ay - 0.08, az - nz * 0.25,
        bx - nx * 0.25, by - 0.08, bz - nz * 0.25,
        bx + nx * w, by + 0.32, bz + nz * w,
        ax + nx * w, ay + 0.32, az + nz * w,
      );
      // Warm sandy cobble (#c7bba5) fading from darker wet river stone (#8c8374)
      bc.push(
        0.26, 0.23, 0.18,
        0.26, 0.23, 0.18,
        0.54, 0.48, 0.37,
        0.54, 0.48, 0.37,
      );
      bi.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    if (bp.length) {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
      bg.setIndex(bi);
      bg.computeVertexNormals();
      const bm = new THREE.Mesh(bg, this.bankMat);
      bm.receiveShadow = true;
      this.m.push(bm);
      this.scene.add(bm);
    }
  }
  unload(_: Unit) {}
  update(_: Frame) {}
  dispose() { for (const m of this.m) { this.scene.remove(m); m.geometry.dispose(); } this.m = []; this.mat.dispose(); this.bankMat.dispose(); }
}

/** Bridge decks at lidar height. Always loaded, because the river splits the city. */
export class BridgeLayer implements Layer {
  readonly name = 'bridges';
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private m: THREE.Mesh[] = [];
  constructor(private scene: THREE.Scene) {}
  load(u: Unit) {
    if (u.kind !== 'chunk' || !u.buf.bidx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(u.buf.bpos, 3));
    const c = new Float32Array(u.buf.bcol.length);
    for (let i = 0; i < c.length; i++) c[i] = (u.buf.bcol[i] / 255) ** 2.2;
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setIndex(new THREE.BufferAttribute(u.buf.bidx, 1));
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    g.dispose();
    const m = new THREE.Mesh(f, this.mat);
    m.castShadow = m.receiveShadow = true;
    this.m.push(m);
    this.scene.add(m);
  }
  unload(_: Unit) {}
  update(_: Frame) {}
  dispose() { for (const m of this.m) { this.scene.remove(m); m.geometry.dispose(); } this.m = []; this.mat.dispose(); }
}
