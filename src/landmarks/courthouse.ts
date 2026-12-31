/**
 * Bingham County Courthouse (501 N Maple St, osm-w1287391972).
 * Footprint and height: lidar / OSM. Exterior palette, precast ribbon window surrounds,
 * sloped cream entry canopy, 2nd-story curtain wall, blank monumental entrance pier,
 * and front flagpole: grounded in public exterior photos of 501 N Maple St.
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse } from '../engine/house';
import { S } from '../engine/surfaces';
import { edges, Facade, Frame, rgb } from './kit';

const STONE = '#c8bda8';
const PIER = '#bdb29d';
const FRAME = '#9c9486';
const COPING = '#8b8376';
const AWNING = '#e8e1d2';
const BRONZE = '#3d3730';
const POLE = '#eceae4';

function ribbonBand(f: Frame, fac: Facade, x0: number, x1: number, y0: number, y1: number) {
  if (x1 - x0 < 3.2) return;
  // Precast concrete surround projecting slightly proud of the stone wall
  f.box(x0 - 0.18, x1 + 0.18, y1, y1 + 0.24, 0.08, 0.34, FRAME, S.plain, true);
  f.box(x0 - 0.18, x1 + 0.18, y0 - 0.2, y0, 0.08, 0.34, FRAME, S.plain, false);
  f.box(x0 - 0.22, x0, y0 - 0.2, y1 + 0.24, 0.08, 0.34, FRAME, S.plain);
  f.box(x1, x1 + 0.22, y0 - 0.2, y1 + 0.24, 0.08, 0.34, FRAME, S.plain);
  // Recessed dark ribbon glazing with regular vertical concrete/bronze mullions
  fac.slit(x0, x1, y0, y1);
  const bays = Math.max(2, Math.round((x1 - x0) / 2.3));
  const step = (x1 - x0) / bays;
  for (let i = 1; i < bays; i++) {
    const mx = x0 + i * step;
    f.box(mx - 0.11, mx + 0.11, y0, y1, 0.12, 0.28, FRAME, S.plain);
  }
}

export function buildCourthouse(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: STONE, overhang: 0 });
  const h = Math.max(8.2, b.h - 0.1);
  const SE: [number, number] = [0.78, 0.62];
  const NW: [number, number] = [-0.78, -0.62];
  const NE: [number, number] = [0.62, -0.79];
  const SW: [number, number] = [-0.62, 0.79];

  const dressWing = (dir: [number, number], rank: number, withEntry = false) => {
    const es = edges(b).filter((q) => q.n[0] * dir[0] + q.n[1] * dir[1] > 0.93).sort((p, q) => q.L - p.L);
    const edge = es[rank];
    if (!edge || edge.L < 12) return;
    const f = Frame.wall(m, b, dir, ox, oz, base, 0, rank);
    if (!f) return;
    const fac = new Facade(f);
    const L = edge.L;
    // Roof parapet coping & base plinth
    f.box(-0.05, L + 0.05, h - 0.22, h + 0.18, -0.3, 0.24, COPING, S.plain, true, true);
    f.box(0, L, -0.35, 0.55, 0.04, 0.18, '#a69d8f', S.stucco);

    if (withEntry && L > 28) {
      // Main Maple St entrance composition: left ribbon wing + recessed glass lobby + cream awning + right monumental pier
      const lobby0 = L * 0.48;
      const lobby1 = lobby0 + 9.2;
      const pier1 = Math.min(L - 0.6, lobby1 + 6.4);

      ribbonBand(f, fac, 2.2, lobby0 - 1.4, 1.35, 3.1);
      ribbonBand(f, fac, 2.2, lobby0 - 1.4, 5.15, 6.95);

      // Recessed dark glass ground lobby & 2nd-story curtain wall
      fac.shop(lobby0 + 0.3, lobby1 - 0.3, 0.1, 3.35, BRONZE);
      fac.slit(lobby0 + 0.2, lobby1 - 0.2, 4.75, h - 1.05);
      for (let mx = lobby0 + 1.8; mx < lobby1 - 0.8; mx += 1.6) {
        f.box(mx - 0.05, mx + 0.05, 4.75, h - 1.05, 0.12, 0.2, BRONZE, S.plain);
      }
      // Sloped ribbed cream metal entry canopy awning
      f.slab(
        [
          [lobby0 - 0.1, 3.35],
          [lobby1 + 0.1, 3.35],
          [lobby1 + 0.1, 4.65],
          [lobby0 - 0.1, 4.65],
        ],
        0.1,
        2.3,
        AWNING,
        S.ribbed,
      );
      // Dark bronze entrance fascia under awning
      f.box(lobby0 - 0.1, lobby1 + 0.1, 3.18, 3.38, 0.12, 2.34, BRONZE, S.plain, true);
      // Concrete entry apron
      f.box(lobby0 - 1.8, pier1 + 0.4, -0.35, 0.14, 0.1, 3.6, '#cbc5b9', S.stucco);

      // Monumental cast-stone pier to the right of the entry with bronze lettering band
      f.box(lobby1, pier1, -0.35, h + 0.35, 0.05, 1.15, PIER, S.stucco, false, true);
      f.box(lobby1 - 0.05, pier1 + 0.05, h + 0.15, h + 0.45, 0, 1.22, COPING, S.plain, true, true);
      f.quad(lobby1 + 0.7, pier1 - 0.7, 3.55, 4.55, 1.18, rgb(BRONZE), S.plain);
      f.quad(lobby1 + 0.82, pier1 - 0.82, 3.67, 4.43, 1.2, rgb(PIER), S.plain);
      f.quad(lobby1 + 1.0, pier1 - 1.0, 4.12, 4.26, 1.21, rgb(BRONZE), S.plain);
      f.quad(lobby1 + 1.0, pier1 - 1.0, 3.84, 3.98, 1.21, rgb(BRONZE), S.plain);

      // Tall white flagpole with gold finial & stylized flag in front of the entry plaza
      f.post(lobby0 - 0.9, 3.1, 0, 13.4, 0.08, 0.04, POLE, S.plain, 6);
      f.box(lobby0 - 1.02, lobby0 - 0.78, 13.38, 13.62, 2.98, 3.22, '#d4b256', S.plain, true, true);
      f.box(lobby0 - 0.85, lobby0 + 1.05, 12.15, 13.25, 3.07, 3.13, '#b83c38', S.plain, true, true);
      f.box(lobby0 - 0.85, lobby0 - 0.12, 12.68, 13.26, 3.06, 3.14, '#2f4b7c', S.plain, true, true);
      f.box(lobby0 - 1.35, lobby0 - 0.45, -0.3, 0.25, 2.65, 3.55, '#b6afa2', S.stucco);
      // Civic plaza benches & warm dusk-glowing bollard lights flanking the entry apron
      for (const bx of [lobby0 + 1.1, lobby1 - 2.6]) {
        f.box(bx, bx + 1.55, 0.46, 0.54, 2.72, 3.16, BRONZE, S.plain, true, true);
        f.box(bx, bx + 1.55, 0.54, 0.86, 2.70, 2.78, BRONZE, S.plain, true, true);
        f.box(bx + 0.12, bx + 0.24, 0.14, 0.46, 2.74, 3.12, '#4a4e54', S.plain);
        f.box(bx + 1.31, bx + 1.43, 0.14, 0.46, 2.74, 3.12, '#4a4e54', S.plain);
      }
      for (const lx of [lobby0 - 1.55, pier1 + 0.15]) {
        f.box(lx - 0.11, lx + 0.11, 0.14, 0.96, 3.15, 3.37, BRONZE, S.plain, false, true);
        f.box(lx - 0.09, lx + 0.09, 0.86, 1.04, 3.17, 3.35, '#fed683', S.plain, true, true);
        f.box(lx - 0.12, lx + 0.12, 1.04, 1.10, 3.14, 3.38, BRONZE, S.plain, true, true);
      }
      // Landscaped mulch & evergreen shrub beds flanking the front entry plaza
      for (const [sx0, sx1] of [[Math.max(1.2, lobby0 - 5.2), lobby0 - 2.0], [pier1 + 0.6, Math.min(L - 1.2, pier1 + 4.4)]]) {
        if (sx1 - sx0 < 1.6) continue;
        f.box(sx0, sx1, -0.25, 0.12, 0.25, 2.25, '#4c3e31', S.stucco, false, true);
        const mid = (sx0 + sx1) / 2;
        for (const oxs of [sx0 + 0.65, mid, sx1 - 0.65]) {
          f.blob(oxs, 0.42, 1.25, 0.58, 0.42, 0.54, '#44623d', 0, 0.02, 7, 4);
        }
      }
      // Precast concrete parking wheel-stops along the front civic lot edge
      for (let px = Math.max(1.5, lobby0 - 6.0); px + 1.8 < Math.min(L - 1.5, pier1 + 6.5); px += 3.1) {
        if (px + 1.8 > lobby0 - 1.6 && px < pier1 + 0.6) continue;
        f.box(px, px + 1.8, -0.2, 0.14, 5.1, 5.32, '#c8c3b8', S.plain, false, true);
      }
      // Remaining wall right of pier, if any
      if (L - pier1 > 4.5) {
        ribbonBand(f, fac, pier1 + 1.4, L - 2.0, 1.35, 3.1);
        ribbonBand(f, fac, pier1 + 1.4, L - 2.0, 5.15, 6.95);
      }
    } else {
      // Standard civic ribbon-window wings
      ribbonBand(f, fac, 2.2, L - 2.2, 1.35, 3.1);
      ribbonBand(f, fac, 2.2, L - 2.2, 5.15, 6.95);
    }
  };

  dressWing(SE, 0, true);
  dressWing(SE, 1, false);
  dressWing(SE, 2, false);
  dressWing(NW, 0, false);
  dressWing(NW, 1, false);
  dressWing(NW, 2, false);
  dressWing(NE, 0, false);
  dressWing(SW, 0, false);
}
