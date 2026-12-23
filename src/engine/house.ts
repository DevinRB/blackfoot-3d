/**
 * Turns one building record into geometry.
 * From data: outline, position, heights, roof planes, roof colour, street side, garage-door position (where found).
 * From photos (data/photo-details.json, see docs/PHOTOS.md): colours, finish, and every opening on the fronts listed there.
 * Guessed from the building ID (always the same guess): wall finish and colour, windows, front door, covered porch, chimney, trim.
 */
import { ShapeUtils, Vector2 } from 'three';
import { WALLS } from '../config';
import type { Building } from '../layers/types';
import { FINISH, normalOf, type Item } from '../photos';
import type { Mesher } from './mesher';
import { hash, rng } from './rng';
import { S } from './surfaces';

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const WHITE: RGB = [248, 246, 240];
const CONCRETE: RGB = [184, 180, 172];
const LAMP_WARM: RGB = [254, 214, 131]; // odd blue bit (131) triggers dusk porch sconce glow in buildingMaterial
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k].map((v) => Math.min(255, v)) as RGB;

/** A roof part in its own frame: u along the ridge, v across it. */
interface Part { cx: number; cz: number; ux: number; uz: number; hu: number; hv: number; t: number; eave: number; ridge: number; o: number }

function toPart(p: number[], ang: number, overhang: number): Part {
  let [cx, cz, hu, hv, t, eave, ridge] = p;
  let a = ang;
  const swap = () => { [hu, hv] = [hv, hu]; a += Math.PI / 2; };
  if (t === 2) { swap(); t = 1; } else if (t === 3 && hu < hv) swap();
  else if (t === 5) { swap(); t = 4; [eave, ridge] = [ridge, eave]; }
  return { cx, cz, ux: Math.cos(a), uz: Math.sin(a), hu, hv, t, eave, ridge, o: Math.min(overhang, hu * 0.25, hv * 0.25) };
}
/** Roof surface height at (u, v) of a part. */
function roofAt(p: Part, u: number, v: number): number {
  const d = p.ridge - p.eave;
  switch (p.t) {
    case 1: return p.ridge - (d * Math.abs(v)) / p.hv;
    case 3: return p.ridge - (d * Math.min(p.hv, Math.max(Math.abs(v), Math.abs(u) - (p.hu - p.hv)))) / p.hv;
    case 4: return p.eave + (d * (v + p.hv)) / (2 * p.hv);
    default: return p.eave;
  }
}
const inside = (p: Part, x: number, z: number, m: number) => {
  const dx = x - p.cx, dz = z - p.cz, u = dx * p.ux + dz * p.uz, v = -dx * p.uz + dz * p.ux;
  return Math.abs(u) < p.hu - p.o + m && Math.abs(v) < p.hv - p.o + m ? roofAt(p, u, v) : -1;
};

/** Changes a handmade model asks for. `front`: outward normals of walls that get a handmade facade, so no guessed openings there. */
export interface HouseOpts { front?: [number, number][]; bare?: boolean; wall?: number; colour?: string; overhang?: number }

/** A side of the building as seen from outside. Photo positions count from its left end. */
export interface Side { facing: number; width: number; eave: number; mid: [number, number]; /** Foot of the wall, x metres from the left end. */ foot: (x: number) => [number, number] }

/** Returns the sides, so that tools and tests can tell what a photo of each side can hold. */
export function buildHouse(m: Mesher, b: Building, ox: number, oz: number, base: number, opt: HouseOpts = {}): Side[] {
  const r = rng(hash(b.id)), lamp = rng(hash(b.id + ' lamp'));
  const Y = b.y - base;
  const bottom = b.ymin - base - 0.4;
  const big = b.use === 'large';
  const roofLum = (b.rgb[0] + b.rgb[1] + b.rgb[2]) / 3;
  const metalShed = b.kind === 'hangar' || (big && b.area > 250 && r() < 0.45) || (b.use === 'garage' && roofLum > 165);
  let wall: number = S.siding, wc: RGB;
  if (metalShed) { wall = S.ribbed; wc = hex(WALLS.metal[(r() * WALLS.metal.length) | 0]); }
  else if (big) { const k = r(); wall = k < 0.4 ? S.brick : k < 0.75 ? S.block : S.stucco; wc = hex(wall === S.brick ? WALLS.brick[(r() * 5) | 0] : WALLS.large[(r() * WALLS.large.length) | 0]); }
  else {
    const k = r();
    wall = k < 0.16 ? S.brick : k < 0.26 ? S.stucco : k < 0.38 ? S.batten : S.siding;
    wc = hex(wall === S.brick ? WALLS.brick[(r() * 5) | 0] : WALLS.siding[(r() * WALLS.siding.length) | 0]);
    if (b.use === 'shed' && r() < 0.35) { wall = S.batten; wc = [150, 118, 86]; }
  }
  if (b.wall) {
    wc = hex(b.wall);
    const red = wc[0] - wc[2] > 38 && wc[0] < 190 && wc[0] - wc[1] > 18;
    if (red && !metalShed) wall = S.brick; else if (wall === S.brick) wall = S.stucco;
  }
  if (opt.wall !== undefined) wall = opt.wall;
  if (opt.colour) wc = hex(opt.colour);
  const D = b.detail, seen = D?.fronts?.map((f) => normalOf(f.facing)) ?? [];
  if (D?.finish && opt.wall === undefined) wall = FINISH[D.finish];
  const handmade = (nx: number, nz: number) => opt.bare || [...(opt.front ?? []), ...seen].some(([x, z]) => x * nx + z * nz > 0.93);
  const trimG = hex(WALLS.trim[(r() * WALLS.trim.length) | 0]), trim = D?.trim ? hex(D.trim) : trimG;
  const doorG = hex(WALLS.door[(r() * WALLS.door.length) | 0]), doorC = D?.door ? hex(D.door) : doorG;
  const shutters = !big && r() < 0.34, wainscot = !big && b.use === 'house' && wall !== S.brick && r() < 0.42;
  const stone = hex(WALLS.brick[(r() * 5) | 0]);

  if (!b.parts?.length) { extrude(m, b, ox, oz, Y, bottom, wall, wc, handmade); return []; }
  const over = opt.overhang ?? (b.use === 'house' ? 0.55 : b.use === 'garage' ? 0.30 : b.use === 'shed' ? 0.28 : big ? 0.05 : 0.14);
  const P = b.parts.map((p) => {
    const pt = toPart(p, b.ang, p[4] === 0 && big ? 0 : over);
    if (b.use === 'shed' && b.area < 65 && pt.t === 0 && pt.hu > 0.9 && pt.hv > 0.9) {
      pt.t = 1;
      pt.ridge = pt.eave + Math.min(0.85, Math.min(pt.hu, pt.hv) * 0.38);
    }
    return pt;
  });
  const flatBig = big && P.every((p) => p.t === 0);
  const roofLayer = P[0].t === 0 && big ? S.membrane : roofLum > 172 || metalShed ? S.ribbed : S.shingle;
  const rc = b.rgb.map((v) => Math.min(238, v * (roofLayer === S.shingle ? 1.10 : 1.02) + 6)) as RGB;

  let doorDone = !b.front || b.use !== 'house';
  let shedDoor = false, bigDoor = false;
  let garageDone = !(b.door || b.use === 'garage');
  let chimneyDone = false;
  const walls: { p: Part; x0: number; z0: number; x1: number; z1: number; nx: number; nz: number; L: number; top: number; gable: boolean; f: number }[] = [];

  P.forEach((p, i) => {
    const X = (u: number, v: number) => p.cx + u * p.ux - v * p.uz - ox;
    const Z = (u: number, v: number) => p.cz + u * p.uz + v * p.ux - oz;
    const iu = p.hu - p.o, iv = p.hv - p.o;
    const lift = P.length > 1 ? i * 0.012 : 0;
    // ---- walls ----
    const sides: [number, number, number, number, number, number, boolean][] = [
      [-iu, iv, iu, iv, 0, 1, false], [iu, -iv, -iu, -iv, 0, -1, false],
      [iu, iv, iu, -iv, 1, 0, p.t === 1 || p.t === 4], [-iu, -iv, -iu, iv, -1, 0, p.t === 1 || p.t === 4],
    ];
    for (const [u0, v0, u1, v1, nu, nv, slant] of sides) {
      const nx = nu * p.ux - nv * p.uz, nz = nu * p.uz + nv * p.ux;
      const L = Math.hypot(u1 - u0, v1 - v0);
      const h0 = roofAt(p, u0, v0) - 0.05, h1 = roofAt(p, u1, v1) - 0.05;
      const hidden = P.some((q, j) => j !== i && [0.03, 0.5, 0.97].every((t) => {
        const u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t;
        const top = inside(q, X(u, v) + ox, Z(u, v) + oz, j < i ? 0.02 : -0.02);
        return top > roofAt(p, u, v) - 0.2;
      }));
      if (hidden) continue;
      const par = flatBig ? 0.7 : 0;
      const pts = [
        [X(u0, v0), bottom, Z(u0, v0), 0, bottom - Y], [X(u1, v1), bottom, Z(u1, v1), L, bottom - Y],
        [X(u1, v1), Y + h1 + par, Z(u1, v1), L, h1 + par],
      ];
      if (slant && p.t === 1) pts.push([X(u0, 0), Y + p.ridge - 0.05, Z(u0, 0), L / 2, p.ridge - 0.05]);
      pts.push([X(u0, v0), Y + h0 + par, Z(u0, v0), 0, h0 + par]);
      m.poly(pts, wc, wall);
      if (!big && b.use === 'house') {
        const e = 0.012, x0 = X(u0, v0) + nx * e, z0 = Z(u0, v0) + nz * e, x1 = X(u1, v1) + nx * e, z1 = Z(u1, v1) + nz * e;
        // Concrete foundation skirt
        m.poly([[x0, bottom, z0, 0, 0], [x1, bottom, z1, L, 0], [x1, Y + 0.34, z1, L, 0.5], [x0, Y + 0.34, z0, 0, 0.5]], CONCRETE, S.stucco);
        // Subtle gable-end attic vent on pitched gables
        if (slant && p.t === 1 && p.ridge - p.eave > 1.15 && L > 4.2 && !handmade(nx, nz)) {
          const vw = 0.55, vh = 0.36, vy = Y + p.eave + (p.ridge - p.eave) * 0.48;
          const mx = (X(u0, v0) + X(u1, v1)) * 0.5 + nx * 0.03, mz = (Z(u0, v0) + Z(u1, v1)) * 0.5 + nz * 0.03;
          const tx = (X(u1, v1) - X(u0, v0)) / L, tz = (Z(u1, v1) - Z(u0, v0)) / L;
          m.poly([[mx - tx * vw * 0.5, vy, mz - tz * vw * 0.5], [mx + tx * vw * 0.5, vy, mz + tz * vw * 0.5], [mx + tx * vw * 0.5, vy + vh, mz + tz * vw * 0.5], [mx - tx * vw * 0.5, vy + vh, mz - tz * vw * 0.5]], mul(trim, 0.78), S.batten);
        }
        if (wall !== S.brick && wall !== S.stucco) for (const s of [0, 1]) { // corner boards
          const a = s ? L - 0.12 : 0, cb = a + 0.12, w = (t: number) => [X(u0, v0) + ((X(u1, v1) - X(u0, v0)) * t) / L + nx * 0.02, Z(u0, v0) + ((Z(u1, v1) - Z(u0, v0)) * t) / L + nz * 0.02];
          const [ax, az] = w(a), [bx, bz] = w(cb), hh = Y + (s ? h1 : h0);
          m.poly([[ax, Y + 0.34, az], [bx, Y + 0.34, bz], [bx, hh, bz], [ax, hh, az]], trim, S.plain);
        }
      } else if (b.use === 'shed' && wall !== S.brick && wall !== S.stucco && wall !== S.ribbed) {
        for (const s of [0, 1]) {
          const a = s ? L - 0.10 : 0, cb = a + 0.10, w = (t: number) => [X(u0, v0) + ((X(u1, v1) - X(u0, v0)) * t) / L + nx * 0.02, Z(u0, v0) + ((Z(u1, v1) - Z(u0, v0)) * t) / L + nz * 0.02];
          const [ax, az] = w(a), [bx, bz] = w(cb), hh = Y + (s ? h1 : h0);
          m.poly([[ax, bottom + 0.35, az], [bx, bottom + 0.35, bz], [bx, hh, bz], [ax, hh, az]], trim, S.plain);
        }
      }
      walls.push({ p, x0: X(u0, v0), z0: Z(u0, v0), x1: X(u1, v1), z1: Z(u1, v1), nx, nz, L, top: Math.min(h0, h1), gable: slant,
        f: b.front ? nx * b.front[0] + nz * b.front[1] : 0 });
    }
    // ---- roof ----
    const th = big ? 0.12 : 0.19;
    const R = (u: number, v: number, dy = 0): number[] => [X(u, v), Y + roofAt(p, u, v) + lift + dy, Z(u, v)];
    const slab = (q: [number, number][]) => {
      const up = q.map(([u, v]) => { const c = R(u, v); const s = p.t === 3 && Math.abs(Math.abs(u) - p.hu) < 0.01 ? v : u; return [...c, s, Math.hypot(p.hv, p.ridge - p.eave) * (1 - Math.abs(v) / p.hv)]; });
      m.poly(up, rc, roofLayer);
      if (!big || p.t) m.poly(q.map(([u, v]) => R(u, v, -th)).reverse(), mul(trim, 0.88), S.plain);
    };
    const fascia = (u0: number, v0: number, u1: number, v1: number) =>
      m.poly([R(u1, v1, -th), R(u0, v0, -th), R(u0, v0), R(u1, v1)], roofLayer === S.ribbed ? mul(rc, 0.85) : trim, S.plain);
    const { hu, hv } = p;
    if (p.t === 1) {
      slab([[-hu, 0], [-hu, hv], [hu, hv], [hu, 0]]);
      slab([[hu, 0], [hu, -hv], [-hu, -hv], [-hu, 0]]);
      fascia(hu, hv, -hu, hv); fascia(-hu, -hv, hu, -hv);
      fascia(hu, 0, hu, hv); fascia(hu, -hv, hu, 0); fascia(-hu, hv, -hu, 0); fascia(-hu, 0, -hu, -hv);
    } else if (p.t === 3) {
      const k = Math.max(0, hu - hv);
      slab(k > 0.05 ? [[-k, 0], [-hu, hv], [hu, hv], [k, 0]] : [[0, 0], [-hu, hv], [hu, hv]]);
      slab(k > 0.05 ? [[k, 0], [hu, -hv], [-hu, -hv], [-k, 0]] : [[0, 0], [hu, -hv], [-hu, -hv]]);
      slab([[k, 0], [hu, hv], [hu, -hv]]);
      slab([[-k, 0], [-hu, -hv], [-hu, hv]]);
      fascia(hu, hv, -hu, hv); fascia(-hu, -hv, hu, -hv); fascia(hu, -hv, hu, hv); fascia(-hu, hv, -hu, -hv);
    } else {
      const q: [number, number][] = [[-hu, -hv], [-hu, hv], [hu, hv], [hu, -hv]];
      const up = q.map(([u, v]) => [...R(u, v, flatBig ? -0.05 : 0), u, v]);
      m.poly(up, rc, roofLayer);
      if (!flatBig) {
        if (!big) m.poly(q.map(([u, v]) => R(u, v, -th)).reverse(), mul(trim, 0.88), S.plain);
        fascia(hu, hv, -hu, hv); fascia(-hu, -hv, hu, -hv); fascia(hu, -hv, hu, hv); fascia(-hu, hv, -hu, -hv);
      } else {
        for (const [u0, v0, u1, v1] of [[-iu, iv, iu, iv], [iu, -iv, -iu, -iv], [iu, iv, iu, -iv], [-iu, -iv, -iu, iv]]) {
          const nn = Math.hypot(u1 - u0, v1 - v0), du = (-(v1 - v0) / nn) * 0.25, dv = ((u1 - u0) / nn) * 0.25, y = Y + p.eave;
          const s = Math.sign(-du * (u0 + u1) - dv * (v0 + v1)) || 1;
          const A = (u: number, v: number, h: number) => [X(u, v), y + h, Z(u, v)];
          const du2 = du * s, dv2 = dv * s;
          m.poly([A(u1 + du2, v1 + dv2, -0.05), A(u0 + du2, v0 + dv2, -0.05), A(u0 + du2, v0 + dv2, 0.65), A(u1 + du2, v1 + dv2, 0.65)], mul(wc, 0.88), S.stucco);
          m.poly([A(u0, v0, 0.65), A(u1, v1, 0.65), A(u1 + du2, v1 + dv2, 0.65), A(u0 + du2, v0 + dv2, 0.65)], mul(wc, 0.72), S.plain);
        }
        // Lean commercial rooftop HVAC units & skylight hatches so flat strip roofs don't read as blank rectangles
        if (!opt.bare && hu > 6.0 && hv > 4.5) {
          const yRoof = Y + p.eave - 0.05;
          const nHvac = hu * hv > 180 ? 2 : 1;
          for (let hIdx = 0; hIdx < nHvac; hIdx++) {
            const uu = (nHvac === 1 ? (r() - 0.5) * 0.35 : (hIdx === 0 ? -0.42 : 0.42)) * (hu - 2.4);
            const vv = ((hIdx % 2 ? 0.24 : -0.24) + (r() - 0.5) * 0.16) * (hv - 2.0);
            const hw = 0.95 + r() * 0.45, hd = 0.72 + r() * 0.35, hh = 0.85 + r() * 0.35;
            partBox(m, X, Z, uu - hw, uu + hw, vv - hd, vv + hd, yRoof, yRoof + hh, [178, 182, 186], S.ribbed);
            const yTop = yRoof + hh + 0.02;
            m.poly([[X(uu - hw * 0.72, vv - hd * 0.72), yTop, Z(uu - hw * 0.72, vv - hd * 0.72)], [X(uu - hw * 0.72, vv + hd * 0.72), yTop, Z(uu - hw * 0.72, vv + hd * 0.72)], [X(uu + hw * 0.72, vv + hd * 0.72), yTop, Z(uu + hw * 0.72, vv + hd * 0.72)], [X(uu + hw * 0.72, vv - hd * 0.72), yTop, Z(uu + hw * 0.72, vv - hd * 0.72)]], [102, 108, 114], S.plain);
          }
          if (hu > 11.0 && hv > 7.5) {
            const su = (r() - 0.5) * (hu - 4.5) * 0.45, sv = (r() > 0.5 ? 0.4 : -0.4) * (hv - 2.5);
            partBox(m, X, Z, su - 1.15, su + 1.15, sv - 0.72, sv + 0.72, yRoof, yRoof + 0.26, [196, 208, 218], S.plain);
          }
        }
      }
    }

    // ---- chimney & small roof vent on pitched houses ----
    if (!chimneyDone && b.use === 'house' && (p.t === 1 || p.t === 3) && hu > 3.2 && hv > 2.4 && !opt.bare) {
      if (r() < 0.48) {
        const cu = (r() - 0.5) * hu * 0.7, cv = (r() > 0.5 ? 1 : -1) * Math.min(hv * 0.32, 1.1);
        const yBase = Y + roofAt(p, cu, cv) - 0.25, yTop = Y + p.ridge + 0.68;
        const chC = r() < 0.7 ? stone : ([96, 98, 102] as RGB);
        const chLayer = r() < 0.7 ? S.brick : S.stucco;
        partBox(m, X, Z, cu - 0.34, cu + 0.34, cv - 0.34, cv + 0.34, yBase, yTop, chC, chLayer);
        partBox(m, X, Z, cu - 0.38, cu + 0.38, cv - 0.38, cv + 0.38, yTop, yTop + 0.08, CONCRETE, S.plain);
        chimneyDone = true;
      } else if (r() < 0.5) {
        // Small plumbing/attic roof vent pipe
        const vu = (r() - 0.5) * hu * 0.6, vv = (r() > 0.5 ? 1 : -1) * Math.min(hv * 0.38, 1.4);
        const yBase = Y + roofAt(p, vu, vv) - 0.12;
        partBox(m, X, Z, vu - 0.09, vu + 0.09, vv - 0.09, vv + 0.09, yBase, yBase + 0.45, [92, 95, 98], S.plain);
        chimneyDone = true;
      }
    }
  });

  // ---- openings ----
  const quad = (w: (typeof walls)[0], a: number, wd: number, y0: number, h: number, off: number, c: RGB, layer: number) => {
    const at = (t: number) => [w.x0 + ((w.x1 - w.x0) * t) / w.L + w.nx * off, w.z0 + ((w.z1 - w.z0) * t) / w.L + w.nz * off];
    const [ax, az] = at(a), [bx, bz] = at(a + wd);
    if (layer === S.window || layer === S.picture || layer === S.door || layer === S.shop) c = [c[0], c[1], (c[2] & 254) | (lamp() < 0.60 ? 1 : 0)];
    m.poly([[ax, Y + y0, az, 0, 0], [bx, Y + y0, bz, 1, 0], [bx, Y + y0 + h, bz, 1, 1], [ax, Y + y0 + h, az, 0, 1]], c, layer);
  };
  /** 3D protruding sill + crisp outer trim surround for front windows. */
  const windowFrame = (w: (typeof walls)[0], a: number, wd: number, y0: number, h: number) => {
    quad(w, a - 0.07, wd + 0.14, y0 - 0.05, h + 0.12, 0.026, trim, S.plain);
    wallBox(m, w, a - 0.10, a + wd + 0.10, 0.01, 0.10, Y + y0 - 0.07, Y + y0 - 0.01, mul(trim, 0.94));
  };
  /** Stretches of a wall not covered by another part of the building. */
  const free = (w: (typeof walls)[0]) => {
    const out: [number, number][] = [];
    let s = -1;
    for (let t = 0.25; t <= w.L + 0.01; t += 0.25) {
      const x = w.x0 + ((w.x1 - w.x0) * t) / w.L + w.nx * 0.25 + ox, z = w.z0 + ((w.z1 - w.z0) * t) / w.L + w.nz * 0.25 + oz;
      const ok = t < w.L - 0.2 && !P.some((q) => q !== w.p && inside(q, x, z, 0.1) > 1.2);
      if (ok && s < 0) s = t;
      if (!ok && s >= 0) { if (t - s > 1) out.push([s, t - 0.25]); s = -1; }
    }
    if (s >= 0 && w.L - s > 1.25) out.push([s, w.L - 0.25]);
    return out;
  };
  walls.sort((a, c) => c.f * 100 + c.L - a.f * 100 - a.L);
  if (b.door && b.use === 'house') {
    let best: (typeof walls)[0] | undefined, bd = 3.2, bt = 0;
    for (const w of walls) {
      if (w.f < 0.6 || w.top < 2 || handmade(w.nx, w.nz)) continue;
      const dx = b.door[0] - ox - w.x0, dz = b.door[1] - oz - w.z0;
      const t = (dx * (w.x1 - w.x0) + dz * (w.z1 - w.z0)) / w.L, d = Math.abs(dx * w.nx + dz * w.nz) + Math.max(0, -t, t - w.L);
      if (d < bd) { bd = d; best = w; bt = t; }
    }
    if (best) {
      const g = free(best).find(([a, c]) => bt > a - 1.5 && bt < c + 1.5);
      if (g) {
        const wd = Math.min(b.door[2], g[1] - g[0] - 0.3);
        if (wd > 2.1) {
          const a = Math.min(Math.max(bt - wd / 2, g[0] + 0.15), g[1] - wd - 0.15);
          quad(best, a - 0.13, wd + 0.26, 0.02, 2.34, 0.024, trim, S.plain);
          quad(best, a, wd, 0.02, 2.2, 0.045, mul(WHITE, 0.98), S.garage);
          (best as any).used = [[a - 0.3, a + wd + 0.3]];
        }
      }
    }
    garageDone = true;
  }
  for (const w of walls) {
    const used: [number, number][] = (w as any).used ?? [];
    const isFront = w.f > 0.7;
    if (w.top < 1.75 || handmade(w.nx, w.nz)) continue;
    for (const [a, c] of free(w)) {
      const len = c - a;
      const clear = (s: number, e: number) => !used.some(([x, y]) => s < y && e > x);
      if (!garageDone && b.use === 'garage' && len > 2.6 && (w.gable || w.L > 5)) {
        const wd = len > 5.4 ? 4.9 : 2.6, s = a + (len - wd) / 2;
        quad(w, s - 0.1, wd + 0.2, 0.02, Math.min(2.3, w.top - 0.1), 0.024, trim, S.plain);
        quad(w, s, wd, 0.02, Math.min(2.2, w.top - 0.15), 0.045, mul(WHITE, 0.96), S.garage);
        used.push([s - 0.3, s + wd + 0.3]);
        garageDone = true;
      }
      if (!doorDone && isFront && len > 1.6) {
        let s = a + len * (0.3 + 0.4 * r()) - 0.5;
        if (!clear(s - 0.2, s + 1.2)) s = used[0][0] - 1.6 > a ? used[0][0] - 1.6 : used[0][1] + 0.5;
        if (s > a && s + 1 < c && clear(s, s + 1)) {
          quad(w, s - 0.13, 1.22, 0.3, 2.22, 0.024, trim, S.plain);
          quad(w, s, 0.96, 0.32, 2.08, 0.045, doorC, S.door);
          // Warm porch sconce light next to the front door (glows at dusk).
          const lx = s + 1.16 < c ? s + 1.16 : s - 0.22;
          wallBox(m, w, lx - 0.06, lx + 0.06, 0.02, 0.13, Y + 1.88, Y + 2.04, LAMP_WARM);
          // 2-step concrete stoop + covered front porch / entry portico when wall height allows
          const pw = Math.min(len - 0.3, Math.max(2.0, Math.min(3.4, len * 0.42)));
          const pa = Math.max(a + 0.1, Math.min(c - pw - 0.1, s + 0.48 - pw / 2));
          stoop(m, w, pa, pw, 1.35, Y, bottom, 0.32);
          if (w.top > 2.55) {
            porch(m, w, pa, pw, 1.35, Y, 0.32, Math.min(w.top - 0.04, 2.68), trim, rc, roofLayer);
          }
          used.push([pa - 0.25, pa + pw + 0.25]);
          doorDone = true;
        }
      }
      if (wainscot && isFront) for (const [s, e] of gaps(a, c, used)) {
        const at = (t: number, o: number) => [w.x0 + ((w.x1 - w.x0) * t) / w.L + w.nx * o, w.z0 + ((w.z1 - w.z0) * t) / w.L + w.nz * o];
        const [ax, az] = at(s, 0.03), [bx, bz] = at(e, 0.03);
        m.poly([[ax, bottom, az, s, 0], [bx, bottom, bz, e, 0], [bx, Y + 0.96, bz, e, 1], [ax, Y + 0.96, az, s, 1]], stone, S.brick);
        // Subtle stone water-table cap ledge
        wallBox(m, w, s, e, 0.01, 0.07, Y + 0.94, Y + 1.00, CONCRETE);
      }
      if (b.use === 'shed') {
        if (!shedDoor && len > 1.3) { quad(w, a + len / 2 - 0.5, 1, 0.05, Math.min(1.8, w.top - 0.1), 0.03, mul(wc, 0.8), S.door); shedDoor = true; }
        continue;
      }
      if (big) {
        const shop = isFront && !metalShed && b.kind !== 'church';
        if (shop && len > 4) {
          const n = Math.max(1, Math.floor(len / 5)), st = len / n;
          for (let i = 0; i < n; i++) quad(w, a + i * st + 0.4, st - 0.8, 0.1, Math.min(2.9, w.top - 0.3), 0.04, WHITE, S.shop);
        } else if (metalShed && len > 7 && (w.gable || isFront) && !bigDoor) {
          const wd = Math.min(b.kind === 'hangar' ? len - 1 : 4.2, len - 1);
          quad(w, a + (len - wd) / 2, wd, 0.02, Math.min(w.top - 0.25, 4.4), 0.04, mul(wc, 0.92), S.garage); bigDoor = true;
        }
        const n = Math.floor(len / 4.5);
        for (let fl = shop ? 1 : 0; fl < Math.floor((w.top + 0.3) / 3.4) && !metalShed; fl++) for (let i = 0; i < n; i++) {
          const s = a + ((i + 0.5) * len) / n - 0.75;
          quad(w, s, 1.5, fl * 3.4 + 1.05, 1.45, 0.04, WHITE, S.window);
        }
        continue;
      }
      const floors = w.top > 4.7 ? 2 : 1, step = isFront ? 3.1 : 3.9, n = Math.max(len > 2 ? 1 : 0, Math.floor(len / step));
      for (let fl = 0; fl < floors; fl++) for (let i = 0; i < n; i++) {
        const large = isFront && fl === 0 && len > 4 && i === ((n / 2) | 0) && b.use === 'house';
        const wd = large ? 2.35 : isFront ? 1.45 : 1.15, h = large ? 1.42 : 1.22, y0 = fl * 2.75 + (large ? 0.98 : 1.14);
        const s = a + ((i + 0.5) * len) / n - wd / 2;
        if (s < a + 0.1 || s + wd > c - 0.1 || y0 + h > w.top - 0.14) continue;
        if (fl === 0 && !clear(s - 0.1, s + wd + 0.1)) continue;
        if (b.use === 'garage' && (i || r() < 0.5)) continue;
        if (isFront && b.use === 'house') windowFrame(w, s, wd, y0, h);
        quad(w, s, wd, y0, h, 0.048, WHITE, large ? S.picture : S.window);
        if (shutters && isFront && !large) for (const k of [s - 0.38, s + wd + 0.06]) quad(w, k, 0.32, y0, h, 0.032, doorC, S.batten);
      }
    }
  }

  // ---- openings measured in photos ----
  const side = (nx: number, nz: number) => {
    const ws = walls.filter((w) => w.nx * nx + w.nz * nz > 0.93).map((w) => ({ w, a: w.x0 * w.nz - w.z0 * w.nx, o: w.x0 * w.nx + w.z0 * w.nz }));
    const left = Math.min(...ws.map((q) => q.a)), right = Math.max(...ws.map((q) => q.a + q.w.L));
    return { ws, left, width: right - left };
  };
  const place = (it: Item, sd: ReturnType<typeof side>) => {
    const mid = sd.left + (it.x[0] + it.x[1]) / 2, hit = sd.ws.filter((q) => mid >= q.a - 0.05 && mid <= q.a + q.w.L + 0.05 && q.w.top > 1.2).sort((p, q) => q.o - p.o)[0];
    if (!hit) return;
    const w = hit.w, a = sd.left + it.x[0] - hit.a, wd = it.x[1] - it.x[0], [y0, y1] = it.y, h = y1 - y0, c = it.c ? hex(it.c) : null;
    if (it.k === 'step') stoop(m, w, a, wd, it.out ?? 1.2, Y, bottom, y1);
    else if (it.k === 'porch') porch(m, w, a, wd, it.out ?? 1.8, Y, y0, y1, c ?? trim, rc, roofLayer);
    else if (it.k === 'panel') quad(w, a, wd, y0, h, 0.025, c ?? trim, FINISH[it.finish ?? 'siding']);
    else if (it.k === 'door' || it.k === 'garage') {
      quad(w, a - 0.12, wd + 0.24, y0, h + 0.12, 0.035, trim, S.plain);
      quad(w, a, wd, y0, h, 0.05, c ?? (it.k === 'door' ? doorC : mul(WHITE, 0.98)), it.k === 'door' ? S.door : S.garage);
    } else {
      quad(w, a, wd, y0, h, 0.05, c ?? WHITE, it.k === 'picture' ? S.picture : it.k === 'shop' ? S.shop : S.window);
      if (it.shutters) for (const k of [a - 0.38, a + wd + 0.06]) quad(w, k, 0.32, y0, h, 0.04, hex(it.shutters), S.batten);
    }
  };
  D?.fronts?.forEach((f, i) => { const sd = side(...seen[i]); if (sd.ws.length) f.items.forEach((it) => place(it, sd)); });

  const sides: Side[] = [];
  for (const w of [...walls].sort((p, q) => q.L - p.L)) {
    const facing = Math.round(((Math.atan2(w.nx, -w.nz) * 180) / Math.PI + 360) % 360);
    if (sides.some((s) => Math.abs(((s.facing - facing + 540) % 360) - 180) < 20)) continue;
    const sd = side(w.nx, w.nz), out = Math.max(...sd.ws.map((q) => q.o)), c = sd.left + sd.width / 2;
    const foot = (x: number): [number, number] => {
      const a = sd.left + x, o = Math.max(...sd.ws.filter((q) => a >= q.a - 0.05 && a <= q.a + q.w.L + 0.05).map((q) => q.o)), k = isFinite(o) ? o : out;
      return [ox + w.nx * k + w.nz * a, oz + w.nz * k - w.nx * a];
    };
    sides.push({ foot, facing, width: sd.width, eave: Math.max(...sd.ws.map((q) => q.w.top)), mid: [ox + w.nx * out + w.nz * c, oz + w.nz * out - w.nx * c] });
  }
  return sides;
}

function gaps(a: number, c: number, used: [number, number][]): [number, number][] {
  let out: [number, number][] = [[a - 0.25, c + 0.25]];
  for (const [x, y] of used) out = out.flatMap(([s, e]) => (y < s || x > e ? [[s, e]] : [[s, x + 0.25], [y - 0.25, e]]) as [number, number][]);
  return out.filter(([s, e]) => e - s > 0.2);
}

/** Axis-aligned box in roof-part (u, v) frame (for chimneys and roof vents). */
function partBox(m: Mesher, X: (u: number, v: number) => number, Z: (u: number, v: number) => number, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, c: RGB, layer: number) {
  const P = (u: number, v: number, y: number) => [X(u, v), y, Z(u, v)];
  m.poly([P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1)], c, layer);
  m.poly([P(u1, v0, y0), P(u0, v0, y0), P(u0, v0, y1), P(u1, v0, y1)], c, layer);
  m.poly([P(u1, v1, y0), P(u1, v0, y0), P(u1, v0, y1), P(u1, v1, y1)], c, layer);
  m.poly([P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1)], c, layer);
  m.poly([P(u0, v0, y1), P(u0, v1, y1), P(u1, v1, y1), P(u1, v0, y1)], mul(c, 0.95), layer);
}

/** Box attached to wall `w` from s..e along the wall, o0..o1 outward, b..t in Y. */
function wallBox(m: Mesher, w: any, s: number, e: number, o0: number, o1: number, b: number, t: number, c: RGB, layer: number = S.plain) {
  const at = (k: number, o: number, y: number) => [w.x0 + ((w.x1 - w.x0) * k) / w.L + w.nx * o, y, w.z0 + ((w.z1 - w.z0) * k) / w.L + w.nz * o];
  m.poly([at(s, o1, b), at(e, o1, b), at(e, o1, t), at(s, o1, t)], c, layer);
  m.poly([at(e, o0, b), at(s, o0, b), at(s, o0, t), at(e, o0, t)], c, layer);
  m.poly([at(e, o1, b), at(e, o0, b), at(e, o0, t), at(e, o1, t)], c, layer);
  m.poly([at(s, o0, b), at(s, o1, b), at(s, o1, t), at(s, o0, t)], c, layer);
  m.poly([at(s, o1, t), at(e, o1, t), at(e, o0, t), at(s, o0, t)], c, layer);
  m.poly([at(s, o0, b), at(e, o0, b), at(e, o1, b), at(s, o1, b)], mul(c, 0.85), layer);
}

/** Covered front porch: trim fascia roof with slight pitch cap on slim posts. */
function porch(m: Mesher, w: any, a: number, wd: number, dep: number, Y: number, y0: number, y1: number, c: RGB, roofC?: RGB, roofL: number = S.shingle) {
  wallBox(m, w, a - 0.12, a + wd + 0.12, 0, dep + 0.12, Y + y1 - 0.16, Y + y1, c, S.plain);
  if (roofC) {
    const at = (k: number, o: number, y: number) => [w.x0 + ((w.x1 - w.x0) * k) / w.L + w.nx * o, Y + y, w.z0 + ((w.z1 - w.z0) * k) / w.L + w.nz * o];
    m.poly([at(a - 0.14, dep + 0.14, y1), at(a + wd + 0.14, dep + 0.14, y1), at(a + wd + 0.14, 0, y1 + 0.24), at(a - 0.14, 0, y1 + 0.24)], roofC, roofL);
  }
  const n = Math.max(2, Math.round(wd / 2.6) + 1);
  for (let i = 0; i < n; i++) {
    const s = a + 0.06 + ((wd - 0.24) * i) / (n - 1);
    wallBox(m, w, s, s + 0.12, dep - 0.20, dep - 0.08, Y + y0, Y + y1 - 0.16, c, S.plain);
  }
}

/** Two-step concrete front entry stoop. */
function stoop(m: Mesher, w: any, a: number, wd: number, dep: number, Y: number, bottom: number, high = 0.32) {
  const at = (t: number, o: number) => [w.x0 + ((w.x1 - w.x0) * t) / w.L + w.nx * o, w.z0 + ((w.z1 - w.z0) * t) / w.L + w.nz * o];
  const slab = (s: number, e: number, o0: number, o1: number, t: number) => {
    const [ax, az] = at(s, o0), [bx, bz] = at(e, o0), [cx, cz] = at(e, o1), [dx, dz] = at(s, o1);
    m.poly([[ax, t, az, 0, 0], [dx, t, dz, 0, o1 - o0], [cx, t, cz, e - s, o1 - o0], [bx, t, bz, e - s, 0]], CONCRETE, S.stucco);
    const side = (x0: number, z0: number, x1: number, z1: number) => m.poly([[x0, bottom, z0, 0, 0], [x1, bottom, z1, 1, 0], [x1, t, z1, 1, 0.3], [x0, t, z0, 0, 0.3]], mul(CONCRETE, 0.9), S.stucco);
    side(dx, dz, cx, cz); side(cx, cz, bx, bz); side(ax, az, dx, dz);
  };
  slab(a, a + wd, 0, dep, Y + high);
  if (high > 0.22) slab(a + wd * 0.15, a + wd * 0.85, dep, dep + 0.34, Y + high * 0.5);
}

/** Irregular or very large footprints: straight walls, flat roof with parapet. */
function extrude(m: Mesher, b: Building, ox: number, oz: number, Y: number, bottom: number, wall: number, wc: RGB, handmade: (nx: number, nz: number) => boolean) {
  const ring = b.ring.map(([x, z]) => new Vector2(x - ox, z - oz));
  const cw = ShapeUtils.area(ring) > 0;
  if (cw) ring.reverse();
  const H = Y + b.h, n = ring.length;
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n], L = p.distanceTo(q);
    if (L < 0.05) continue;
    m.poly([[p.x, bottom, p.y, 0, bottom - Y], [q.x, bottom, q.y, L, bottom - Y], [q.x, H + 0.5, q.y, L, b.h], [p.x, H + 0.5, p.y, 0, b.h]], wc, wall);
    m.poly([[q.x, H, q.y, 0, 0], [p.x, H, p.y, 1, 0], [p.x, H + 0.5, p.y, 1, 0.5], [q.x, H + 0.5, q.y, 0, 0.5]], mul(wc, 0.8), S.stucco);
    const k = Math.floor(L / 6);
    const nx = -(q.y - p.y) / L, nz = (q.x - p.x) / L;
    if (wall !== S.ribbed && b.kind !== 'roof' && !handmade(nx, nz)) for (let j = 0; j < k; j++) for (let f = 0; f < Math.max(1, Math.floor(b.h / 3.6)); f++) {
      const t0 = ((j + 0.5) * L) / k - 1, c = (t: number, y: number, u: number, v: number) => [p.x + ((q.x - p.x) * t) / L + nx * 0.05, Y + y, p.y + ((q.y - p.y) * t) / L + nz * 0.05, u, v];
      m.poly([c(t0, f * 3.6 + 1, 0, 0), c(t0 + 2, f * 3.6 + 1, 1, 0), c(t0 + 2, f * 3.6 + 2.5, 1, 1), c(t0, f * 3.6 + 2.5, 0, 1)], WHITE, S.window);
    }
  }
  const c = b.rgb.map((v) => Math.min(235, v * 1.05)) as RGB;
  const s = ring.map((p) => m.vert(p.x, H, p.y, 0, 1, 0, c, S.membrane, p.x, p.y));
  for (const [i, j, k] of ShapeUtils.triangulateShape(ring, [])) {
    const a = (ring[j].x - ring[i].x) * (ring[k].y - ring[i].y) - (ring[j].y - ring[i].y) * (ring[k].x - ring[i].x);
    if (a > 0) m.tri(s[i], s[k], s[j]); else m.tri(s[i], s[j], s[k]);
  }
}
