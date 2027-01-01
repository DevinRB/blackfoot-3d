/**
 * Jensen Grove. Positions: OpenStreetMap. Roof shapes, shelter heights, play platforms and light poles: lidar.
 * Skate park ramps/gap rail, sandy beach, orange swim buoys, life-jacket loaner kiosk, volleyball pit, boat ramp
 * and floating dock grounded in exterior photos and OSM/lidar shoreline coordinates.
 * Inferred: post positions and thickness, tables, hoop positions, ramp/dock dimensions beyond photo scale.
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { S } from '../engine/surfaces';
import { Frame, rgb, signUv } from './kit';

const BLUE = '#3f69a6', WOOD = '#8a6a4e', STEEL = '#8d9196', YELLOW = '#cfae56', RED = '#a94a3e';
const CONC = '#c9c5bc', CONC_DARK = '#9fa09c', SAND = '#ddd1bc', WATER_Y = 1363.19;
type Args = [Mesher, Building, number, number, number];

/** The lakeside pavilion: a wedge-shaped steel roof, wide and high towards the amphitheatre, plus adjacent boat ramp & floating dock. */
export function buildPavilion(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const f = Frame.at(m, -588.2 - ox, b.y - base, -1354 - oz, 0);
  const k = 0.89, N = -6.9, SO = 7.2; // roof ends, metres north and south of the frame
  f.box(-7.2, 7.2, -2.8, 0.06, N + 0.3, SO + 0.6, '#b3afa5', S.stucco, false, true);
  f.gable(N, SO, 4.6, 8.4, 8.2, 10.8, k, BLUE, S.ribbed, WOOD);
  const at = (o: number) => { const t = (o - N) / (SO - N); return { w: 4.6 + 3.8 * t, r: 8.2 + 2.6 * t }; };
  for (const o of [-5.8, -1.9, 2, 5.9]) {
    const { w, r } = at(o), x = w - 1.15, y = r - x * k - 0.2;
    for (const s of [-1, 1]) {
      f.post(s * x, o, 0, 2.3, 0.62, 0.42, '#9d9080', S.cobble, 6); f.box(s * x - 0.5, s * x + 0.5, 2.3, 2.42, o - 0.5, o + 0.5, '#c4beb0', S.plain, true, true);
      if (y > 2.5) f.box(s * x - 0.15, s * x + 0.15, 2.42, y, o - 0.15, o + 0.15, WOOD, S.plain, false, true);
    }
    // Truss: tie beam, king post and rafters under the roof
    f.box(-x, x, y - 0.3, y, o - 0.12, o + 0.12, WOOD, S.plain, true, true); f.box(-0.13, 0.13, y, r - 0.3, o - 0.1, o + 0.1, WOOD, S.plain, false, true);
    for (const s of [-1, 1]) { const q: [number, number][] = [[0, r - 0.62], [x, r - x * k - 0.62], [x, r - x * k - 0.24], [0, r - 0.24]]; f.slab(s > 0 ? q : (q.map(([a, c]) => [-a, c]) as [number, number][]).reverse(), o - 0.1, o + 0.1, WOOD, S.plain, true); }
  }
  // Crossed timber ridge beams projecting past both gable peaks (signature silhouette in exterior photo)
  for (const [o, r] of [[N - 0.45, 7.82], [SO + 0.45, 10.42]]) {
    f.box(-0.14, 0.14, r - 0.16, r + 0.20, o - 0.65, o + 0.65, WOOD, S.plain, true, true);
  }
  // Galvanized steel waterside deck railings & concrete ADA ramp on the north/lakeside edge
  for (const x of [-6.8, -4.5, -2.2, 0.0, 2.2, 4.5, 6.8]) {
    f.post(x, N + 0.45, 0.06, 1.05, 0.04, 0.04, STEEL, S.plain, 4);
  }
  f.box(-6.9, 6.9, 0.96, 1.04, N + 0.41, N + 0.49, STEEL, S.plain, true, true);
  f.box(-6.9, 6.9, 0.52, 0.58, N + 0.41, N + 0.49, STEEL, S.plain, true, true);
  // Lakeside park benches & warm dusk trail bollard lights along the pavilion deck edge
  for (const bx of [-5.2, 3.6]) {
    f.box(bx, bx + 1.6, 0.48, 0.56, N + 0.85, N + 1.32, WOOD, S.plain, true, true);
    f.box(bx, bx + 1.6, 0.56, 0.88, N + 1.24, N + 1.32, WOOD, S.plain, true, true);
    f.box(bx + 0.12, bx + 0.24, 0.06, 0.48, N + 0.88, N + 1.28, '#34383e', S.plain);
    f.box(bx + 1.36, bx + 1.48, 0.06, 0.48, N + 0.88, N + 1.28, '#34383e', S.plain);
  }
  for (const lx of [-6.9, 0.0, 6.9]) {
    f.box(lx - 0.10, lx + 0.10, 0.06, 0.92, SO + 0.25, SO + 0.45, '#34383e', S.plain, false, true);
    f.box(lx - 0.08, lx + 0.08, 0.82, 1.00, SO + 0.27, SO + 0.43, '#fed683', S.plain, true, true);
    f.box(lx - 0.11, lx + 0.11, 1.00, 1.06, SO + 0.24, SO + 0.46, '#34383e', S.plain, true, true);
  }
  // Warm dusk under-eave soffit lights along north & south pavilion eaves
  for (const sx of [-5.6, -2.8, 0, 2.8, 5.6]) {
    for (const sz of [N + 0.08, SO - 0.08]) {
      f.box(sx - 0.14, sx + 0.14, 2.92, 3.00, sz - 0.12, sz + 0.12, '#fed683', S.plain, true, true);
    }
  }
  // Wooden trailhead & park info signpost (textured S.signs 'trail') + shoreline shrubs
  const ts = Frame.at(m, -597.2 - ox, b.y - base, -1346.2 - oz, 0.25);
  for (const px of [-0.82, 0.82]) ts.post(px, 0, -0.2, 2.05, 0.07, 0.07, WOOD, S.plain, 4);
  ts.box(-0.92, 0.92, 1.15, 2.02, -0.07, 0.07, WOOD, S.plain, true, true);
  ts.quad(-0.84, 0.84, 1.22, 1.94, 0.08, [255, 255, 255], S.signs, signUv('trail'));
  ts.quad(0.84, -0.84, 1.22, 1.94, -0.08, [255, 255, 255], S.signs, signUv('trail'));
  for (const [sx, so] of [[-1.5, -0.2], [1.5, -0.2], [2.4, 0.5]]) {
    ts.blob(sx, 0.34, so, 0.55, 0.36, 0.50, '#4a683f', 0, 0.02, 7, 4);
  }
  // Sleek steel park drinking fountain on concrete pad beside the pavilion trailhead
  ts.box(2.55, 3.25, -0.1, 0.06, -0.55, 0.15, CONC, S.stucco, false, true);
  ts.post(2.90, -0.20, 0.06, 0.96, 0.12, 0.12, '#3a4a58', S.plain, 8);
  ts.box(2.74, 3.06, 0.94, 1.02, -0.36, -0.04, '#cfd6dc', S.plain, true, true);
  // Concrete parking curb wheel-stops along the boat-ramp lot edge
  for (const cx of [-4.2, -1.0, 2.2, 5.4]) {
    f.box(cx - 0.9, cx + 0.9, -0.2, 0.14, SO + 3.8, SO + 4.02, CONC, S.plain, false, true);
  }
  boatRampAndDock(m, ox, oz, base);
}

/** Concrete boat ramp sloping into Jensen Grove Lake + floating timber/composite dock with pilings just east of the pavilion. */
function boatRampAndDock(m: Mesher, ox: number, oz: number, base: number) {
  const wy = WATER_Y - base;
  const f = Frame.at(m, -574 - ox, wy, -1356 - oz, 0);
  // Sloped concrete launch ramp descending from shore (+o = south) into the lake (-o = north)
  const rampCol = rgb(CONC), curbCol = rgb(CONC_DARK);
  const quad = (x0: number, x1: number, o0: number, y0: number, o1: number, y1: number, c: [number, number, number], layer: number) =>
    f.m.poly([f.p(x0, y0, o0), f.p(x1, y0, o0), f.p(x1, y1, o1), f.p(x0, y1, o1)], c, layer);
  quad(-2.8, 2.8, 8.5, 2.15, -6.5, -0.35, rampCol, S.stucco);
  // Side curbs flanking the ramp
  for (const s of [-1, 1]) {
    const cx0 = s < 0 ? -3.1 : 2.8, cx1 = s < 0 ? -2.8 : 3.1;
    quad(cx0, cx1, 8.5, 2.32, -5.5, -0.1, curbCol, S.plain);
  }
  // Floating dock just west of the boat ramp extending north into Jensen Grove Lake
  const dx0 = -5.6, dx1 = -3.3;
  // Aluminum gangway connecting shore abutment to floating deck
  quad(dx0 + 0.2, dx1 - 0.2, 5.5, 1.85, 0.2, 0.34, rgb('#aeb4ba'), S.ribbed);
  for (const sx of [dx0 + 0.22, dx1 - 0.22]) {
    f.box(sx - 0.04, sx + 0.04, 1.85, 2.8, 5.1, 5.5, STEEL, S.plain, true, true);
    f.box(sx - 0.04, sx + 0.04, 0.34, 1.28, 0.1, 0.4, STEEL, S.plain, true, true);
    quad(sx - 0.03, sx + 0.03, 5.3, 2.75, 0.2, 1.25, rgb(STEEL), S.plain);
  }
  // Main floating timber/composite dock deck & black float pontoons
  f.box(dx0, dx1, -0.05, 0.22, -16.5, 0.5, '#3b3e42', S.plain, false, true);
  f.box(dx0 - 0.06, dx1 + 0.06, 0.22, 0.34, -16.6, 0.6, '#b49470', S.batten, true, true);
  // Galvanized steel guide pilings & dark bumper cleats along the dock
  for (const po of [-15.8, -10.5, -5.2, -0.2]) {
    f.post(dx0 - 0.14, po, -0.8, 1.45, 0.09, 0.09, STEEL, S.plain, 6);
    f.box(dx1 - 0.08, dx1 + 0.14, 0.26, 0.38, po - 0.22, po + 0.22, '#2d3034', S.plain, true, true);
  }
  // Wooden boat-ramp info board on shore + red-and-white marine safety life-ring post beside gangway
  for (const px of [3.8, 5.1]) f.post(px, 6.2, 1.4, 3.65, 0.06, 0.06, WOOD, S.plain, 4);
  f.box(3.72, 5.18, 2.75, 3.58, 6.13, 6.27, WOOD, S.plain, true, true);
  f.quad(3.80, 5.10, 2.82, 3.50, 6.28, [255, 255, 255], S.signs, signUv('trail'));
  f.post(dx0 - 0.85, 4.6, 1.4, 3.25, 0.06, 0.06, WOOD, S.plain, 4);
  f.box(dx0 - 1.15, dx0 - 0.55, 2.55, 3.15, 4.52, 4.68, '#d83c34', S.plain, true, true);
  f.box(dx0 - 1.01, dx0 - 0.69, 2.69, 3.01, 4.50, 4.70, '#f4f2ec', S.plain, true, true);
}

/** Small open shelters: a hipped roof over the mapped outline, on posts, with a table below. */
const SHELTER: Record<string, { eave: number; ridge: number; colour?: string; tables?: number }> = {
  'osm-w1528360194': { eave: 2.65, ridge: 3.35 }, 'osm-w1528360195': { eave: 2.65, ridge: 3.35 }, 'osm-w1528360196': { eave: 2.65, ridge: 3.35 },
  'osm-w1528360197': { eave: 2.65, ridge: 3.35 }, 'osm-w1528360198': { eave: 2.9, ridge: 3.8, colour: '#3f5a40' }, 'osm-w1528360199': { eave: 2.25, ridge: 2.65 },
  'osm-w1528360200': { eave: 2.5, ridge: 3.85, tables: 4 }, 'osm-w1532174168': { eave: 2.45, ridge: 3.1, colour: '#6d6c74' },
};
export function buildShelter(...[m, b, ox, oz, base]: Args) {
  const s = SHELTER[b.id], y = b.y - base, n = b.ring.length;
  let r = b.ring, a = 0;
  for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  if (a > 0) r = [...r].reverse(); // counter-clockwise seen from above
  const cx = r.reduce((t, p) => t + p[0], 0) / n - ox, cz = r.reduce((t, p) => t + p[1], 0) / n - oz;
  const c = rgb(s.colour ?? BLUE), P = (p: number[], h: number, k = 1): [number, number, number] => [cx + (p[0] - ox - cx) * k, y + h, cz + (p[1] - oz - cz) * k];
  r.forEach((p, i) => {
    const q = r[(i + 1) % n], L = Math.hypot(p[0] - q[0], p[1] - q[1]);
    m.poly([[...P(p, s.eave), 0, 0], [...P(q, s.eave), 0, L], [cx, y + s.ridge, cz, L / 2, L / 2]], c, S.ribbed);
    m.poly([[...P(q, s.eave - 0.12)], [...P(p, s.eave - 0.12)], [cx, y + s.ridge - 0.12, cz]], rgb(WOOD), S.plain);
    m.poly([[...P(p, s.eave - 0.14)], [...P(q, s.eave - 0.14)], [...P(q, s.eave)], [...P(p, s.eave)]], c, S.plain);
    const [px, , pz] = P(p, 0, 0.82);
    const pf = Frame.at(m, px, y, pz, 0);
    pf.post(0, 0, -0.3, s.eave + 0.05, 0.08, 0.08, WOOD, S.plain, 4, false);
    pf.box(-0.12, 0.12, 0.04, 0.22, -0.12, 0.12, STEEL, S.plain, true, true);
    m.poly([[...P(p, s.eave - 0.18)], [...P(q, s.eave - 0.18)], [...P(q, s.eave - 0.12)], [...P(p, s.eave - 0.12)]], rgb('#3c4046'), S.plain);
  });
  m.poly(r.map((p) => [...P(p, 0.05, 0.98), p[0] - ox, p[1] - oz]), [178, 174, 164], S.stucco);
  const f = Frame.at(m, cx, y + 0.05, cz, b.ang);
  if (s.tables) for (const [x, o] of [[-2, -1.7], [2, -1.7], [-2, 1.7], [2, 1.7]]) f.table(x, o); else f.table(0, 0);
  if (b.id === 'osm-w1528360199') playEast(m, ox, oz, base);
  if (b.id === 'osm-w1532174168') { court(m, ox, oz, base); skatePark(m, ox, oz, base); }
  // Trailside bench & warm dusk bollard light beside each lakeside shelter
  const sf = Frame.at(m, cx, y, cz, 0);
  sf.box(-0.78, 0.78, 0.44, 0.52, 4.4, 4.86, WOOD, S.plain, true, true);
  sf.box(-0.78, 0.78, 0.52, 0.84, 4.78, 4.86, WOOD, S.plain, true, true);
  sf.box(-0.66, -0.54, -0.1, 0.44, 4.44, 4.82, '#34383e', S.plain);
  sf.box(0.54, 0.66, -0.1, 0.44, 4.44, 4.82, '#34383e', S.plain);
  sf.box(1.45, 1.65, -0.1, 0.86, 4.52, 4.72, '#34383e', S.plain, false, true);
  sf.box(1.47, 1.63, 0.76, 0.94, 4.54, 4.70, '#fed683', S.plain, true, true);
  sf.box(1.44, 1.66, 0.94, 1.00, 4.51, 4.73, '#34383e', S.plain, true, true);
  // Dark-steel slatted park trash receptacle beside the trailside bench
  sf.box(-1.58, -1.10, -0.1, 0.88, 4.44, 4.92, '#2d3238', S.ribbed, false, true);
  sf.box(-1.60, -1.08, 0.88, 0.96, 4.42, 4.94, '#3a4046', S.plain, true, true);
  if (b.id === 'osm-w1528360195') beachAndKiosk(m, ox, oz, base);
  if (b.id === 'osm-w1528360194') volleyballPit(m, ox, oz, base);
}

/** Sandy swimming beach along the southwest lakefront, floating orange swim buoys, and green-roofed life-jacket loaner kiosk. */
function beachAndKiosk(m: Mesher, ox: number, oz: number, base: number) {
  const wy = WATER_Y - base;
  const f = Frame.at(m, -821.5 - ox, wy, -1377 - oz, -0.34);
  // Sloped sandy beach strip from the grass bank down to the shallow shoreline
  const sc = rgb(SAND);
  f.m.poly([f.p(-16, 1.85, 5.5), f.p(16, 1.85, 5.5), f.p(17, -0.1, -4.8), f.p(-17, -0.1, -4.8)], sc, S.stucco);
  // Floating orange swim-area buoys along the beach curve
  for (const bx of [-11, -3.5, 4, 11.5]) {
    f.box(bx - 0.22, bx + 0.22, -0.04, 0.24, -9.2, -8.76, '#e26234', S.plain, true, true);
  }
  // Green-roofed life-jacket loaner station on the grass edge overlooking the beach
  const k = Frame.at(m, -813.8 - ox, 1366.2 - base, -1370.5 - oz, -0.34);
  for (const px of [-0.9, 0.9]) k.post(px, 0, -0.3, 2.25, 0.07, 0.07, WOOD, S.plain, 4);
  k.box(-0.92, 0.92, 0.85, 2.05, -0.06, 0.06, '#f0eee8', S.plain, true, true);
  k.box(-0.82, 0.82, 1.72, 1.98, -0.07, 0.07, BLUE, S.plain, true, true);
  // Small colorful hanging life-vest blocks on the loaner board
  const vests = [RED, YELLOW, BLUE, '#d97236', RED];
  vests.forEach((vc, i) => k.box(-0.68 + i * 0.31, -0.44 + i * 0.31, 0.95, 1.38, -0.14, 0.14, vc, S.plain, true, true));
  // Lakeside benches & warm dusk bollards overlooking the swimming beach
  for (const bx of [-4.8, 3.2]) {
    k.box(bx, bx + 1.6, 0.44, 0.52, -0.6, -0.14, WOOD, S.plain, true, true);
    k.box(bx, bx + 1.6, 0.52, 0.84, -0.22, -0.14, WOOD, S.plain, true, true);
    k.box(bx + 0.12, bx + 0.24, -0.1, 0.44, -0.56, -0.18, '#34383e', S.plain);
    k.box(bx + 1.36, bx + 1.48, -0.1, 0.44, -0.56, -0.18, '#34383e', S.plain);
  }
  for (const lx of [-6.8, 6.8]) {
    k.box(lx - 0.10, lx + 0.10, -0.1, 0.88, -0.45, -0.25, '#34383e', S.plain, false, true);
    k.box(lx - 0.08, lx + 0.08, 0.78, 0.96, -0.43, -0.27, '#fed683', S.plain, true, true);
    k.box(lx - 0.11, lx + 0.11, 0.96, 1.02, -0.46, -0.24, '#34383e', S.plain, true, true);
  }
  k.gable(-0.52, 0.52, 1.25, 1.25, 2.58, 2.58, 0.32, '#2e5438', S.ribbed, WOOD);
  // Trailhead signpost & shoreline shrubs framing the swimming beach promenade
  k.post(-8.8, 0, -0.2, 1.95, 0.06, 0.06, WOOD, S.plain, 4);
  k.post(-7.4, 0, -0.2, 1.95, 0.06, 0.06, WOOD, S.plain, 4);
  k.box(-8.9, -7.3, 1.12, 1.92, -0.06, 0.06, WOOD, S.plain, true, true);
  k.quad(-8.82, -7.38, 1.18, 1.86, 0.07, [255, 255, 255], S.signs, signUv('trail'));
  for (const sx of [-9.6, -5.8, 5.8, 8.2]) {
    k.blob(sx, 0.34, 0.65, 0.58, 0.38, 0.52, '#4a683f', 0, 0.02, 7, 4);
  }
  // Concrete pad & 4-loop galvanized steel park bike rack beside the beach trailhead
  k.box(-11.8, -9.6, -0.05, 0.06, -0.75, 0.05, CONC, S.stucco, false, true);
  for (let i = 0; i < 4; i++) {
    const rx = -11.5 + i * 0.55;
    k.box(rx - 0.03, rx + 0.03, 0.06, 0.82, -0.60, -0.54, STEEL, S.plain);
    k.box(rx - 0.03, rx + 0.03, 0.06, 0.82, -0.16, -0.10, STEEL, S.plain);
    k.box(rx - 0.03, rx + 0.03, 0.78, 0.84, -0.60, -0.10, STEEL, S.plain, true, true);
  }
  // Steel park drinking fountain beside the beach trailhead
  k.box(-12.75, -12.05, -0.05, 0.06, -0.65, 0.05, CONC, S.stucco, false, true);
  k.post(-12.40, -0.30, 0.06, 0.96, 0.12, 0.12, '#3a4a58', S.plain, 8);
  k.box(-12.56, -12.24, 0.94, 1.02, -0.46, -0.14, '#cfd6dc', S.plain, true, true);
}

/** Sand beach volleyball pit near the south lakeside shelter. */
function volleyballPit(m: Mesher, ox: number, oz: number, base: number) {
  const f = Frame.at(m, -764 - ox, 1366.55 - base, -1355 - oz, -0.18);
  // Sand bed & timber curb border
  f.box(-7.2, 7.2, -0.2, 0.08, -3.7, 3.7, WOOD, S.plain, false, true);
  f.box(-6.9, 6.9, 0.02, 0.10, -3.4, 3.4, SAND, S.stucco, false, true);
  // Two steel net posts + white-taped volleyball net
  for (const ozp of [-3.55, 3.55]) f.post(0, ozp, -0.2, 2.45, 0.05, 0.05, STEEL, S.plain, 6);
  f.box(-0.02, 0.02, 1.55, 2.38, -3.45, 3.45, '#54585c', S.plain, true, true);
  f.box(-0.03, 0.03, 2.36, 2.44, -3.48, 3.48, '#f4f2ec', S.plain, true, true);
}

/** Blackfoot Skatepark: concrete pad, opposing quarter pipes, gap rail, central funbox with grind rail, and sloped bank. */
function skatePark(m: Mesher, ox: number, oz: number, base: number) {
  const f = Frame.at(m, -780 - ox, 1366.5 - base, -1278 - oz, -0.42);
  const cMain = rgb(CONC), cShade = rgb(CONC_DARK), cSteel = rgb(STEEL);
  // Concrete skatepark slab
  f.box(-12.5, 12.5, -0.35, 0.08, -7.2, 7.2, CONC, S.stucco, false, true);
  // Helper for a sloped concrete wedge/quarter-pipe ramp aligned along X
  const ramp = (x0: number, x1: number, o0: number, o1: number, h0: number, h1: number) => {
    // Top sloped face
    f.m.poly([f.p(x0, h0, o0), f.p(x1, h1, o0), f.p(x1, h1, o1), f.p(x0, h0, o1)], cMain, S.stucco);
    // Side walls
    f.m.poly([f.p(x0, 0.08, o0), f.p(x1, 0.08, o0), f.p(x1, h1, o0), f.p(x0, h0, o0)], cShade, S.stucco);
    f.m.poly([f.p(x1, 0.08, o1), f.p(x0, 0.08, o1), f.p(x0, h0, o1), f.p(x1, h1, o1)], cShade, S.stucco);
    // High-end back wall
    if (h1 > h0) f.m.poly([f.p(x1, 0.08, o0), f.p(x1, 0.08, o1), f.p(x1, h1, o1), f.p(x1, h1, o0)], cShade, S.stucco);
    else f.m.poly([f.p(x0, 0.08, o1), f.p(x0, 0.08, o0), f.p(x0, h0, o0), f.p(x0, h0, o1)], cShade, S.stucco);
  };
  // West end: split quarter pipe with central gap & steel coping rail (as in real skatepark photo)
  f.box(-12.4, -10.8, 0.08, 1.55, -6.8, -1.2, CONC_DARK, S.stucco, false, true);
  ramp(-10.8, -8.8, -6.8, -1.2, 1.55, 0.08);
  f.box(-12.4, -10.8, 0.08, 1.55, 1.2, 6.8, CONC_DARK, S.stucco, false, true);
  ramp(-10.8, -8.8, 1.2, 6.8, 1.55, 0.08);
  // Steel gap rail bridging the two quarter-pipe decks + coping lips
  f.box(-10.86, -10.74, 1.53, 1.62, -6.8, 6.8, STEEL, S.plain, true, true);
  // East end: wide banked quarter pipe + deck
  f.box(10.6, 12.4, 0.08, 1.65, -6.8, 6.8, CONC_DARK, S.stucco, false, true);
  ramp(8.5, 10.6, -6.8, 6.8, 0.08, 1.65);
  f.box(10.54, 10.66, 1.63, 1.72, -6.8, 6.8, STEEL, S.plain, true, true);
  // Central funbox: flat deck, twin opposing roll-in banks, hubba ledge, and steel grind rail
  f.box(-1.6, 1.6, 0.08, 0.92, -2.2, 2.2, CONC, S.stucco, false, true);
  ramp(-3.8, -1.6, -2.2, 2.2, 0.08, 0.92);
  ramp(1.6, 3.8, -2.2, 2.2, 0.92, 0.08);
  // Angled steel flat-bar grind rail alongside the funbox
  f.post(-4.5, -4.4, 0.08, 0.56, 0.035, 0.035, STEEL, S.plain, 4);
  f.post(1.5, -4.4, 0.08, 0.56, 0.035, 0.035, STEEL, S.plain, 4);
  f.box(-4.6, 1.6, 0.52, 0.58, -4.44, -4.36, STEEL, S.plain, true, true);
  // Low concrete manual pad / grind box on the south lane
  f.box(-2.8, 2.6, 0.08, 0.48, 4.1, 5.4, CONC_DARK, S.stucco, false, true);
  f.m.poly([f.p(-2.8, 0.49, 4.1), f.p(2.6, 0.49, 4.1), f.p(2.6, 0.49, 4.18), f.p(-2.8, 0.49, 4.18)], cSteel, S.plain);
}

/** The big picnic hall in the middle of the park. */
export function buildHall(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const f = Frame.at(m, -841.3 - ox, b.y - base, -1286.1 - oz, -0.37);
  f.box(-6.55, 6.55, -0.5, 0.09, -12.95, 12.95, '#9d9a92', S.stucco, false, true);
  f.box(-6.35, 6.35, 0.04, 0.12, -12.75, 12.75, '#b8b4aa', S.stucco, false, true);
  f.gable(-12.9, 12.9, 6.8, 6.8, 5.7, 5.7, 0.33, BLUE, S.ribbed, '#c9c4b8');
  for (let i = 0; i < 6; i++) {
    const o = -11.4 + i * 4.56;
    for (const x of [-5.9, 5.9]) {
      f.box(x - 0.16, x + 0.16, 0.08, 3.6, o - 0.16, o + 0.16, '#cfcac0', S.plain, false, true);
      f.box(x - 0.22, x + 0.22, 0.08, 0.28, o - 0.22, o + 0.22, STEEL, S.plain, true, true);
      // Diagonal knee brace from column up to tie beam
      const dir = x < 0 ? 1 : -1;
      f.slab([[x, 2.55], [x + dir * 0.78, 3.28], [x + dir * 0.62, 3.38], [x, 2.75]], o - 0.07, o + 0.07, WOOD, S.plain, true);
    }
    f.box(-5.9, 5.9, 3.25, 3.55, o - 0.08, o + 0.08, '#cfcac0', S.plain, true, true);
  }
  for (let i = 0; i < 5; i++) for (const x of [-3, 0, 3]) f.table(x, -9.1 + i * 4.56);
  // Park charcoal picnic grill & green steel trash receptacle by the south-east entry
  f.post(7.6, 9.4, -0.1, 0.92, 0.05, 0.05, '#323539', S.plain, 4);
  f.box(7.32, 7.88, 0.88, 1.12, 9.15, 9.65, '#2b2d30', S.plain, true, true);
  f.box(7.35, 7.85, 0.08, 0.96, 11.1, 11.6, '#365842', S.plain, true, true);
  playWest(m, ox, oz, base);
}

const deck = (f: Frame, x0: number, x1: number, o0: number, o1: number, h: number, top: number, roof: string | null, rail = BLUE) => {
  f.box(x0, x1, h - 0.1, h, o0, o1, '#6a6d72', S.plain, true, true);
  for (const x of [x0, x1]) for (const o of [o0, o1]) f.post(x, o, -0.2, top, 0.06, 0.06, rail, S.plain, 4);
  for (const o of [o0, o1]) f.box(x0, x1, h + 0.75, h + 0.82, o - 0.03, o + 0.03, rail, S.plain, true, true);
  if (roof) { const c = rgb(roof), e = 0.3, a = [[x0 - e, o1 + e], [x1 + e, o1 + e], [x1 + e, o0 - e], [x0 - e, o0 - e]], ap = f.p((x0 + x1) / 2, top + 0.75, (o0 + o1) / 2); a.forEach((p, i) => { const q = a[(i + 1) % 4]; f.m.poly([f.p(p[0], top, p[1]), f.p(q[0], top, q[1]), ap], c, S.plain); f.m.poly([f.p(q[0], top, q[1]), f.p(p[0], top, p[1]), ap], c, S.plain); }); }
};
/** Chute from (x0, o0) at height h down to the ground at (x1, o1). */
const slide = (f: Frame, x0: number, o0: number, h: number, x1: number, o1: number, col: string) => {
  const L = Math.hypot(x1 - x0, o1 - o0), ex = (x1 - x0) / L, eo = (o1 - o0) / L, w = 0.32, c = rgb(col);
  const P = (t: number, s: number, dy: number) => f.p(x0 + ex * L * t - eo * w * s, h + (0.2 - h) * t + dy, o0 + eo * L * t + ex * w * s);
  f.m.poly([P(0, -1, 0), P(0, 1, 0), P(1, 1, 0), P(1, -1, 0)], c, S.plain); f.m.poly([P(0, 1, -0.03), P(0, -1, -0.03), P(1, -1, -0.03), P(1, 1, -0.03)], c, S.plain);
  for (const s of [-1, 1]) { const q = [P(0, s, 0), P(1, s, 0), P(1, s, 0.25), P(0, s, 0.25)]; f.m.poly(q, c, S.plain); f.m.poly([...q].reverse(), c, S.plain); }
};
/** Playground by the pavilion. Two linked platforms with four chutes, as the lidar and aerial show. */
function playEast(m: Mesher, ox: number, oz: number, base: number) {
  const f = Frame.at(m, -603 - ox, 1366.53 - base, -1310 - oz, 0);
  // Raised timber safety curb & wood-fiber mulch play surface
  f.box(-4.2, 6.8, -0.15, 0.14, -4.4, 7.8, WOOD, S.plain, false, true);
  f.box(-3.95, 6.55, 0.05, 0.16, -4.15, 7.55, '#927352', S.stucco, false, true);
  deck(f, -0.4, 1.4, -3.4, -1.4, 1.45, 2.6, null); deck(f, -0.2, 3.4, 2.9, 4.9, 1.9, 3.1, null); deck(f, 1, 2.2, -1.4, 0.8, 1.45, 2.5, null); deck(f, 1.2, 2.4, 0.8, 2.9, 1.65, 2.6, null);
  // Steel access ladder rungs up to the north platform
  for (const ly of [0.35, 0.72, 1.08, 1.40]) f.box(-0.2, 0.5, ly, ly + 0.05, -3.52, -3.44, YELLOW, S.plain, true, true);
  slide(f, 1.4, -2.6, 1.45, 4, -3, BLUE); slide(f, -0.2, 4, 1.9, -3, 4.4, BLUE); slide(f, 3.4, 3.4, 1.9, 6, 2.2, BLUE); slide(f, 0.5, 4.9, 1.8, -0.4, 7, BLUE);
}
/** Western playground: a tall roofed tower with three lower roofs around it, a chute to the east, and the swings. */
function playWest(m: Mesher, ox: number, oz: number, base: number) {
  const f = Frame.at(m, -931 - ox, 1365.8 - base, -1261.3 - oz, 0);
  // Raised timber safety curb & wood-fiber mulch play surface
  f.box(-5.6, 5.6, -0.15, 0.14, -6.6, 5.4, WOOD, S.plain, false, true);
  f.box(-5.35, 5.35, 0.05, 0.16, -6.35, 5.15, '#927352', S.stucco, false, true);
  deck(f, -1.4, 1.4, -1.5, 1.4, 1.8, 4.9, YELLOW, RED);
  f.post(0, -0.05, 5.55, 6.05, 0.06, 0.06, RED, S.plain, 4); deck(f, -4.5, -3, -1.2, 0.2, 1.4, 3.5, YELLOW, RED); deck(f, -2.6, -1, -5.6, -4.1, 1.4, 2.6, YELLOW, RED); deck(f, 3, 4.5, -4.9, -3.6, 1.4, 2.7, YELLOW, RED); deck(f, 0.2, 1.6, -4.9, -3.4, 1.4, 2.5, YELLOW, RED);
  deck(f, -0.6, 0.6, -3.4, -1.5, 1.6, 2.6, null, RED); deck(f, -3, -1.4, -0.9, 0.1, 1.6, 2.6, null, RED);
  slide(f, 0.8, 1.4, 1.8, 3.9, 4.6, YELLOW); slide(f, 1.6, -4.1, 1.4, 1.8, -1.8, RED);
  const s = Frame.at(m, -899.8 - ox, 1365.6 - base, -1281.5 - oz, 0.08);
  for (const x of [-3, 3]) for (const o of [-1, 1]) s.slab([[x - 0.05, 0], [x + 0.05, 0], [x + 0.05, 2.5], [x - 0.05, 2.5]], o - 0.05, o + 0.05, STEEL, S.plain, true);
  s.box(-3.1, 3.1, 2.42, 2.52, -1.05, 1.05, STEEL, S.plain, true, true);
  for (const x of [-2, -0.7, 0.7, 2]) { for (const d of [-0.22, 0.22]) s.box(x + d - 0.012, x + d + 0.012, 0.5, 2.42, -0.01, 0.01, '#55585c', S.plain, false, true); s.box(x - 0.24, x + 0.24, 0.46, 0.5, -0.1, 0.1, '#2f3033', S.plain, true, true); }
}
/** Concrete courts: a hoop at each end and the four light poles found in the lidar. */
function court(m: Mesher, ox: number, oz: number, base: number) {
  const y = 1366.5 - base;
  for (const [x, z, a] of [[-802.4, -1272.8, -0.52], [-819.8, -1242.6, 2.62]]) {
    const f = Frame.at(m, x - ox, y, z - oz, a);
    f.post(0, 0, -0.3, 3.2, 0.08, 0.07, STEEL, S.plain, 6); f.box(-0.05, 0.05, 3, 3.1, 0, 1, STEEL, S.plain, true); f.box(-0.9, 0.9, 2.85, 3.95, 1, 1.05, '#eceae4', S.plain, true, true);
    f.box(-0.25, 0.25, 3.03, 3.06, 1.05, 1.5, '#b8553c', S.plain, true, true);
  }
  for (const [x, z] of [[-822, -1257], [-796, -1259], [-803, -1247], [-814, -1269.7]]) { const f = Frame.at(m, x - ox, y, z - oz, 0.5); f.post(0, 0, -0.3, 9.2, 0.11, 0.06, STEEL, S.plain, 6); f.box(-0.5, 0.5, 9.1, 9.25, -0.15, 0.15, '#5a5d61', S.plain, true, true); }
}
export const SHELTER_IDS = Object.keys(SHELTER);
