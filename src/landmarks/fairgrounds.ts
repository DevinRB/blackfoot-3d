/**
 * Eastern Idaho State Fairgrounds (97 Park St):
 * - Main Entrance / Fine Arts, Photography, 4-H (osm-w369580077)
 * - Grand Stand (osm-w369580082)
 * - Livestock Pavillion (osm-w369580089)
 * - Harvest Place (osm-w369580090)
 * Footprints and heights: lidar / OSM. Cream stucco entrance facade, terracotta-trimmed
 * twin entry towers, arched steel marquee truss (original non-logo art), covered grandstand
 * bleachers/press box, and cream/barn-red exhibit halls: grounded in public fairgrounds photos.
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse } from '../engine/house';
import { S } from '../engine/surfaces';
import { edges, Facade, Frame, rgb } from './kit';

const CREAM = '#ece6d8';
const PILASTER = '#d9d2c2';
const TERRA = '#c45b45';
const BARN_RED = '#a64336';
const STEEL = '#5c646d';
const CONCRETE = '#bfb9ad';
const BLEACHER = '#8f9aa4';
const DOOR_DARK = '#4d4842';
const WHITE = '#f4f2ec';

/** Main Park St Entrance & Fine Arts / 4-H Exhibition Hall (osm-w369580077). */
export function buildFairEntrance(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: CREAM, overhang: 0 });
  const SW: [number, number] = [-0.63, 0.77];
  const NE: [number, number] = [0.63, -0.77];
  const f = Frame.wall(m, b, SW, ox, oz, base);
  if (f) {
    const L = Math.max(...edges(b).filter((q) => q.n[0] * SW[0] + q.n[1] * SW[1] > 0.93).map((q) => q.L));
    const h = Math.max(4.6, b.h - 0.1);
    const fac = new Facade(f);
    const gateMid = L * 0.5;
    const g0 = gateMid - 6.8;
    const g1 = gateMid + 6.8;

    // Terracotta top parapet coping along the entire 102 m street wall
    f.box(-0.05, L + 0.05, h - 0.15, h + 0.22, -0.25, 0.24, TERRA, S.plain, true, true);

    // Rhythmic vertical pilasters and windows on both flanking wings
    for (const [w0, w1] of [[1.4, g0 - 2.6], [g1 + 2.6, L - 1.4]] as [number, number][]) {
      for (let x = w0; x < w1 - 2.2; x += 5.2) {
        f.box(x, x + 0.65, -0.3, h + 0.05, 0.05, 0.28, PILASTER, S.stucco);
        if (x + 4.3 < w1) {
          fac.win([[x + 1.35, x + 3.65]], 2.1, h - 0.65, WHITE);
          f.box(x + 1.2, x + 3.8, 0.35, 1.85, 0.04, 0.16, '#c7bfb0', S.stucco);
        }
      }
    }

    // Twin projecting terracotta-trimmed entrance towers framing the Main Gate
    for (const [tx0, tx1] of [[g0 - 2.4, g0], [g1, g1 + 2.4]] as [number, number][]) {
      f.box(tx0, tx1, -0.35, h + 2.8, 0.02, 1.1, CREAM, S.stucco, false, true);
      f.box(tx0 - 0.12, tx1 + 0.12, h + 2.65, h + 3.05, -0.05, 1.22, TERRA, S.plain, true, true);
      // Terracotta vertical accent trim & recessed arched panel
      f.box(tx0, tx0 + 0.22, -0.35, h + 2.65, 0.02, 1.18, TERRA, S.plain);
      f.box(tx1 - 0.22, tx1, -0.35, h + 2.65, 0.02, 1.18, TERRA, S.plain);
      f.quad(tx0 + 0.45, tx1 - 0.45, 0.9, h + 1.8, 1.12, rgb('#395674'), S.plain);
      f.quad(tx0 + 0.6, tx1 - 0.6, 1.1, h + 1.6, 1.14, rgb('#e9c275'), S.plain);
    }

    // Main gate recessed entry, steel marquee truss & red curved arch crest (original geometric art)
    fac.shop(g0 + 0.4, g1 - 0.4, 0.05, 3.1, '#3b3733');
    f.box(g0, g1, 3.2, 3.55, 0.1, 1.2, '#3a6646', S.plain, true); // green entry canopy strip
    // Marquee board (warm cream with dark frame)
    f.box(gateMid - 3.6, gateMid + 3.6, 4.1, 5.95, 0.35, 0.85, '#3b3f45', S.plain, true, true);
    f.quad(gateMid - 3.35, gateMid + 3.35, 4.3, 5.75, 0.87, rgb('#f0e7cf'), S.plain);
    // Steel truss & red decorative arch above the marquee
    f.box(g0 + 0.2, g1 - 0.2, 6.25, 6.45, 0.45, 0.72, STEEL, S.plain, true, true);
    f.box(g0 + 0.2, g1 - 0.2, 7.15, 7.35, 0.45, 0.72, TERRA, S.plain, true, true);
    for (let x = g0 + 0.9; x < g1 - 0.5; x += 1.6) {
      f.box(x - 0.06, x + 0.06, 6.25, 7.25, 0.48, 0.68, STEEL, S.plain);
    }
    // Warm dusk-glowing marquee trim & twin flagpoles with gold finials flanking the Park St entrance
    f.box(gateMid - 3.55, gateMid + 3.55, 5.95, 6.08, 0.55, 0.88, '#fed683', S.plain, true, true);
    for (const fx2 of [g0 - 2.2, g1 + 2.2]) {
      f.post(fx2, 2.2, 0, 10.6, 0.07, 0.04, '#e6e4de', S.plain, 6);
      f.box(fx2 - 0.10, fx2 + 0.10, 10.58, 10.78, 2.10, 2.30, '#d4b256', S.plain, true, true);
      f.box(fx2 + 0.04, fx2 + 1.55, 9.65, 10.50, 2.17, 2.23, '#b83c38', S.plain, true, true);
      f.box(fx2 + 0.04, fx2 + 0.62, 10.05, 10.51, 2.16, 2.24, '#2f4b7c', S.plain, true, true);
    }
    // Midway wooden picnic tables & dark-steel slatted trash cans flanking the Main Entrance promenade
    for (const mx of [g0 - 5.2, g1 + 5.2]) {
      f.box(mx - 0.85, mx + 0.85, 0.72, 0.79, 2.85, 3.65, '#9e7652', S.batten, true, true);
      f.box(mx - 0.85, mx + 0.85, 0.42, 0.48, 2.48, 2.74, '#9e7652', S.plain, true, true);
      f.box(mx - 0.85, mx + 0.85, 0.42, 0.48, 3.76, 4.02, '#9e7652', S.plain, true, true);
      f.box(mx - 0.65, mx - 0.52, -0.1, 0.72, 2.55, 3.95, '#5e4632', S.plain);
      f.box(mx + 0.52, mx + 0.65, -0.1, 0.72, 2.55, 3.95, '#5e4632', S.plain);
      const txc = mx < gateMid ? mx - 1.55 : mx + 1.55;
      f.box(txc - 0.24, txc + 0.24, -0.1, 0.88, 3.00, 3.48, '#2d3238', S.ribbed, false, true);
      f.box(txc - 0.26, txc + 0.26, 0.88, 0.96, 2.98, 3.50, '#3a4046', S.plain, true, true);
    }
  }
  const back = Frame.wall(m, b, NE, ox, oz, base);
  if (back) {
    const L = Math.max(...edges(b).filter((q) => q.n[0] * NE[0] + q.n[1] * NE[1] > 0.93).map((q) => q.L));
    const h = Math.max(4.6, b.h - 0.1);
    back.box(-0.05, L + 0.05, h - 0.15, h + 0.18, -0.2, 0.2, TERRA, S.plain, true);
  }
}

/** Fairgrounds Covered Grandstand (osm-w369580082). */
export function buildGrandstand(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: CONCRETE, overhang: 0.9 });
  const ARENA: [number, number] = [0.43, -0.9];
  const BACK: [number, number] = [-0.43, 0.9];
  const f = Frame.wall(m, b, ARENA, ox, oz, base);
  if (f) {
    const L = Math.max(...edges(b).filter((q) => q.n[0] * ARENA[0] + q.n[1] * ARENA[1] > 0.93).map((q) => q.L));
    const h = Math.max(11.5, b.h - 0.2);
    const fac = new Facade(f);

    // Dark recessed arena-facing grandstand opening
    f.quad(1.2, L - 1.2, 0.1, h - 1.1, 0.08, rgb('#363b42'), S.plain);

    // Stepped concrete & blue-gray bleacher tiers
    for (let tier = 0; tier < 7; tier++) {
      const y0 = 0.8 + tier * 0.95;
      const out = 1.9 - tier * 0.24;
      f.box(1.4, L - 1.4, y0, y0 + 0.42, 0.12, Math.max(0.28, out), tier % 2 === 0 ? BLEACHER : '#b8b2a6', S.stucco, true);
    }

    // Steel structural columns along the front edge
    for (let x = 2.0; x <= L - 1.8; x += 9.5) {
      f.box(x - 0.22, x + 0.22, 0, h - 0.7, 0.12, 1.85, STEEL, S.plain);
    }

    // Roof fascia beam & terracotta accent band
    f.box(-0.1, L + 0.1, h - 1.15, h + 0.1, 0.05, 2.25, '#878f97', S.ribbed, true, true);
    f.box(-0.1, L + 0.1, h - 0.35, h + 0.05, 2.15, 2.32, TERRA, S.plain);

    // Suspended central press box with panoramic windows
    const px0 = L * 0.5 - 11.5;
    const px1 = L * 0.5 + 11.5;
    f.box(px0, px1, h - 3.6, h - 1.15, 0.4, 2.15, CREAM, S.stucco, true, true);
    f.box(px0 + 0.7, px1 - 0.7, h - 3.0, h - 1.5, 2.14, 2.22, '#2b3440', S.plain); fac.slit(px0 + 0.9, px1 - 0.9, h - 2.9, h - 1.6);

    // 4 dusk-glowing arena floodlight standards above the roof edge (within +16 m test bound)
    for (const lx of [L * 0.16, L * 0.38, L * 0.62, L * 0.84]) {
      f.post(lx, 1.85, h, h + 2.3, 0.11, 0.07, STEEL, S.plain, 5);
      f.box(lx - 1.0, lx + 1.0, h + 2.0, h + 2.6, 1.65, 2.06, '#50565c', S.plain, true, true);
      f.box(lx - 0.92, lx + 0.92, h + 2.06, h + 2.54, 2.04, 2.14, '#fed683', S.plain, true, true);
    }
    // Classic white wooden arena perimeter rail fence along the grandstand track edge
    for (let x = 1.5; x <= L - 1.5; x += 3.2) {
      f.box(x - 0.06, x + 0.06, 0, 1.25, 3.8, 3.92, '#edeae2', S.plain, false, true);
    }
    f.box(1.4, L - 1.4, 1.05, 1.18, 3.82, 3.90, '#edeae2', S.plain, true, true);
    f.box(1.4, L - 1.4, 0.56, 0.68, 3.82, 3.90, '#edeae2', S.plain, true, true);
  }
  const back = Frame.wall(m, b, BACK, ox, oz, base);
  if (back) {
    const L = Math.max(...edges(b).filter((q) => q.n[0] * BACK[0] + q.n[1] * BACK[1] > 0.93).map((q) => q.L));
    const h = Math.max(11.5, b.h - 0.2);
    // Rear concourse pilasters & fascia
    for (let x = 2.0; x < L - 1.5; x += 8.0) back.box(x, x + 0.55, 0, h - 0.5, 0.05, 0.25, '#a8a298', S.stucco);
    back.box(-0.05, L + 0.05, h - 0.45, h + 0.1, -0.2, 0.24, TERRA, S.plain, true);
  }
}

/** Agricultural exhibition halls (Livestock Pavillion, Harvest Place & Fairgrounds barns). */
export function buildFairBarn(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.ribbed, colour: '#e2dacb', overhang: 0.65 });
  const eave = b.parts?.length ? Math.min(...b.parts.map((p) => p[5] ?? b.h)) : b.h;
  const h = Math.max(2.9, Math.min(b.h - 0.2, eave));
  const doorH = Math.min(3.3, h - 0.35);
  const longEdges = edges(b).filter((e) => e.L >= 20).sort((a, c) => c.L - a.L).slice(0, 4);
  for (const e of longEdges) {
    const f = Frame.wall(m, b, e.n, ox, oz, base);
    if (!f) continue;
    const fac = new Facade(f);
    // Barn-red lower wainscot & flush eave trim band
    f.box(0, e.L, -0.3, 1.05, 0.04, 0.14, BARN_RED, S.ribbed);
    f.box(-0.05, e.L + 0.05, h - 0.32, h + 0.04, 0.04, 0.18, BARN_RED, S.plain, true);
    // Wide sliding barn doors & clerestory windows (only when eave height allows)
    const mid = e.L * 0.5;
    if (e.L > 30) {
      for (const dx of [mid - 14, mid, mid + 14]) {
        if (dx - 2.4 > 1.5 && dx + 2.4 < e.L - 1.5) {
          f.box(dx - 2.4, dx + 2.4, 0, doorH, 0.06, 0.18, DOOR_DARK, S.ribbed);
          f.box(dx - 2.55, dx + 2.55, doorH, doorH + 0.2, 0.06, 0.24, WHITE, S.plain, true);
        }
      }
      if (h >= 4.4) {
        const wins: [number, number][] = [];
        for (let x = 3.5; x < e.L - 4.0; x += 6.5) wins.push([x, x + 2.1]);
        fac.win(wins, h - 1.25, h - 0.5, WHITE);
      }
    } else {
      f.box(mid - 2.5, mid + 2.5, 0, doorH, 0.06, 0.18, DOOR_DARK, S.ribbed);
      f.box(mid - 2.65, mid + 2.65, doorH, doorH + 0.2, 0.06, 0.24, WHITE, S.plain, true);
    }
  }
}
