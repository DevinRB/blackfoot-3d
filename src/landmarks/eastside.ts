/**
 * East-of-the-tracks Blackfoot landmarks grounded in public exterior photos:
 * - Blackfoot High School (870 S Fisher St, osm-w120480131)
 * - Blackfoot Heritage Sixth Grade Center (50 S Shilling Ave, osm-w444659722)
 * - Hawker Funeral Home (132 S Shilling Ave, osm-w591894507)
 * - Rupe's Burgers (osm-w444659984)
 * - White Eagle Drive-Thru (70 SE Main St, osm-w444659720)
 * Footprints and measured heights come from OSM/lidar; no corporate logos are copied.
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse } from '../engine/house';
import { S } from '../engine/surfaces';
import { edges, Facade, Frame, rgb } from './kit';

function winRow(fac: Facade, x0: number, x1: number, y0: number, y1: number, n: number, gap: number, frame: string, lintel?: string) {
  const total = x1 - x0;
  if (total < 1.2 || n < 1) return;
  const w = (total - gap * (n - 1)) / n;
  if (w < 0.45) return;
  const spans: [number, number][] = [];
  for (let i = 0; i < n; i++) spans.push([x0 + i * (w + gap), x0 + i * (w + gap) + w]);
  fac.win(spans, y0, y1, frame, lintel);
}

function dressEdges(
  m: Mesher,
  b: Building,
  ox: number,
  oz: number,
  base: number,
  dir: [number, number],
  maxRank: number,
  minLen: number,
  fn: (f: Frame, fac: Facade, L: number, rank: number) => void,
) {
  const es = edges(b)
    .filter((q) => q.n[0] * dir[0] + q.n[1] * dir[1] > 0.9)
    .sort((p, q) => q.L - p.L);
  for (let rank = 0; rank < Math.min(maxRank, es.length); rank++) {
    const edge = es[rank];
    if (!edge || edge.L < minLen) continue;
    const f = Frame.wall(m, b, dir, ox, oz, base, 0, rank);
    if (!f) continue;
    fn(f, new Facade(f), edge.L, rank);
  }
}

/** Blackfoot High School (870 S Fisher St): warm tan brick campus, Bronco-green steel Student Center portal & courtyard monument. */
export function buildHighSchool(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const TAN_BRICK = '#b89168';
  const BRONCO = '#1d5e3a';
  const STEEL = '#8a96a0';
  const COPING = '#4e545a';
  const PLINTH = '#c9c1b2';
  const BRONZE = '#3d342c';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: TAN_BRICK, overhang: 0 });
  const h = Math.max(7.4, b.h - 0.1);
  const dirs: [number, number][] = [[-0.77, -0.64], [0.77, 0.64], [-0.63, 0.77], [0.63, -0.77]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 3, 14, (f, fac, L, rank) => {
      f.box(-0.05, L + 0.05, h - 0.25, h + 0.2, -0.25, 0.22, COPING, S.plain, true, true);
      f.box(0, L, -0.35, 0.55, 0.04, 0.16, PLINTH, S.stucco);

      if (dIdx === 0 && rank === 0 && L > 28) {
        // Student Center grand entrance facing S Fisher St: cantilevered corrugated steel canopy + Bronco-green angled portal
        const c0 = L * 0.28, c1 = Math.min(L - 3.0, c0 + 18.0);
        const mid = (c0 + c1) * 0.5;
        // Cantilevered corrugated silver-blue steel fascia & soffit
        f.box(c0 - 1.2, c1 + 1.2, h - 1.45, h + 0.35, 0.1, 3.6, STEEL, S.ribbed, true, true);
        f.box(c0 - 1.2, c1 + 1.2, h - 1.55, h - 1.42, 0.1, 3.62, '#3a4248', S.plain, true);
        // Upper clerestory curtain wall band
        fac.slit(c0 + 0.4, mid - 2.6, 3.4, h - 1.65);
        for (let mx = c0 + 2.2; mx < mid - 3.0; mx += 1.8) {
          f.box(mx - 0.06, mx + 0.06, 3.4, h - 1.65, 0.12, 0.22, STEEL, S.plain);
        }
        // Bronco-green steel entry portal piers & recessed glass vestibule
        f.box(mid - 2.4, mid - 1.55, 0, h - 1.45, 0.12, 1.35, BRONCO, S.ribbed);
        f.box(mid + 1.55, mid + 2.4, 0, h - 1.45, 0.12, 1.35, BRONCO, S.ribbed);
        f.box(mid - 2.4, mid + 2.4, 3.5, 4.35, 0.12, 1.4, BRONCO, S.ribbed, true);
        fac.shop(mid - 1.5, mid + 1.5, 0.05, 3.5, BRONZE);
        // Concrete entry plaza + Bronco monument plinth & granite tablets
        f.box(c0 - 2.5, c1 + 2.5, -0.3, 0.12, 0.1, 5.6, '#d0cbc0', S.stucco);
        f.box(c1 - 3.8, c1 - 1.6, 0.12, 0.65, 3.2, 4.6, '#9c968a', S.stucco, false, true);
        f.box(c1 - 3.1, c1 - 2.3, 0.65, 2.35, 3.6, 4.2, BRONZE, S.plain); // stylized bronze monument
        for (const tx of [c1 - 5.2, c1 - 4.4, c1 - 1.0, c1 - 0.2]) {
          f.box(tx - 0.3, tx + 0.3, 0.12, 1.45, 3.6, 3.9, '#c7bfb0', S.stucco);
        }
        // Tall campus flagpole with gold finial & US flag + courtyard benches & warm dusk bollards
        const fpX = c0 + 1.8;
        f.post(fpX, 4.2, 0.12, 12.6, 0.08, 0.04, '#e6e4de', S.plain, 6);
        f.box(fpX - 0.11, fpX + 0.11, 12.58, 12.80, 4.09, 4.31, '#d4b256', S.plain, true, true);
        f.box(fpX + 0.04, fpX + 1.85, 11.45, 12.48, 4.17, 4.23, '#b83c38', S.plain, true, true);
        f.box(fpX + 0.04, fpX + 0.72, 11.94, 12.49, 4.16, 4.24, '#2f4b7c', S.plain, true, true);
        for (const bx of [c0 - 1.2, c1 + 0.4]) {
          f.box(bx, bx + 1.5, 0.46, 0.54, 4.2, 4.65, '#3b4248', S.plain, true, true);
          f.box(bx, bx + 1.5, 0.54, 0.86, 4.18, 4.26, '#3b4248', S.plain, true, true);
          f.box(bx + 0.12, bx + 0.24, 0.12, 0.46, 4.24, 4.60, '#2a2e33', S.plain);
          f.box(bx + 1.26, bx + 1.38, 0.12, 0.46, 4.24, 4.60, '#2a2e33', S.plain);
        }
        for (const lx of [c0 - 2.1, c1 + 2.2]) {
          f.box(lx - 0.11, lx + 0.11, 0.12, 0.94, 4.75, 4.97, '#34383e', S.plain, false, true);
          f.box(lx - 0.09, lx + 0.09, 0.84, 1.02, 4.77, 4.95, '#fed683', S.plain, true, true);
          f.box(lx - 0.12, lx + 0.12, 1.02, 1.08, 4.74, 4.98, '#34383e', S.plain, true, true);
        }
        // Twin-head campus parking-lot dusk light poles flanking the front lot
        for (const px of [c0 - 5.5, c1 + 5.5]) {
          f.box(px - 0.24, px + 0.24, -0.2, 0.55, 9.26, 9.74, '#b8b2a6', S.stucco, false, true);
          f.post(px, 9.5, 0.55, 8.2, 0.09, 0.06, '#34383e', S.plain, 6);
          f.box(px - 0.95, px + 0.95, 8.12, 8.26, 9.38, 9.62, '#34383e', S.plain, true, true);
          f.box(px - 0.92, px - 0.42, 8.04, 8.14, 9.34, 9.66, '#fed683', S.plain, true, true);
          f.box(px + 0.42, px + 0.92, 8.04, 8.14, 9.34, 9.66, '#fed683', S.plain, true, true);
        }
        // Classroom windows on flanking brick wings
        if (c0 > 5.5) fac.slit(2.0, c0 - 2.0, 1.4, 3.0);
        if (L - c1 > 5.5) fac.slit(c1 + 2.0, L - 2.0, 1.4, 3.0);
      } else {
        // Rear athletic field: 4-tier aluminum bleachers facing field (+z), Bronco-green scoreboard, painted yard lines, benches & twin yellow goalposts
        if (dIdx === 1 && rank === 0 && L > 22) {
          const mid = L * 0.5;
          const b0 = mid - 7.5, b1 = mid + 7.5;
          for (let tier = 0; tier < 4; tier++) {
            const ty = 0.48 + tier * 0.46;
            const tz = 13.36 - tier * 0.72;
            f.box(b0, b1, ty, ty + 0.08, tz, tz + 0.42, '#cfd4d8', S.plain, true, true);
            f.box(b0, b1, ty - 0.14, ty, tz + 0.12, tz + 0.24, '#565c62', S.plain);
          }
          for (const sx of [b0 + 0.6, mid, b1 - 0.6]) {
            f.box(sx - 0.10, sx + 0.10, -0.1, 1.9, 11.1, 11.4, '#464c52', S.plain);
          }
          // Compact athletic scoreboard frame (readable from both school and field sides)
          const sbx = b1 + 4.5;
          f.post(sbx - 1.5, 13.0, -0.2, 4.4, 0.09, 0.09, '#3a4046', S.plain, 6);
          f.post(sbx + 1.5, 13.0, -0.2, 4.4, 0.09, 0.09, '#3a4046', S.plain, 6);
          f.box(sbx - 2.1, sbx + 2.1, 2.35, 4.35, 12.88, 13.14, BRONCO, S.plain, true, true);
          for (const [z0, z1, gz0, gz1] of [[12.84, 12.90, 12.82, 12.86], [13.12, 13.18, 13.16, 13.20]] as const) {
            f.box(sbx - 1.9, sbx + 1.9, 2.55, 3.85, z0, z1, '#22262a', S.plain, true, true);
            f.box(sbx - 1.4, sbx - 0.4, 2.95, 3.45, gz0, gz1, '#fed683', S.plain, true, true);
            f.box(sbx + 0.4, sbx + 1.4, 2.95, 3.45, gz0, gz1, '#fed683', S.plain, true, true);
          }
          // Team player benches along the near sideline
          for (const tbx of [mid - 5.5, mid + 1.5]) {
            f.box(tbx, tbx + 4.0, 0.42, 0.50, 14.9, 15.32, '#cfd4d8', S.plain, true, true);
            f.box(tbx + 0.35, tbx + 0.50, -0.05, 0.42, 14.96, 15.26, '#464c52', S.plain);
            f.box(tbx + 3.50, tbx + 3.65, -0.05, 0.42, 14.96, 15.26, '#464c52', S.plain);
          }
          // Painted athletic turf sidelines, end lines & yard stripes (z = 16.5..41.5, x = mid - 22..mid + 22)
          const fx0 = mid - 22.0, fx1 = mid + 22.0, fz0 = 16.5, fz1 = 41.5;
          const LINE = '#f4f4ef';
          f.box(fx0, fx1, 0.04, 0.085, fz0 - 0.12, fz0 + 0.12, LINE, S.plain, true, true);
          f.box(fx0, fx1, 0.04, 0.085, fz1 - 0.12, fz1 + 0.12, LINE, S.plain, true, true);
          for (let yi = 0; yi <= 8; yi++) {
            const yx = fx0 + yi * ((fx1 - fx0) / 8);
            f.box(yx - 0.10, yx + 0.10, 0.04, 0.085, fz0, fz1, LINE, S.plain, true, true);
          }
          // Twin bright-yellow steel H-frame football goalposts at both ends of the field
          const GOAL = '#e6c232';
          const gcz = (fz0 + fz1) * 0.5;
          for (const gx of [fx0 - 0.4, fx1 + 0.4]) {
            f.post(gx, gcz, -0.1, 3.05, 0.085, 0.085, GOAL, S.plain, 6);
            f.box(gx - 0.09, gx + 0.09, 2.98, 3.14, gcz - 2.8, gcz + 2.8, GOAL, S.plain, true, true);
            f.post(gx, gcz - 2.74, 3.05, 7.35, 0.07, 0.07, GOAL, S.plain, 6);
            f.post(gx, gcz + 2.74, 3.05, 7.35, 0.07, 0.07, GOAL, S.plain, 6);
          }
        }
        // Rhythmic classroom ribbon windows & subtle brick pilasters on campus wings
        const span = L - 4.0;
        const bays = Math.max(2, Math.round(span / 8.5));
        const step = span / bays;
        for (let i = 0; i < bays; i++) {
          const x0 = 2.0 + i * step + 0.7;
          const x1 = 2.0 + (i + 1) * step - 0.7;
          if (x1 - x0 < 2.2) continue;
          fac.slit(x0, x1, 1.5, 3.1);
          if (h > 6.8) fac.slit(x0, x1, 4.6, 6.2);
          f.box(x0 - 0.6, x0 - 0.15, 0.55, h - 0.25, 0.04, 0.22, '#a7815b', S.brick);
        }
      }
    });
  });
}

/** Blackfoot Heritage Sixth Grade Center (50 S Shilling Ave): historic 2-story red-tan brick schoolhouse with stone base & pilasters. */
export function buildSixthGradeCenter(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#9f6d58';
  const PILASTER = '#92614d';
  const STONE = '#c6bfb0';
  const TRIM = '#eeeae0';
  const DOOR = '#4a201b';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0 });
  const h = Math.max(9.2, b.h - 0.1);
  const dirs: [number, number][] = [[-0.63, 0.78], [0.63, -0.78], [0.78, 0.63], [-0.78, -0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 14, (f, fac, L, rank) => {
      // Raised pale stone basement plinth & continuous stone parapet coping
      f.box(0, L, -0.35, 1.25, 0.04, 0.22, STONE, S.stucco);
      f.box(-0.05, L + 0.05, h - 0.3, h + 0.2, -0.2, 0.28, STONE, S.plain, true, true);
      f.box(0, L, h - 1.05, h - 0.85, 0.04, 0.2, STONE, S.plain);

      if (dIdx === 0 && rank === 0 && L > 30) {
        // Projecting central historic entrance bay facing S Shilling Ave
        const mid = L * 0.5;
        f.box(mid - 3.4, mid + 3.4, -0.35, h + 0.55, 0.05, 0.85, PILASTER, S.brick, false, true);
        f.box(mid - 3.55, mid + 3.55, h + 0.35, h + 0.65, 0, 0.95, STONE, S.plain, true, true);
        // Stone steps & recessed maroon double entry doors + limestone transom plaque
        f.box(mid - 2.3, mid + 2.3, -0.3, 0.55, 0.85, 2.4, STONE, S.stucco);
        f.box(mid - 1.5, mid + 1.5, 0.55, 3.25, 0.72, 0.88, DOOR, S.plain);
        f.quad(mid - 1.35, mid + 1.35, 3.4, 4.3, 0.9, rgb(STONE), S.plain);
        f.quad(mid - 1.15, mid + 1.15, 3.65, 4.05, 0.92, rgb('#3c3934'), S.plain);
        // Upper 3-gang window over entry
        winRow(fac, mid - 1.8, mid + 1.8, 5.2, 7.6, 3, 0.16, TRIM, STONE);
        // Flanking symmetrical 2-story classroom wings with vertical brick pilasters
        for (const [w0, w1] of [[2.2, mid - 4.4], [mid + 4.4, L - 2.2]]) {
          const bays = Math.max(2, Math.round((w1 - w0) / 5.4));
          const step = (w1 - w0) / bays;
          for (let i = 0; i < bays; i++) {
            const bx0 = w0 + i * step + 0.55;
            const bx1 = w0 + (i + 1) * step - 0.55;
            if (bx1 - bx0 < 2.2) continue;
            winRow(fac, bx0, bx1, 1.8, 4.2, 3, 0.15, TRIM, STONE);
            winRow(fac, bx0, bx1, 5.2, 7.6, 3, 0.15, TRIM, STONE);
            f.box(bx0 - 0.55, bx0 - 0.1, 1.25, h - 0.85, 0.05, 0.28, PILASTER, S.brick);
          }
          f.box(w1 - 0.45, w1, 1.25, h - 0.85, 0.05, 0.28, PILASTER, S.brick);
        }
      } else {
        // Side & rear 2-story brick classroom bays
        const bays = Math.max(2, Math.round((L - 4) / 6.2));
        const step = (L - 4) / bays;
        for (let i = 0; i < bays; i++) {
          const bx0 = 2.0 + i * step + 0.6;
          const bx1 = 2.0 + (i + 1) * step - 0.6;
          if (bx1 - bx0 < 2.2) continue;
          winRow(fac, bx0, bx1, 1.8, 4.1, 2, 0.2, TRIM, STONE);
          winRow(fac, bx0, bx1, 5.2, 7.5, 2, 0.2, TRIM, STONE);
        }
      }
    });
  });
}

/** Hawker Funeral Home (132 S Shilling Ave): historic curved red-brown brick rotunda (former tabernacle) with flat classical cornice, oval frieze dormers & arched white entry pediment. */
export function buildHawkerFuneralHome(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const RED_BRICK = '#924e3e';
  const PILASTER = '#834335';
  const WHITE = '#f2f0ea';
  const DARK = '#35383c';
  const DOME = '#5a5e63';

  // Suppress jagged lidar gabled parts so the historic flat-parapet rotunda roofline reads cleanly
  const h = 8.4;
  const flatB: Building = { ...b, parts: undefined, h };
  buildHouse(m, flatB, ox, oz, base, { bare: true, wall: S.brick, colour: RED_BRICK, overhang: 0 });

  // Subtle low octagonal dome cap centered on the roof behind the white classical parapet
  const cx = b.ring.reduce((s, p) => s + p[0], 0) / b.ring.length - ox;
  const cz = b.ring.reduce((s, p) => s + p[1], 0) / b.ring.length - oz;
  const Y = b.y - base;
  const domeR = 9.5, domeBaseY = Y + h + 0.05, domeTopY = Y + h + 1.45;
  const domeC = rgb(DOME);
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * domeR, z0 = cz + Math.sin(a0) * domeR;
    const x1 = cx + Math.cos(a1) * domeR, z1 = cz + Math.sin(a1) * domeR;
    const tx0 = cx + Math.cos(a0) * 2.8, tz0 = cz + Math.sin(a0) * 2.8;
    const tx1 = cx + Math.cos(a1) * 2.8, tz1 = cz + Math.sin(a1) * 2.8;
    m.poly([[x0, domeBaseY, z0], [x1, domeBaseY, z1], [tx1, domeTopY, tz1], [tx0, domeTopY, tz0]], domeC, S.plain);
  }

  const allE = edges(flatB);
  const frontDir: [number, number] = [-0.64, 0.77];
  let mainEntryIdx = -1, bestFrontL = 0;
  allE.forEach((w, idx) => {
    if (w.n[0] * frontDir[0] + w.n[1] * frontDir[1] > 0.9 && w.L > bestFrontL) {
      bestFrontL = w.L;
      mainEntryIdx = idx;
    }
  });

  allE.forEach((w, idx) => {
    if (w.L < 1.2) return;
    const e: [number, number] = [(w.right[0] - w.left[0]) / w.L, (w.right[1] - w.left[1]) / w.L];
    const f = new Frame(m, [w.left[0] - ox, flatB.y - base, w.left[1] - oz], e, w.n);
    const fac = new Facade(f);
    const L = w.L;
    // Continuous 360-degree crisp white stone base & classical white roofline cornice on EVERY rotunda facet
    f.box(-0.08, L + 0.08, -0.35, 0.78, 0.04, 0.22, WHITE, S.plain);
    f.box(-0.12, L + 0.12, h - 0.38, h + 0.22, -0.2, 0.38, WHITE, S.plain, true, true);
    // Corner vertical brick pilaster tying facets cleanly together
    f.box(-0.14, 0.14, 0.78, h - 0.38, 0.04, 0.24, PILASTER, S.brick);

    if (idx === mainEntryIdx && L > 16) {
      // Projecting central brick entrance pavilion facing S Shilling Ave
      const mid = L * 0.5;
      f.box(mid - 3.9, mid + 3.9, -0.35, h - 0.55, 0.05, 1.15, RED_BRICK, S.brick, false, true);
      f.box(mid - 4.05, mid + 4.05, h - 0.72, h - 0.32, 0.05, 1.28, WHITE, S.plain, true, true);
      for (const dx of [-1.7, 0, 1.7]) {
        f.box(mid + dx - 0.42, mid + dx + 0.42, h - 0.32, h + 0.25, 0.85, 1.12, WHITE, S.plain);
        f.quad(mid + dx - 0.26, mid + dx + 0.26, h - 0.22, h + 0.14, 1.14, rgb(DARK), S.plain);
      }
      f.box(mid - 2.9, mid + 2.9, 0.0, 3.65, 1.05, 1.28, WHITE, S.plain);
      fac.shop(mid - 2.2, mid + 2.2, 0.12, 3.25, WHITE);
      f.box(mid - 1.45, mid + 1.45, 3.65, 4.75, 1.08, 1.32, WHITE, S.plain);
      f.quad(mid - 0.62, mid + 0.62, 3.88, 4.5, 1.34, rgb(DARK), S.plain);
      for (const [w0, w1] of [[1.2, mid - 4.4], [mid + 4.4, L - 1.2]]) {
        if (w1 - w0 < 2.2) continue;
        const n = Math.max(2, Math.round((w1 - w0) / 2.35));
        const step = (w1 - w0) / n;
        winRow(fac, w0, w1, 1.15, 2.85, n, 0.22, WHITE);
        winRow(fac, w0, w1, 3.65, 5.25, n, 0.22, WHITE, WHITE);
        for (let i = 0; i < n; i++) {
          const cxBay = w0 + (i + 0.5) * step;
          f.quad(cxBay - 0.36, cxBay + 0.36, 3.05, 3.45, 0.09, rgb(WHITE), S.plain);
          f.box(cxBay - 0.52, cxBay + 0.52, 6.05, 7.55, 0.04, 0.26, WHITE, S.plain);
          f.quad(cxBay - 0.32, cxBay + 0.32, 6.25, 7.35, 0.28, rgb(DARK), S.plain);
          if (i > 0) f.box(w0 + i * step - 0.16, w0 + i * step + 0.16, 0.78, h - 0.38, 0.04, 0.24, PILASTER, S.brick);
        }
      }
    } else if (L >= 2.6) {
      const n = Math.max(1, Math.round((L - 0.9) / 2.6));
      const pad = Math.min(1.0, L * 0.16);
      const step = (L - pad * 2) / n;
      winRow(fac, pad, L - pad, 1.15, 2.85, n, 0.22, WHITE);
      winRow(fac, pad, L - pad, 3.65, 5.25, n, 0.22, WHITE, WHITE);
      for (let i = 0; i < n; i++) {
        const cxBay = pad + (i + 0.5) * step;
        f.quad(cxBay - 0.32, cxBay + 0.32, 3.05, 3.45, 0.09, rgb(WHITE), S.plain);
        f.box(cxBay - 0.48, cxBay + 0.48, 6.05, 7.45, 0.04, 0.24, WHITE, S.plain);
        f.quad(cxBay - 0.28, cxBay + 0.28, 6.25, 7.25, 0.26, rgb(DARK), S.plain);
        if (i > 0) f.box(pad + i * step - 0.15, pad + i * step + 0.15, 0.78, h - 0.38, 0.04, 0.22, PILASTER, S.brick);
      }
    }
  });
}

/** I.T. Stoddard Elementary (460 York Dr): mid-century buff brick schoolhouse with dark teal-green glazed entry portal, curtain-wall classroom wing & flagpole. */
export function buildStoddardElementary(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#b08f6e';
  const BRICK_TRIM = '#9b7b5c';
  const TEAL = '#264c46';
  const SPANDREL = '#2f5a53';
  const CONCRETE = '#d8d4ca';
  const METAL = '#b8bec2';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0 });
  const h = Math.min(7.8, Math.max(5.8, b.h - 0.4));
  const dirs: [number, number][] = [[0.63, -0.78], [-0.63, 0.78], [-0.78, -0.63], [0.78, 0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 10, (f, fac, L, rank) => {
      // Continuous pale concrete foundation band & crisp roofline coping
      f.box(0, L, -0.35, 0.78, 0.04, 0.18, CONCRETE, S.stucco);
      f.box(-0.05, L + 0.05, h - 0.22, h + 0.12, -0.15, 0.22, CONCRETE, S.plain, true, true);

      if ((dIdx === 0 || dIdx === 1) && rank === 0 && L > 45) {
        // Left taller buff-brick multi-purpose/gym wing (0..21 m)
        f.box(0, 21.0, h, h + 1.05, -0.15, 0.16, BRICK, S.brick, true, true);
        f.box(-0.05, 21.05, h + 0.95, h + 1.18, -0.18, 0.24, CONCRETE, S.plain, true, true);
        winRow(fac, 11.5, 16.2, 1.35, 3.1, 3, 0.14, '#3a4044', CONCRETE);
        f.quad(15.2, 17.8, 5.4, 5.85, 0.08, rgb(METAL), S.plain); // white masonry louver vent

        // Central recessed dark teal-green glazed entry portal & projecting brick fascia (21..28.5 m)
        const e0 = 21.2, e1 = 28.4;
        f.box(e0, e1, 4.15, 5.35, 0.05, 1.15, BRICK_TRIM, S.brick, true, true);
        f.box(e0 + 0.4, e1 - 0.4, -0.3, 0.45, 0.05, 1.85, CONCRETE, S.stucco);
        f.box(e0 + 0.5, e1 - 0.5, 0.45, 4.15, 0.04, 0.28, TEAL, S.plain);
        fac.shop(e0 + 0.9, e1 - 0.9, 0.5, 3.85, TEAL);

        // Tall silver flagpole out front of the entrance
        f.box(e1 - 0.65, e1 - 0.15, -0.3, 0.65, 3.1, 3.6, CONCRETE, S.stucco);
        f.box(e1 - 0.46, e1 - 0.34, 0.65, 10.6, 3.29, 3.41, METAL, S.plain);
        f.box(e1 - 0.50, e1 - 0.30, 10.58, 10.78, 3.25, 3.45, '#d4b256', S.plain, true, true);
        f.box(e1 - 0.36, e1 + 1.25, 9.65, 10.50, 3.32, 3.38, '#b83c38', S.plain, true, true);
        f.box(e1 - 0.36, e1 + 0.24, 10.05, 10.51, 3.31, 3.39, '#2f4b7c', S.plain, true, true);
        for (const lx of [e0 + 0.2, e1 + 1.2]) {
          f.box(lx - 0.10, lx + 0.10, -0.1, 0.88, 2.35, 2.55, '#34383e', S.plain, false, true);
          f.box(lx - 0.08, lx + 0.08, 0.78, 0.96, 2.37, 2.53, '#fed683', S.plain, true, true);
        }
        // Twin front parking-lot dusk light poles
        for (const px of [12.0, L - 5.5]) {
          f.box(px - 0.20, px + 0.20, -0.2, 0.48, 7.60, 8.00, CONCRETE, S.stucco, false, true);
          f.post(px, 7.8, 0.48, 7.2, 0.08, 0.05, '#34383e', S.plain, 6);
          f.box(px - 0.65, px + 0.65, 7.12, 7.24, 7.68, 7.92, '#34383e', S.plain, true, true);
          f.box(px - 0.62, px - 0.20, 7.05, 7.14, 7.65, 7.95, '#fed683', S.plain, true, true);
          f.box(px + 0.20, px + 0.62, 7.05, 7.14, 7.65, 7.95, '#fed683', S.plain, true, true);
        }

        // Right mid-century curtain-wall classroom wing (28.5..L-1.5 m)
        const w0 = 29.0, w1 = L - 1.5;
        f.box(w0, w1, 0.78, 1.55, 0.04, 0.14, SPANDREL, S.plain);
        f.box(w0, w1, 3.95, 5.15, 0.04, 0.14, SPANDREL, S.plain);
        const bays = Math.max(4, Math.round((w1 - w0) / 4.2));
        winRow(fac, w0, w1, 1.55, 3.95, bays, 0.16, METAL);
      } else if (L > 12) {
        // Side & rear classroom wings with teal-green spandrels & ribbon windows
        const bays = Math.max(2, Math.round((L - 4) / 4.8));
        f.box(1.8, L - 1.8, 0.78, 1.45, 0.04, 0.12, SPANDREL, S.plain);
        winRow(fac, 1.8, L - 1.8, 1.45, 3.75, bays, 0.18, METAL);
      }
    });
  });
}

/** Rupe's Burgers (osm-w444659984): iconic retro Blackfoot drive-in with wrap-around turquoise blue canopy & white steel posts. */
export function buildRupesBurgers(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#bfa284';
  const BLUE = '#2f92c8';
  const BLUE_DARK = '#2174a4';
  const WHITE = '#f4f3ee';
  const SIGN_TRIM = '#8c6e58';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0.2 });
  const dirs: [number, number][] = [[-0.64, 0.77], [0.61, -0.79], [-0.8, -0.6], [0.79, 0.61]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 10, (f, fac, L) => {
      // Iconic wrap-around turquoise-blue drive-in canopy (deeper over front & main side car stalls)
      const reach = dIdx < 2 ? 3.8 : 2.6;
      f.box(-0.6, L + 0.6, 2.75, 3.55, 0.05, reach, BLUE, S.ribbed, true, true);
      f.box(-0.6, L + 0.6, 2.66, 2.76, 0.05, reach + 0.04, WHITE, S.plain, true);
      f.box(-0.6, L + 0.6, 3.52, 3.62, 0.05, reach + 0.04, BLUE_DARK, S.plain, true);
      // Slim white steel canopy support posts along the outer drip line
      const posts = Math.max(2, Math.round(L / 5.5));
      for (let i = 0; i <= posts; i++) {
        const px = (i * L) / posts;
        f.post(px, reach - 0.25, 0, 2.75, 0.075, 0.075, WHITE, S.plain, 6);
      }
      // Walk-up order windows & retro glass front
      if (dIdx === 0) {
        fac.shop(2.2, L - 2.2, 0.9, 2.45, WHITE);
        // Retro pole-mounted white marquee sign rising above the turquoise canopy (original blank/striped face)
        const sx = L * 0.42;
        f.post(sx, reach - 0.15, 0, 4.1, 0.11, 0.11, '#3c4044', S.plain, 6);
        f.box(sx - 2.1, sx + 2.1, 3.7, 5.7, reach - 0.35, reach + 0.15, SIGN_TRIM, S.plain, false, true);
        f.quad(sx - 1.9, sx + 1.9, 3.88, 5.52, reach + 0.18, rgb(WHITE), S.plain);
        f.quad(sx - 1.4, sx + 1.4, 4.82, 5.12, reach + 0.2, rgb(BLUE_DARK), S.plain);
        f.quad(sx - 1.2, sx + 1.2, 4.3, 4.58, reach + 0.2, rgb(BLUE), S.plain);
      } else if (L > 12) {
        fac.slit(2.5, L - 2.5, 1.15, 2.4);
      }
    });
  });
}

/** White Eagle Drive-Thru (70 SE Main St): red/white/charcoal fuel canopy with bright soffit, fuel islands & drive-thru store. */
export function buildWhiteEagle(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const CREAM = '#dad4c8';
  const RED = '#b82222';
  const CHARCOAL = '#283038';
  const WHITE = '#f5f4f0';
  const SILVER = '#b8bec4';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: CREAM, overhang: 0 });
  const h = Math.max(4.4, b.h - 0.1);
  const dirs: [number, number][] = [[-0.78, -0.63], [0.63, -0.78], [-0.63, 0.78], [0.78, 0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 14, (f, fac, L) => {
      // Crisp crimson-red convenience store roof fascia
      f.box(-0.08, L + 0.08, h - 0.95, h + 0.15, -0.2, 0.3, RED, S.ribbed, true, true);
      f.box(-0.08, L + 0.08, h - 1.05, h - 0.93, 0.05, 0.34, WHITE, S.plain, true);

      if (dIdx === 0) {
        // Main SE Main St frontage: bright storefront glass + projecting red/white/charcoal fuel canopy & 2 pump islands
        fac.shop(3.0, L - 5.5, 0.15, 2.85, CHARCOAL);
        const c0 = 4.0, c1 = Math.min(L - 2.5, 22.0);
        // Projecting fuel canopy (red top stripe, white trim, charcoal ribbed fascia, bright white soffit)
        f.box(c0, c1, 4.15, 4.95, 1.8, 10.6, CHARCOAL, S.ribbed, true, true);
        f.box(c0 - 0.05, c1 + 0.05, 4.95, 5.22, 1.75, 10.65, RED, S.plain, true, true);
        f.box(c0 - 0.05, c1 + 0.05, 4.86, 4.96, 1.75, 10.66, WHITE, S.plain, true);
        // Glowing canopy soffit underside (odd blue bit = 251 triggers warm dusk glow!)
        f.box(c0 + 0.2, c1 - 0.2, 4.08, 4.16, 2.0, 10.4, '#f6f8fb', S.plain, true);
        // 4 silver steel canopy columns & 2 fuel pump islands with red bollards
        for (const px of [c0 + 3.2, c1 - 3.2]) {
          f.post(px, 3.6, 0, 4.15, 0.16, 0.16, SILVER, S.plain, 6);
          f.post(px, 8.8, 0, 4.15, 0.16, 0.16, SILVER, S.plain, 6);
          // Concrete island curb + fuel dispenser + red safety bollards
          f.box(px - 1.4, px + 1.4, 0, 0.18, 5.2, 7.2, '#c8c4bc', S.stucco);
          f.box(px - 0.55, px + 0.55, 0.18, 2.05, 5.8, 6.6, '#d8dde2', S.plain);
          f.box(px - 0.6, px + 0.6, 2.05, 2.28, 5.75, 6.65, RED, S.plain);
          f.post(px - 1.15, 6.2, 0.18, 1.15, 0.08, 0.08, RED, S.plain, 6);
          f.post(px + 1.15, 6.2, 0.18, 1.15, 0.08, 0.08, RED, S.plain, 6);
        }
      } else if (dIdx === 1) {
        // Drive-thru service side facing E Bridge St
        fac.slit(3.0, L - 3.0, 1.1, 2.65);
        f.box(L * 0.35, L * 0.65, 2.85, 3.15, 0.1, 1.8, RED, S.plain, true);
      }
    });
  });
}

/** Hardware store (51 S Spruce St, osm-w1282536082): pale gray stucco, crimson-red roof fascia coping, tall pitched central gable entry tower & red/white striped awnings (no corporate logos). */
export function buildAceHardware(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const STUCCO = '#cfd4d8';
  const RED = '#c42828';
  const WHITE = '#f4f3ee';
  const MULLION = '#bcc2c6';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: STUCCO, overhang: 0 });
  const h = Math.max(5.1, b.h - 0.1);
  const dirs: [number, number][] = [[0.62, -0.78], [-0.62, 0.78], [0.78, 0.63], [-0.78, -0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 12, (f, fac, L) => {
      // Continuous crimson-red parapet coping band along roofline
      f.box(0, L, h - 0.26, h + 0.12, -0.08, 0.16, RED, S.plain, true, true);

      if (dIdx === 0 && L > 28) {
        // Tall pitched central gable entrance tower rising cleanly above the storefront roofline
        const mid = L * 0.45;
        const tw = 11.4, x0 = mid - tw * 0.5, x1 = mid + tw * 0.5;
        f.box(x0, x1, 3.35, h + 0.9, 0.05, 0.65, STUCCO, S.stucco, true, true);
        f.box(x0, x0 + 0.75, 0, 3.35, 0.05, 0.65, STUCCO, S.stucco);
        f.box(x1 - 0.75, x1, 0, 3.35, 0.05, 0.65, STUCCO, S.stucco);
        // Pitched gable pediment triangle + crimson coping rakes
        f.slab([[x0 - 0.15, h + 0.85], [x1 + 0.15, h + 0.85], [mid, h + 2.35]], 0.02, 0.72, STUCCO, S.stucco, true);
        f.slab([[x0 - 0.22, h + 0.85], [mid, h + 2.48], [mid, h + 2.22], [x0 - 0.08, h + 0.65]], 0.0, 0.82, RED, S.plain, true);
        f.slab([[x1 + 0.22, h + 0.85], [x1 + 0.08, h + 0.65], [mid, h + 2.22], [mid, h + 2.48]], 0.0, 0.82, RED, S.plain, true);
        // Clean red architectural accent bar on tower face (original geometric motif, no corporate logo)
        f.box(mid - 2.6, mid + 2.6, h - 0.15, h + 0.22, 0.65, 0.76, RED, S.plain);
        // Wide silver-mullioned glazed double-door storefront entry
        fac.shop(x0 + 0.8, x1 - 0.8, 0.12, 3.25, MULLION);
        f.box(x0 - 0.1, x1 + 0.1, 3.25, 3.48, 0.05, 0.72, MULLION, S.plain);

        // Red-and-white striped awnings over left retail/garden windows
        const aw0 = 1.2, aw1 = x0 - 0.6;
        if (aw1 - aw0 > 3.5) {
          fac.shop(aw0 + 0.4, aw1 - 0.4, 0.4, 2.95, '#464a4e');
          const stripes = Math.max(6, Math.round((aw1 - aw0) / 0.75));
          const sw = (aw1 - aw0) / stripes;
          for (let i = 0; i < stripes; i++) {
            const sx0 = aw0 + i * sw, sx1 = sx0 + sw;
            const col = i % 2 === 0 ? RED : WHITE;
            f.box(sx0, sx1, 3.05, 3.85, 0.05, 1.35, col, S.plain, true);
          }
        }
        // Neat stacked outdoor garden-center pallets along the right apron
        const palColors = ['#d8d4ca', '#a86e54', '#5b6672', '#c8b698'];
        for (let i = 0; i < 4; i++) {
          const px0 = x1 + 2.2 + i * 2.55;
          if (px0 + 1.8 > L - 1.0) break;
          f.box(px0, px0 + 1.65, 0.0, 0.16, 0.8, 2.05, '#9e8466', S.batten);
          f.box(px0 + 0.06, px0 + 1.59, 0.16, 1.05 + (i % 2) * 0.22, 0.86, 1.98, palColors[i % palColors.length], S.stucco);
        }
      }
    });
  });
}

/** Southeast Idaho neighborhood chapel/meetinghouse: warm red-tan brick, pale stone plinth, tall narrow chapel windows, white-columned entry portico & slender tapered white steeple. */
export function buildChapel(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#a26854';
  const STONE = '#dedad0';
  const WHITE = '#f4f2ec';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0.35 });
  const eave = Math.min(5.2, Math.max(3.8, b.h * 0.56));
  const fDir: [number, number] = b.front ?? [1, 0];

  // Dress major exterior walls with pale stone plinth, tall narrow chapel windows & white-columned entry portico
  const allE = edges(b);
  let entryIdx = -1, bestL = 0;
  allE.forEach((w, idx) => {
    if (w.n[0] * fDir[0] + w.n[1] * fDir[1] > 0.75 && w.L > bestL) {
      bestL = w.L;
      entryIdx = idx;
    }
  });

  allE.forEach((w, idx) => {
    if (w.L < 5.0) return;
    const e: [number, number] = [(w.right[0] - w.left[0]) / w.L, (w.right[1] - w.left[1]) / w.L];
    const f = new Frame(m, [w.left[0] - ox, b.y - base, w.left[1] - oz], e, w.n);
    const fac = new Facade(f);
    const L = w.L;
    f.box(0, L, -0.35, 0.68, 0.03, 0.16, STONE, S.stucco);

    if (idx === entryIdx && L > 12) {
      // Projecting white-columned covered entry portico facing the street
      const mid = L * 0.5;
      f.box(mid - 3.6, mid + 3.6, 3.15, 3.65, 0.04, 2.35, WHITE, S.plain, true, true);
      for (const dx of [-3.2, -1.6, 1.6, 3.2]) {
        f.box(mid + dx - 0.16, mid + dx + 0.16, 0, 3.15, 1.95, 2.25, WHITE, S.plain);
      }
      fac.shop(mid - 1.5, mid + 1.5, 0.08, 2.85, WHITE);
      for (const [w0, w1] of [[1.8, mid - 4.4], [mid + 4.4, L - 1.8]]) {
        if (w1 - w0 < 2.4) continue;
        const n = Math.max(1, Math.round((w1 - w0) / 3.4));
        winRow(fac, w0, w1, 1.05, Math.min(3.55, eave - 0.45), n, 1.35, WHITE, STONE);
      }
    } else if (L > 9) {
      const n = Math.max(2, Math.round((L - 4) / 4.2));
      winRow(fac, 2.0, L - 2.0, 1.05, Math.min(3.55, eave - 0.45), n, 1.5, WHITE, STONE);
    }
  });

  // Graceful tapered white chapel spire/steeple anchored toward the street-facing chapel gable
  const rawCx = b.ring.reduce((s, p) => s + p[0], 0) / b.ring.length;
  const rawCz = b.ring.reduce((s, p) => s + p[1], 0) / b.ring.length;
  let frontReach = 0;
  for (const [px, pz] of b.ring) {
    const d = (px - rawCx) * fDir[0] + (pz - rawCz) * fDir[1];
    if (d > frontReach) frontReach = d;
  }
  const cx = rawCx + fDir[0] * (frontReach * 0.48) - ox;
  const cz = rawCz + fDir[1] * (frontReach * 0.48) - oz;
  const Y = b.y - base;
  const baseY = Y + Math.max(5.2, b.h - 1.1);
  const belfryTop = Math.min(Y + 10.6, baseY + 2.2);
  const spireTop = Math.min(Y + 15.6, Math.max(belfryTop + 4.6, Y + b.h + 5.2));
  const whiteC = rgb(WHITE);
  const quadBox = (r: number, y0: number, y1: number) => {
    const pts = [[-r, -r], [r, -r], [r, r], [-r, r]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4];
      m.poly([[cx + ax, y0, cz + az], [cx + bx, y0, cz + bz], [cx + bx, y1, cz + bz], [cx + ax, y1, cz + az]], whiteC, S.plain);
    }
  };
  quadBox(1.15, baseY - 1.4, belfryTop); // square white belfry base
  const sR = 0.85;
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
    m.poly([
      [cx + Math.cos(a0) * sR, belfryTop, cz + Math.sin(a0) * sR],
      [cx + Math.cos(a1) * sR, belfryTop, cz + Math.sin(a1) * sR],
      [cx, spireTop, cz],
    ], whiteC, S.plain);
  }
}

/** Blackfoot City Hall & Public Library (157 N Broadway St, osm-w448205395): warm cream-sand stucco, projecting entry pavilion with terracotta arched fanlight lunette, brick monument sign & flagpole. */
export function buildCityHall(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const STUCCO = '#c8c4b8';
  const CREAM = '#dcd4c2';
  const ARCH = '#b8886e';
  const BRICK = '#8b564a';
  const CAP = '#d4d0c6';
  const WHITE = '#f4f3ee';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: STUCCO, overhang: 0 });
  const h = Math.max(8.4, b.h - 0.15);
  const dirs: [number, number][] = [[-0.63, 0.78], [0.63, -0.78], [0.78, 0.63], [-0.78, -0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 10, (f, fac, L) => {
      // Clean municipal parapet coping
      f.box(-0.05, L + 0.05, h - 0.28, h + 0.14, -0.15, 0.24, CAP, S.plain, true, true);

      if (dIdx === 0 && L > 16) {
        const mid = L * 0.5;
        // Projecting warm cream-sand stucco municipal entry pavilion
        f.box(mid - 4.4, mid + 4.4, -0.35, h - 0.85, 0.05, 1.35, CREAM, S.stucco, false, true);
        f.box(mid - 4.55, mid + 4.55, h - 1.1, h - 0.72, 0.05, 1.5, CAP, S.plain, true, true);
        // Signature terracotta-tan arched fanlight surround & dark lunette window over double glass entry
        f.box(mid - 2.35, mid + 2.35, 3.25, 5.45, 1.25, 1.52, ARCH, S.stucco);
        f.quad(mid - 1.75, mid + 1.75, 3.45, 4.95, 1.54, rgb('#2c343a'), S.window);
        fac.shop(mid - 2.1, mid + 2.1, 0.12, 3.15, '#3c4044');

        // Rhythmic recessed dark vertical upper-story windows on flanking wings
        for (const [w0, w1] of [[1.4, mid - 5.2], [mid + 5.2, L - 1.4]]) {
          if (w1 - w0 < 2.2) continue;
          const n = Math.max(2, Math.round((w1 - w0) / 3.2));
          winRow(fac, w0, w1, 5.2, 7.1, n, 1.2, '#3a3e42');
          winRow(fac, w0, w1, 1.3, 3.2, n, 1.2, '#3a3e42');
        }

        // Iconic red-brown brick municipal monument sign wall with concrete cap & tall white flagpole out front
        f.box(mid - 2.8, mid + 2.8, -0.25, 1.95, 4.4, 4.95, BRICK, S.brick);
        f.box(mid - 2.95, mid + 2.95, 1.95, 2.18, 4.3, 5.05, CAP, S.stucco, true, true);
        f.box(mid + 1.15, mid + 1.31, -0.2, 9.6, 3.55, 3.71, WHITE, S.plain);
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4) / 3.8));
        winRow(fac, 2.0, L - 2.0, 5.2, 7.1, n, 1.4, '#3a3e42');
        winRow(fac, 2.0, L - 2.0, 1.3, 3.2, n, 1.4, '#3a3e42');
      }
    });
  });
}

/** United States Post Office – Blackfoot Main (165 W Pacific St, osm-w448205176): 1936 PWA Moderne buff-tan brick, 5-bay pilaster colonnade, concrete entry steps with bronze lamp standards & white flagpole. */
export function buildPostOffice(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BUFF = '#d4c19a';
  const STONE = '#ddd6c6';
  const SPANDREL = '#6b6456';
  const DARK = '#2e3134';
  const WHITE = '#f4f3ee';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BUFF, overhang: 0 });
  // Match actual building eave height (avoid floating parapet above stepped 8.0m rear wing)
  const hFront = Math.min(9.6, b.h - 0.5);
  const dirs: [number, number][] = [[0.64, -0.77], [-0.64, 0.77], [0.77, 0.64], [-0.77, -0.64]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 8, (f, fac, L) => {
      f.box(-0.04, L + 0.04, -0.35, 1.05, 0.02, 0.16, STONE, S.stucco);

      if (dIdx === 1 && L > 14) {
        const mid = L * 0.5;
        // Stepped Art Deco parapet cornice flush on the main front facade
        f.box(-0.05, L + 0.05, hFront - 0.35, hFront + 0.14, -0.12, 0.24, STONE, S.stucco, true, true);
        f.box(mid - 8.4, mid + 8.4, hFront - 0.05, hFront + 0.55, -0.1, 0.26, BUFF, S.brick, true, true);
        f.box(mid - 8.5, mid + 8.5, hFront + 0.48, hFront + 0.70, -0.12, 0.30, STONE, S.stucco, true, true);
        // 5-bay classical pilaster colonnade framing tall 2-story multi-pane windows
        const bayW = Math.min(3.05, (L - 5.2) / 5);
        for (let i = 0; i <= 5; i++) {
          const px = mid - 2.5 * bayW + i * bayW;
          f.box(px - 0.26, px + 0.26, 1.05, hFront - 1.05, 0.04, 0.30, BUFF, S.brick);
        }
        for (let i = 0; i < 5; i++) {
          const bx = mid - 2 * bayW + i * bayW;
          fac.win([[bx - 0.82, bx + 0.82]], 5.25, 7.45, STONE);
          f.box(bx - 0.86, bx + 0.86, 4.2, 5.15, 0.03, 0.16, SPANDREL, S.plain);
          if (i === 2) {
            fac.shop(bx - 0.98, bx + 0.98, 0.95, 4.0, DARK);
          } else {
            fac.win([[bx - 0.82, bx + 0.82]], 1.45, 4.05, STONE);
          }
        }
        // Wide pale concrete front entry steps + twin dark bronze pedestal lamps
        f.box(mid - 3.9, mid + 3.9, -0.2, 0.92, 0.05, 1.45, STONE, S.stucco, false, true);
        f.box(mid - 3.9, mid + 3.9, -0.2, 0.52, 1.45, 2.2, STONE, S.stucco, false, true);
        f.box(mid - 3.9, mid + 3.9, -0.2, 0.22, 2.2, 2.85, STONE, S.stucco, false, true);
        for (const lx of [mid - 2.2, mid + 2.2]) {
          f.box(lx - 0.13, lx + 0.13, 0.92, 3.35, 0.8, 1.06, DARK, S.plain);
          f.box(lx - 0.21, lx + 0.21, 3.35, 3.72, 0.72, 1.14, '#f0e4be', S.plain, true, true);
        }
        // Tall white flagpole on the left lawn
        f.box(1.1, 1.26, -0.2, 11.2, 3.0, 3.16, WHITE, S.plain);
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4) / 4.4));
        winRow(fac, 2.2, L - 2.2, 4.9, 6.8, n, 1.4, STONE);
        winRow(fac, 2.2, L - 2.2, 1.5, 3.7, n, 1.4, STONE);
      }
    });
  });
}

/** Bingham Memorial Hospital (98 Poplar St, osm-w1093146976): warm pale stucco wings, bright teal-turquoise ribbed metal fascia canopies, terracotta-red brick entrance tower with arched limestone header & teal atrium skylight. */
export function buildBinghamHospital(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const STUCCO = '#ded8cc';
  const BRICK = '#b8634e';
  const TEAL = '#1a9b96';
  const STONE = '#e8e4da';
  const DARK = '#243038';
  const WHITE = '#f4f3ee';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: STUCCO, overhang: 0 });
  const h = 7.4; // main hospital perimeter fascia height
  const dirs: [number, number][] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 12, (f, fac, L) => {
      // Signature bright teal ribbed standing-seam metal fascia canopy wrapping the hospital wings
      f.box(-0.05, L + 0.05, 3.75, 5.15, 0.05, 1.25, TEAL, S.ribbed, true, true);

      if (dIdx === 0 && L > 35) {
        const mid = L * 0.5;
        // Projecting terracotta-red brick main entrance tower facing Poplar St
        f.box(mid - 5.2, mid + 5.2, -0.35, h + 1.1, 0.08, 2.75, BRICK, S.brick, false, true);
        f.box(mid - 5.35, mid + 5.35, h + 0.98, h + 1.28, 0.04, 2.88, STONE, S.stucco, true, true);
        // Pale limestone arched sign header panel + teal-framed upper clerestory window
        f.box(mid - 4.1, mid + 4.1, 5.85, 7.15, 2.74, 2.94, STONE, S.stucco, true, true);
        f.box(mid - 1.9, mid + 1.9, 7.15, 7.75, 2.74, 2.94, STONE, S.stucco, true, true);
        f.quad(mid - 2.35, mid + 2.35, 4.05, 5.55, 2.78, rgb(DARK), S.window);
        f.box(mid - 2.45, mid + 2.45, 3.95, 5.65, 2.70, 2.77, TEAL, S.plain);
        fac.shop(mid - 2.4, mid + 2.4, 0.08, 3.55, TEAL);
        // Translucent teal-framed atrium skylight rising behind the brick entrance tower
        f.box(mid - 6.4, mid + 6.4, h + 0.5, h + 2.4, -3.2, 0.1, '#79b8b4', S.window, true, true);
        f.box(mid - 6.5, mid + 6.5, h + 2.25, h + 2.5, -3.25, 0.15, TEAL, S.plain, true, true);
        // Glazed curtain-wall ground-floor wings beneath teal canopy
        for (const [w0, w1] of [[2.0, mid - 6.0], [mid + 6.0, L - 2.0]]) {
          if (w1 - w0 < 3.0) continue;
          const n = Math.max(2, Math.round((w1 - w0) / 4.2));
          winRow(fac, w0, w1, 0.9, 3.45, n, 2.4, DARK);
        }
        // Twin white flagpoles out front
        for (const fx of [mid - 7.8, mid - 6.2]) {
          f.box(fx - 0.07, fx + 0.07, -0.2, 10.6, 3.5, 3.64, WHITE, S.plain);
        }
      } else if (L > 12) {
        const n = Math.max(2, Math.round((L - 4) / 4.8));
        winRow(fac, 2.0, L - 2.0, 1.1, 3.4, n, 2.1, DARK);
      }
    });
  });
}

/** Blackfoot Municipal Swimming Pool (osm-w120480128): warm red-brown running-bond brick, pale concrete coping & plinth, recessed white-framed glazed entry & natatorium clerestory windows from exterior photos. */
export function buildMunicipalPool(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#8f5748';
  const STONE = '#d8d3c8';
  const WHITE = '#f2f1ec';
  const DARK = '#243038';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0 });
  const h = 4.95; // measured perimeter natatorium wall height
  const fDir: [number, number] = [-0.74, -0.68];
  const rDir: [number, number] = [-fDir[1], fDir[0]];
  const dirs: [number, number][] = [fDir, [-fDir[0], -fDir[1]], rDir, [-rDir[0], -rDir[1]]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 10, (f, fac, L) => {
      // Pale concrete plinth & flush roof parapet coping
      f.box(-0.03, L + 0.03, -0.35, 0.52, 0.02, 0.14, STONE, S.stucco);
      f.box(-0.04, L + 0.04, h - 0.24, h + 0.10, -0.1, 0.22, STONE, S.stucco, true, true);

      if ((dIdx === 0 || dIdx === 2) && L > 11) {
        const mid = L * 0.5;
        // Recessed white-framed glazed pool entrance + brushed-metal title band
        fac.shop(mid - 1.8, mid + 1.8, 0.08, 2.75, WHITE);
        f.box(mid - 4.6, mid - 2.1, 2.15, 2.85, 0.04, 0.14, '#cfd3d6', S.plain);
        // Natatorium high clerestory windows along the brick facade
        for (const [w0, w1] of [[1.4, mid - 4.9], [mid + 2.5, L - 1.4]]) {
          if (w1 - w0 < 2.2) continue;
          const n = Math.max(1, Math.round((w1 - w0) / 3.2));
          winRow(fac, w0, w1, 3.15, 4.35, n, 1.0, WHITE);
        }
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4) / 3.8));
        winRow(fac, 2.0, L - 2.0, 3.15, 4.35, n, 1.2, DARK);
      }
    });
  });
}

/** Donald D. Stalker Elementary School (991 W Center St, osm-w1579470837): mid-century blonde/buff brick, flat white entry canopy, crisp silver-white aluminum sun-louver window fins & front flagpole. */
export function buildStalkerElem(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#ccb58e';
  const STONE = '#ddd9ce';
  const LOUVER = '#dfe3e6';
  const DARK = '#2b3238';
  const WHITE = '#f4f3ee';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0 });
  const hWing = 7.45; // flush with the 2-story front classroom wing roofline
  const dirs: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 8, (f, fac, L) => {
      f.box(-0.04, L + 0.04, hWing - 0.25, hWing + 0.10, -0.12, 0.20, STONE, S.plain, true, true);
      f.box(-0.03, L + 0.03, -0.35, 0.55, 0.02, 0.14, STONE, S.stucco);

      if (dIdx === 0 && L > 16) {
        const mid = L * 0.5;
        // Flat cantilevered white entry canopy over recessed glazed vestibule
        f.box(mid - 4.6, mid + 4.6, 3.05, 3.38, 0.05, 2.15, WHITE, S.plain, true, true);
        fac.shop(mid - 3.4, mid + 3.4, 0.08, 3.0, DARK);
        // Classroom ribbon windows with signature horizontal aluminum sun-louver fins above
        for (const [w0, w1] of [[1.4, mid - 5.4], [mid + 5.4, L - 1.4]]) {
          if (w1 - w0 < 2.6) continue;
          const n = Math.max(2, Math.round((w1 - w0) / 3.4));
          winRow(fac, w0, w1, 1.25, 3.55, n, 2.3, DARK);
          f.box(w0, w1, 3.55, 4.35, 0.05, 0.52, LOUVER, S.ribbed, true, true);
          winRow(fac, w0, w1, 4.75, 6.45, n, 2.3, DARK);
          f.box(w0, w1, 6.45, 7.15, 0.05, 0.52, LOUVER, S.ribbed, true, true);
        }
        // Tall white school flagpole in front of the entry plaza
        f.box(mid - 5.2, mid - 5.05, -0.2, 9.8, 3.4, 3.55, WHITE, S.plain);
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4) / 3.8));
        winRow(fac, 2.0, L - 2.0, 1.35, 3.55, n, 2.0, DARK);
        f.box(2.0, L - 2.0, 3.55, 4.25, 0.05, 0.45, LOUVER, S.ribbed, true, true);
      }
    });
  });
}

/** Bingham County Senior Citizens Center (20 E Pacific St, osm-w369590785): cream-beige lap siding, vertical cedar accent wall, warm brown hip roof, white-framed glazed double entry with sidelights, wrought-iron walkway rails & white flagpole. */
export function buildSeniorCenter(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const CREAM = '#ded8ca';
  const CEDAR = '#7b624b';
  const WHITE = '#f4f3ee';
  const DARK = '#2c3136';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.siding, colour: CREAM, overhang: 0.45 });
  const dirs: [number, number][] = [[0.63, -0.78], [0.78, 0.63], [-0.63, 0.78], [-0.78, -0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 10, (f, fac, L) => {
      f.box(-0.04, L + 0.04, -0.3, 0.32, 0.02, 0.12, '#b9b4a8', S.stucco);
      if (dIdx === 0 && L > 16) {
        const mid = L * 0.5;
        // Recessed vertical warm cedar accent siding panel & crisp white-framed glazed double entry with sidelights
        f.box(mid - 5.2, mid - 2.3, 0.32, 3.15, 0.03, 0.14, CEDAR, S.batten);
        fac.shop(mid - 2.25, mid + 2.25, 0.08, 2.65, WHITE);
        // Dark rectangular flanking windows
        for (const [w0, w1] of [[2.2, mid - 5.8], [mid + 3.4, L - 2.2]]) {
          if (w1 - w0 < 2.2) continue;
          const n = Math.max(2, Math.round((w1 - w0) / 3.8));
          winRow(fac, w0, w1, 0.95, 2.55, n, 1.8, DARK);
        }
        // Concrete entry walkway with dark wrought-iron handrail & tall white flagpole
        f.box(mid - 1.6, mid + 1.6, -0.08, 0.06, 0.1, 5.2, '#cbc6bc', S.stucco, false, true);
        f.box(mid - 1.65, mid - 1.55, 0.06, 0.92, 0.6, 4.6, DARK, S.plain, true, true);
        f.box(mid - 5.8, mid - 5.66, -0.2, 8.6, 3.8, 3.94, WHITE, S.plain);
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4) / 4.4));
        winRow(fac, 2.0, L - 2.0, 0.95, 2.55, n, 1.8, DARK);
      }
    });
  });
}

/** Blackfoot Fire Department Station (225 N Ash St, ms-84eefbd4-c69f): pale buff brick, dark ribbed metal roof fascia, crimson FIRE entry transom sign, 3 overhead apparatus bay doors & front lawn red fire hydrant. */
export function buildFireStation(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BRICK = '#d6ccb8';
  const FASCIA = '#4a5056';
  const RED = '#9e2b25';
  const WHITE = '#f4f3ee';
  const DARK = '#2d3238';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.brick, colour: BRICK, overhang: 0 });
  const h = 4.75;
  const dirs: [number, number][] = [[0.80, 0.60], [-0.60, 0.80], [-0.80, -0.60], [0.60, -0.80]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 10, (f, fac, L) => {
      // Dark ribbed metal roof fascia
      f.box(-0.04, L + 0.04, h - 0.55, h + 0.12, -0.1, 0.22, FASCIA, S.ribbed, true, true);

      if (dIdx === 0 && L > 9) {
        // Tall overhead fire apparatus bay doors (white/red framed with upper vision glass)
        const nBay = L > 15 ? 3 : 2, bayW = Math.min(3.8, (L - 2.4) / nBay), gap = 0.75;
        const start = (L - (nBay * bayW + (nBay - 1) * gap)) * 0.5;
        for (let i = 0; i < nBay; i++) {
          const x0 = start + i * (bayW + gap), x1 = x0 + bayW;
          f.box(x0 - 0.14, x1 + 0.14, 0, 3.85, 0.03, 0.16, RED, S.plain);
          f.box(x0, x1, 0.04, 3.72, 0.04, 0.19, WHITE, S.ribbed);
          f.quad(x0 + 0.25, x1 - 0.25, 2.55, 3.35, 0.21, rgb(DARK), S.window);
        }
      } else if (dIdx === 1 && L > 14) {
        // Sidewalk office entry: white-framed glazed door with sidelights, crimson FIRE header board & red lawn fire hydrant
        const ex = L * 0.72;
        f.box(ex - 1.75, ex + 1.75, 0.06, 2.55, 0.03, 0.16, WHITE, S.plain);
        fac.shop(ex - 1.45, ex + 1.45, 0.1, 2.4, WHITE);
        f.box(ex - 1.25, ex + 1.25, 2.75, 3.25, 0.04, 0.18, RED, S.plain, true, true);
        winRow(fac, 2.4, ex - 3.0, 1.35, 2.55, 3, 2.2, WHITE);
        // Iconic red fire hydrant on the front lawn
        f.post(ex - 4.6, 2.4, 0, 0.78, 0.16, 0.16, RED, S.plain, 8);
        f.box(ex - 4.82, ex - 4.38, 0.42, 0.56, 2.28, 2.52, '#d8dce0', S.plain, true, true);
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4) / 5.0));
        winRow(fac, 2.0, L - 2.0, 1.45, 2.65, n, 2.0, WHITE);
      }
    });
  });
}

/** Kesler's Market (201 N Meridian St, osm-w1417631606): classic mid-century Blackfoot grocery store with cream stucco facade, full-width cantilevered shopping canopy, glazed storefront & iconic retro blue/red/yellow pole marquee sign (original geometric art, no copied logos). */
export function buildKeslersMarket(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const CREAM = '#ded8ca';
  const TRIM = '#4a4e52';
  const BLUE = '#2b78b8';
  const RED = '#b6342c';
  const YELLOW = '#e6d8a6';
  const WHITE = '#f4f3ee';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: CREAM, overhang: 0.35 });
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 12, (f, fac, L) => {
      if (dIdx === 0 && L > 28) {
        const mid = L * 0.5;
        // Full-width cantilevered grocery shopping canopy with dark fascia & slim steel columns
        f.box(1.5, L - 1.5, 3.15, 3.65, 0.05, 2.85, TRIM, S.plain, true, true);
        f.box(1.5, L - 1.5, 3.55, 3.72, 2.75, 2.92, WHITE, S.plain, true, true);
        const nCol = 6;
        for (let i = 0; i <= nCol; i++) {
          const cx = 2.4 + (i * (L - 4.8)) / nCol;
          f.post(cx, 2.55, 0, 3.15, 0.11, 0.11, WHITE, S.plain, 6);
        }
        // Wide glazed storefront windows & central sliding glass grocery doors
        fac.shop(mid - 3.6, mid + 3.6, 0.08, 2.85, TRIM);
        for (const [w0, w1] of [[3.2, mid - 5.2], [mid + 5.2, L - 3.2]]) {
          const n = Math.max(2, Math.round((w1 - w0) / 4.2));
          winRow(fac, w0, w1, 0.85, 2.85, n, 1.4, TRIM);
        }
        // Iconic retro blue, red & cream-yellow pole marquee sign out on the parking-lot apron (stylized geometric tribute)
        const sx = L - 5.2, so = 7.4;
        f.post(sx - 1.2, so, -0.2, 5.4, 0.14, 0.14, '#9aa0a6', S.plain, 6);
        f.post(sx + 1.2, so, -0.2, 5.4, 0.14, 0.14, '#9aa0a6', S.plain, 6);
        f.box(sx - 2.6, sx + 2.6, 5.2, 7.2, so - 0.24, so + 0.24, BLUE, S.plain, true, true);
        f.box(sx - 1.7, sx + 1.7, 7.2, 7.95, so - 0.20, so + 0.20, RED, S.plain, true, true);
        f.box(sx - 2.35, sx + 2.35, 5.5, 6.45, so - 0.28, so + 0.28, YELLOW, S.plain, true, true);
      } else if (L > 16) {
        f.box(-0.04, L + 0.04, -0.3, 0.55, 0.02, 0.12, '#b6b0a4', S.stucco);
      }
    });
  });
}

/** Downtown bank corner (230 W Bridge St, osm-w1377900289): warm tan-buff vertically ribbed concrete masonry, deep cantilevered ribbed flat canopy fascia on square masonry columns, tall dark-bronze curtain-wall window bays & recessed glazed vestibule from exterior photos (no copied logos). */
export function buildUSBank(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BUFF = '#c9bca6';
  const STONE = '#ddd4c4';
  const BRONZE = '#3a322c';
  const SPANDREL = '#4d443c';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.ribbed, colour: BUFF, overhang: 0 });
  const h = 7.05;
  // NE 39° (W Bridge St main front), SE 129° (S Ash St corner side), SW 219° (rear), NW 309° (west)
  const dirs: [number, number][] = [[0.63, -0.78], [0.78, 0.63], [-0.63, 0.78], [-0.78, -0.63]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 10, (f, fac, L) => {
      const isStreet = dIdx === 0 || dIdx === 1;
      const out = isStreet ? 1.45 : 0.45;
      // Pale concrete plinth & deep cantilevered ribbed flat canopy fascia with dark-bronze coping
      f.box(-0.04, L + 0.04, -0.3, 0.45, 0.02, 0.14, STONE, S.stucco);
      f.box(-0.15, L + 0.15, h - 1.45, h, -0.1, out, BUFF, S.ribbed, true, true);
      f.box(-0.18, L + 0.18, h - 0.04, h + 0.14, -0.12, out + 0.04, BRONZE, S.plain, true, true);

      if (isStreet) {
        // Odd number of bays (5 on W Bridge St, 3 on S Ash St) so columns frame every window bay & the center vestibule cleanly
        const nBay = L > 20 ? 5 : 3;
        const margin = 0.55;
        const bayW = (L - margin * 2) / nBay;
        for (let i = 0; i <= nBay; i++) {
          const cx = margin + i * bayW;
          f.box(cx - 0.34, cx + 0.34, -0.3, h - 1.42, out - 0.66, out - 0.04, BUFF, S.ribbed, false, true);
        }
        const centerBay = Math.floor(nBay / 2);
        for (let i = 0; i < nBay; i++) {
          const bx0 = margin + i * bayW + 0.55;
          const bx1 = margin + (i + 1) * bayW - 0.55;
          if (bx1 - bx0 < 1.2) continue;
          if (dIdx === 0 && i === centerBay) {
            fac.shop(bx0, bx1, 0.08, 3.25, BRONZE);
            f.box(bx0 - 0.05, bx1 + 0.05, 3.25, 3.72, 0.03, 0.16, SPANDREL, S.plain);
            fac.win([[bx0 + 0.15, bx1 - 0.15]], 3.82, 5.2, BRONZE);
          } else {
            fac.win([[bx0, bx1]], 0.85, 3.18, BRONZE);
            f.box(bx0 - 0.04, bx1 + 0.04, 3.22, 3.72, 0.03, 0.14, SPANDREL, S.plain);
            fac.win([[bx0, bx1]], 3.82, 5.2, BRONZE);
          }
        }
      } else if (L > 10) {
        const n = Math.max(2, Math.round((L - 4.0) / 4.0));
        winRow(fac, 2.0, L - 2.0, 1.4, 4.4, n, 1.6, BRONZE);
      }
    });
  });
}

/** Downtown bank drive-thru canopy & teller annex (45 S Ash St, osm-w1377900290): matching tan-buff ribbed masonry fascia cantilevered over drive-thru lanes on square piers with dark-bronze teller glass booth. */
export function buildUSBankDriveThru(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const BUFF = '#c9bca6';
  const BRONZE = '#3a322c';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.ribbed, colour: BUFF, overhang: 0 });
  const h = 4.05;
  // E 79°, W 259° (long drive-thru lane sides, ~10.5 m), S 169° & N 349° (ends, ~5.5 m)
  const dirs: [number, number][] = [[0.98, -0.19], [-0.98, 0.19], [0.19, 0.98], [-0.19, -0.98]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 4, (f, fac, L) => {
      const isLane = dIdx === 0 || dIdx === 1;
      const out = isLane ? 1.85 : 0.45;
      f.box(-0.15, L + 0.15, h - 0.92, h, -0.1, out, BUFF, S.ribbed, true, true);
      f.box(-0.18, L + 0.18, h - 0.04, h + 0.12, -0.12, out + 0.04, BRONZE, S.plain, true, true);
      if (isLane && L > 6) {
        // Twin ribbed masonry outer canopy piers & dark-bronze teller window bay
        for (const cx of [1.1, L - 1.1]) {
          f.box(cx - 0.3, cx + 0.3, -0.25, h - 0.90, out - 0.58, out - 0.04, BUFF, S.ribbed, false, true);
        }
        fac.win([[1.8, L - 1.8]], 1.05, 2.55, BRONZE);
      }
    });
  });
}

/** Best Western Blackfoot Inn (I-15 / Parkway Dr, osm-w620988124): light warm-gray lap siding, rustic brown-tan river-stone wainscot, crisp white trim, projecting pitched-gable porte-cochère on stone-base columns & rhythmic 2-story hotel windows with PTAC units from exterior photos (no copied logos). */
export function buildBestWestern(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const SIDING = '#cfd1d0';
  const STONE = '#7d6858';
  const TRIM = '#f2f1ec';
  const PTAC = '#52575c';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.siding, colour: SIDING, overhang: 0.45 });
  // SW 225° (parking-lot porte-cochère front), SE 135° (Parkway end), NE 45° (highway side), NW 315° (north end)
  const dirs: [number, number][] = [[-0.71, 0.71], [0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 3, 6, (f, fac, L) => {
      // River-stone lower wainscot & crisp white corner trim boards
      f.box(-0.04, L + 0.04, -0.35, 1.15, 0.02, 0.14, STONE, S.cobble);
      f.box(-0.05, 0.25, -0.35, 6.8, 0.03, 0.16, TRIM, S.plain);
      f.box(L - 0.25, L + 0.05, -0.35, 6.8, 0.03, 0.16, TRIM, S.plain);

      if (dIdx === 0 && L >= 6 && L <= 18) {
        // Central lobby gable behind the separate porte-cochère (osm-w620988123): glazed lobby doors & upper windows
        const mid = L * 0.5;
        fac.shop(mid - 2.6, mid + 2.6, 0.08, 2.85, TRIM);
        fac.win([[mid - 2.2, mid + 2.2]], 4.25, 5.55, TRIM);
      } else if (L > 14) {
        const n = Math.max(2, Math.round((L - 4.4) / 4.4));
        winRow(fac, 2.2, L - 2.2, 1.35, 2.65, n, 1.55, TRIM);
        winRow(fac, 2.2, L - 2.2, 4.25, 5.55, n, 1.55, TRIM);
        if (dIdx === 0) {
          const step = (L - 4.4) / n;
          for (let i = 0; i < n; i++) {
            const cx = 2.2 + (i + 0.5) * step;
            f.box(cx - 0.48, cx + 0.48, 3.65, 4.08, 0.03, 0.15, PTAC, S.plain);
          }
        }
      }
    });
  });
}

/** Super 8 by Wyndham Blackfoot (I-15 / Parkway Dr, osm-w1227149678): warm cream-beige horizontal lap siding, deep red-brown brick corner pilasters & wainscot, dark espresso cantilevered porte-cochère canopy & rhythmic 2-story hotel windows with PTAC grilles from exterior photos (no copied logos). */
export function buildSuper8(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const SIDING = '#d4ccbc';
  const BRICK = '#6e4138';
  const BROWN = '#4b3d34';
  const WHITE = '#f2f1ec';
  const PTAC = '#64696e';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.siding, colour: SIDING, overhang: 0.4 });
  // N 357° (street/parking porte-cochère front), S 177° (rear), W 267° & E 87° (ends)
  const dirs: [number, number][] = [[-0.05, -1.0], [0.05, 1.0], [-1.0, 0.05], [1.0, -0.05]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 3, 6, (f, fac, L) => {
      // Deep red-brown brick corner pilasters & lower ground-floor brick plinth
      f.box(-0.04, L + 0.04, -0.35, 0.85, 0.02, 0.14, BRICK, S.brick);
      f.box(-0.06, 1.05, -0.35, 6.1, 0.03, 0.18, BRICK, S.brick);
      f.box(L - 1.05, L + 0.06, -0.35, 6.1, 0.03, 0.18, BRICK, S.brick);

      if (dIdx === 0 && L >= 6 && L <= 18) {
        // Projecting central lobby gable: dark espresso-brown drive-under porte-cochère canopy on pale tan square piers + glazed lobby entry
        const mid = L * 0.5;
        const hw = Math.min(5.2, L * 0.48), p0 = mid - hw, p1 = mid + hw, pOut = 6.0;
        f.box(p0, p1, 3.6, 4.45, 0.05, pOut, BROWN, S.shingle, true, true);
        for (const cx of [p0 + 0.5, p1 - 0.5]) {
          f.box(cx - 0.34, cx + 0.34, -0.25, 3.62, pOut - 0.72, pOut - 0.04, '#c8c0b2', S.stucco, false, true);
        }
        fac.shop(mid - 2.3, mid + 2.3, 0.08, 2.7, WHITE);
        fac.win([[mid - 2.0, mid + 2.0]], 4.85, 6.05, WHITE);
      } else if (L > 14) {
        const n = Math.max(2, Math.round((L - 4.8) / 4.4));
        winRow(fac, 2.4, L - 2.4, 1.25, 2.55, n, 1.5, WHITE);
        winRow(fac, 2.4, L - 2.4, 4.1, 5.4, n, 1.5, WHITE);
        if (dIdx === 0) {
          const step = (L - 4.8) / n;
          for (let i = 0; i < n; i++) {
            const cx = 2.4 + (i + 0.5) * step;
            f.box(cx - 0.46, cx + 0.46, 0.72, 1.12, 0.03, 0.15, PTAC, S.plain);
            f.box(cx - 0.46, cx + 0.46, 3.55, 3.95, 0.03, 0.15, PTAC, S.plain);
          }
        }
      }
    });
  });
}

/** Best Western Blackfoot Inn porte-cochère (osm-w620988123): open drive-under pitched-gable canopy with warm-gray gable fascia, white soffit & 4 river-stone-base white square columns. */
export function buildBestWesternPorteCochere(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const SIDING = '#cfd1d0';
  const STONE = '#7d6858';
  const TRIM = '#f2f1ec';
  const ROOF = '#3c3a38';

  const dirs: [number, number][] = [[-0.71, 0.71], [0.71, -0.71], [0.71, 0.71], [-0.71, -0.71]];
  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 4, (f, _fac, L) => {
      // Crisp white canopy fascia & dark shingled gable roof cap (open drive-under underneath)
      f.box(-0.15, L + 0.15, 3.55, 4.25, -0.25, 0.25, TRIM, S.plain, true, true);
      f.box(-0.2, L + 0.2, 4.25, 4.7, -0.35, 0.35, ROOF, S.shingle, true, true);
      if (dIdx === 0 || dIdx === 1) {
        // Stepped pitched gable crest & corner river-stone-base white square columns
        f.box(0.8, L - 0.8, 4.7, 5.35, -0.2, 0.2, SIDING, S.siding, true, true);
        f.box(1.8, L - 1.8, 5.35, 5.8, -0.22, 0.22, ROOF, S.shingle, true, true);
        for (const cx of [0.55, L - 0.55]) {
          f.box(cx - 0.36, cx + 0.36, -0.25, 1.15, -0.36, 0.36, STONE, S.cobble, false, true);
          f.box(cx - 0.24, cx + 0.24, 1.15, 3.58, -0.24, 0.24, TRIM, S.plain, false, true);
        }
      }
    });
  });
}

/** Walmart Supercenter Blackfoot (565 Jensen Grove Dr, osm-w587470452): light warm-gray concrete masonry supercenter with retail-blue & slate-gray stepped twin entry portals, cantilevered shopping-cart canopies & Garden Center wing (original geometric art, no copied logos). */
export function buildWalmartSupercenter(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#d8d4cc';
  const BLUE = '#1f5fa6';
  const SLATE = '#505860';
  const TRIM = '#e8e6e0';
  const DARK = '#2d3338';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.block, colour: WALL, overhang: 0 });
  const h = 6.4;
  // South parking-lot front ([0, 1]), West ([ -1, 0 ]), East ([ 1, 0 ]), North rear ([ 0, -1 ])
  const dirs: [number, number][] = [[0, 1], [-1, 0], [1, 0], [0, -1]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 3, 20, (f, fac, L) => {
      // Crisp slate & retail-blue parapet fascia band wrapping the supercenter
      f.box(-0.08, L + 0.08, h - 0.85, h + 0.08, -0.1, 0.22, SLATE, S.plain, true, true);
      if (dIdx === 0) {
        f.box(-0.08, L + 0.08, h - 0.32, h + 0.12, 0.14, 0.30, BLUE, S.plain, true, true);
        if (L > 70) {
          // Main 82.7 m parking-lot storefront: twin stepped retail-blue & slate entry portals (Grocery & General Merchandise)
          for (const ex of [L * 0.24, L * 0.76]) {
            f.box(ex - 6.8, ex + 6.8, 3.25, h + 1.65, 0.04, 0.65, SLATE, S.stucco, true, true);
            f.box(ex - 5.6, ex + 5.6, h - 0.2, h + 1.85, 0.45, 0.85, BLUE, S.plain, true, true);
            f.box(ex - 7.4, ex + 7.4, 3.25, 3.72, 0.2, 2.85, DARK, S.plain, true, true);
            for (const px of [ex - 6.6, ex - 2.6, ex + 2.6, ex + 6.6]) {
              f.post(px, 2.45, 0, 3.28, 0.14, 0.14, TRIM, S.plain, 6);
            }
            fac.shop(ex - 4.4, ex + 4.4, 0.08, 3.05, DARK);
          }
          // Center geometric fascia panel & rhythmic masonry pilasters
          const mid = L * 0.5;
          f.box(mid - 9.0, mid + 9.0, h - 0.4, h + 1.15, 0.04, 0.45, BLUE, S.plain, true, true);
          for (let x = 4.0; x < L - 4.0; x += 10.5) {
            if (Math.abs(x - L * 0.24) < 8 || Math.abs(x - L * 0.76) < 8) continue;
            f.box(x - 0.35, x + 0.35, -0.3, h - 0.85, 0.03, 0.24, TRIM, S.block);
          }
        } else if (L > 22 && L < 50) {
          // Flanking Grocery / Garden Center wing: stepped retail-blue portal, covered canopy on steel posts & sliding entry
          const ex = L * 0.5;
          f.box(ex - 5.2, ex + 5.2, 3.25, h + 1.35, 0.04, 0.55, SLATE, S.stucco, true, true);
          f.box(ex - 4.4, ex + 4.4, h - 0.15, h + 1.55, 0.35, 0.75, BLUE, S.plain, true, true);
          f.box(1.5, L - 1.5, 3.3, 3.75, 0.05, 2.6, SLATE, S.plain, true, true);
          for (const px of [2.6, ex - 4.8, ex + 4.8, L - 2.6]) {
            f.post(px, 2.25, 0, 3.32, 0.13, 0.13, TRIM, S.plain, 6);
          }
          fac.shop(ex - 3.6, ex + 3.6, 0.08, 3.0, DARK);
        }
      } else if (L > 30) {
        // Side/rear masonry pilasters for crisp scale
        for (let x = 6.0; x < L - 6.0; x += 12.0) {
          f.box(x - 0.35, x + 0.35, -0.3, h - 0.85, 0.03, 0.22, TRIM, S.block);
        }
      }
    });
  });
}

/** Corner Pharmacy (60 S Meridian St, osm-w1377916198): warm tan-buff stucco & brick-wainscot corner drugstore with stepped corner entry tower, dark-green window awnings, wide storefront glazing & side drive-thru canopy (no corporate logos). */
export function buildCornerPharmacy(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#d8cbb8';
  const BRICK = '#9e503d';
  const GREEN = '#275c4a';
  const SLATE = '#344248';
  const TRIM = '#ebe4d6';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = Math.max(5.3, b.h - 0.15);
  // North street front ([0, -1]), West parking front ([-1, 0]), East drive-thru ([1, 0]), South rear ([0, 1])
  const dirs: [number, number][] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 18, (f, fac, L) => {
      // Crisp cornice band & lower brick wainscot
      f.box(-0.08, L + 0.08, h - 0.55, h + 0.14, -0.1, 0.24, TRIM, S.plain, true, true);
      f.box(-0.06, L + 0.06, h - 0.85, h - 0.55, 0.02, 0.18, GREEN, S.plain, true);
      f.box(-0.04, L + 0.04, -0.3, 1.15, 0.02, 0.14, BRICK, S.brick);

      if (dIdx === 0) {
        // North front (48.6 m): stepped NW corner entrance tower + rhythmic glazed bays with dark-green awnings
        const t0 = 0.0, t1 = Math.min(9.5, L * 0.24);
        f.box(t0 - 0.1, t1, 3.25, h + 1.75, 0.04, 0.48, WALL, S.stucco, true, true);
        f.box(t0 - 0.16, t1 + 0.08, h + 1.55, h + 1.92, -0.05, 0.62, TRIM, S.plain, true, true);
        f.box(t0 + 0.6, t1 - 0.6, 3.25, 3.72, 0.1, 2.2, GREEN, S.plain, true, true);
        fac.shop(t0 + 1.2, t1 - 1.2, 0.08, 3.05, SLATE);

        for (let x = t1 + 3.0; x < L - 5.0; x += 9.5) {
          const x1 = Math.min(x + 6.4, L - 3.0);
          fac.shop(x, x1, 0.95, 2.95, SLATE);
          f.box(x - 0.2, x1 + 0.2, 3.05, 3.55, 0.06, 1.15, GREEN, S.plain, true, true);
        }
      } else if (dIdx === 1) {
        // West front (29.3 m): matching corner tower return + storefront glazing & awnings
        const t0 = Math.max(L - 9.2, L * 0.68), t1 = L;
        f.box(t0, t1 + 0.1, 3.25, h + 1.75, 0.04, 0.48, WALL, S.stucco, true, true);
        f.box(t0 - 0.08, t1 + 0.16, h + 1.55, h + 1.92, -0.05, 0.62, TRIM, S.plain, true, true);
        fac.shop(t0 + 1.2, t1 - 1.2, 0.08, 3.05, SLATE);
        f.box(t0 + 0.6, t1 - 0.6, 3.25, 3.72, 0.1, 2.1, GREEN, S.plain, true, true);

        if (t0 > 10) {
          fac.shop(3.2, t0 - 3.0, 0.95, 2.95, SLATE);
          f.box(3.0, t0 - 2.8, 3.05, 3.52, 0.06, 1.05, GREEN, S.plain, true, true);
        }
      } else if (dIdx === 2) {
        // East side: drive-thru pharmacy window + cantilevered canopy on brick piers
        const c0 = L * 0.34, c1 = L * 0.68;
        f.box(c0, c1, 3.35, 3.95, 0.05, 2.85, TRIM, S.plain, true, true);
        f.box(c0 - 0.04, c1 + 0.04, 3.95, 4.18, 0.02, 2.9, GREEN, S.plain, true, true);
        for (const px of [c0 + 0.6, c1 - 0.6]) {
          f.box(px - 0.28, px + 0.28, 0, 3.38, 2.25, 2.78, BRICK, S.brick);
        }
        fac.slit(c0 + 1.2, c1 - 1.2, 1.15, 2.55);
      }
    });
  });
}

/** Parkway Dr Travel Center & Fuel Canopy (1243 Parkway Dr, osm-w1154900082): off-white stucco c-store with cobalt-blue & crimson fascia, glazed front, cantilevered forecourt fuel canopy & 2 pump islands (no corporate logos). */
export function buildParkwayFuel(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#e0dcd2';
  const COBALT = '#1e5094';
  const CRIMSON = '#b82a2a';
  const WHITE = '#f4f4f0';
  const SILVER = '#bcc2c8';
  const DARK = '#2a3038';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = Math.max(4.6, b.h - 0.1);
  // SE 155° front ([0.42, 0.91]), NW rear ([-0.42, -0.91]), SW ([-0.91, 0.42]), NE ([0.91, -0.42])
  const dirs: [number, number][] = [[0.42, 0.91], [-0.42, -0.91], [-0.91, 0.42], [0.91, -0.42]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 14, (f, fac, L) => {
      // Crisp cobalt-blue & crimson c-store roof fascia
      f.box(-0.08, L + 0.08, h - 0.78, h + 0.14, -0.15, 0.28, COBALT, S.ribbed, true, true);
      f.box(-0.08, L + 0.08, h - 0.94, h - 0.78, 0.04, 0.32, CRIMSON, S.plain, true);

      if (dIdx === 0) {
        // SE Parkway Dr front: bright glazed c-store + projecting cantilevered fuel canopy & 2 pump islands
        fac.shop(3.0, L - 3.0, 0.12, 2.85, DARK);
        const c0 = 3.2, c1 = Math.min(L - 3.2, 24.5);
        f.box(c0, c1, 4.18, 4.88, 2.2, 10.6, WHITE, S.plain, true, true);
        f.box(c0 - 0.05, c1 + 0.05, 4.88, 5.12, 2.15, 10.65, COBALT, S.plain, true, true);
        f.box(c0 - 0.05, c1 + 0.05, 4.74, 4.88, 2.15, 10.66, CRIMSON, S.plain, true, true);
        // Glowing canopy soffit (odd blue bit = 251)
        f.box(c0 + 0.2, c1 - 0.2, 4.10, 4.18, 2.4, 10.4, '#f6f8fb', S.plain, true);
        for (const px of [c0 + 3.8, c1 - 3.8]) {
          f.post(px, 4.0, 0, 4.18, 0.16, 0.16, SILVER, S.plain, 6);
          f.post(px, 8.8, 0, 4.18, 0.16, 0.16, SILVER, S.plain, 6);
          f.box(px - 1.35, px + 1.35, 0, 0.18, 5.4, 7.4, '#c8c4bc', S.stucco);
          f.box(px - 0.52, px + 0.52, 0.18, 2.02, 6.0, 6.8, '#dce0e6', S.plain);
          f.box(px - 0.56, px + 0.56, 2.02, 2.26, 5.95, 6.85, COBALT, S.plain);
          f.post(px - 1.12, 6.4, 0.18, 1.12, 0.08, 0.08, CRIMSON, S.plain, 6);
          f.post(px + 1.12, 6.4, 0.18, 1.12, 0.08, 0.08, CRIMSON, S.plain, 6);
        }
      } else if (dIdx === 2 || dIdx === 3) {
        fac.slit(2.5, L - 2.5, 1.15, 2.65);
      }
    });
  });
}

/** Parkway Dr Modern Drive-Thru Restaurant (1285 Parkway Dr, osm-w442986594): charcoal stucco & warm cedar-wood modern fast-casual facade, panoramic dining glass, golden-amber fascia accent & cantilevered drive-thru canopy (no corporate logos). */
export function buildParkwayDriveThru(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#464a50';
  const CEDAR = '#9e683a';
  const DARK = '#25282e';
  const AMBER = '#d89b28';
  const LIGHT = '#d2d4d6';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 4.65;
  // NE 53° Parkway front ([0.80, -0.60]), SE side ([0.60, 0.80]), NW drive-thru side ([-0.60, -0.80]), SW rear ([-0.80, 0.60])
  const dirs: [number, number][] = [[0.80, -0.60], [0.60, 0.80], [-0.60, -0.80], [-0.80, 0.60]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 16, (f, fac, L) => {
      // Flush charcoal parapet wall extension + dark-steel coping & golden-amber architectural reveal (zero floating gap)
      f.box(-0.04, L + 0.04, 3.8, h, -0.05, 0.08, WALL, S.stucco, true, true);
      f.box(-0.08, L + 0.08, h - 0.35, h + 0.14, -0.1, 0.24, DARK, S.plain, true, true);
      if (dIdx === 0 || dIdx === 1) {
        f.box(-0.06, L + 0.06, h - 0.54, h - 0.35, 0.04, 0.26, AMBER, S.plain, true);
      }

      if (dIdx === 0) {
        // NE Parkway Dr front (31.3 m): warm cedar feature frame, cantilevered dark entry blade & wide dining glass
        const mid = L * 0.48;
        f.box(mid - 5.2, mid + 5.2, 3.25, h + 1.15, 0.04, 0.42, CEDAR, S.siding, true, true);
        f.box(mid - 5.6, mid + 5.6, 3.25, 3.62, 0.1, 2.2, DARK, S.plain, true, true);
        fac.shop(mid - 4.0, mid + 4.0, 0.08, 3.05, DARK);
        if (L > 22) {
          fac.shop(2.2, mid - 6.2, 0.85, 3.05, DARK);
          fac.shop(mid + 6.2, L - 2.2, 0.85, 3.05, DARK);
        }
      } else if (dIdx === 1) {
        // SE dining side (20.1 m): tall panoramic windows + cedar corner accent
        f.box(1.5, 5.2, 0.0, h - 0.54, 0.03, 0.22, CEDAR, S.siding);
        fac.shop(6.2, L - 2.4, 0.85, 3.05, DARK);
        f.box(6.0, L - 2.2, 3.15, 3.45, 0.08, 1.05, LIGHT, S.plain, true);
      } else if (dIdx === 2) {
        // NW drive-thru lane side: cantilevered drive-thru pickup canopy & dual service windows
        const c0 = L * 0.22, c1 = L * 0.78;
        f.box(c0, c1, 3.25, 3.68, 0.05, 2.45, DARK, S.plain, true, true);
        f.box(c0, c1, 3.68, 3.84, 0.05, 2.48, AMBER, S.plain, true);
        fac.slit(c0 + 1.0, c1 - 1.0, 1.1, 2.55);
      }
    });
  });
}

/** Parkway Dr Cantina Drive-Thru (1411 Parkway Dr, osm-w442986585): cool-gray stucco, stepped slate-purple & charcoal modern parapet tower, corner dining glass & cantilevered drive-thru awning (no corporate logos). */
export function buildParkwayCantina(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#c9ccd0';
  const PLUM = '#4e3b68';
  const DARK = '#2c2f36';
  const TRIM = '#e6e8ec';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 4.35;
  // SE 135° Parkway front ([0.71, 0.71]), NE corner ([0.71, -0.71]), NW drive-thru ([-0.71, -0.71]), SW ([-0.71, 0.71])
  const dirs: [number, number][] = [[0.71, 0.71], [0.71, -0.71], [-0.71, -0.71], [-0.71, 0.71]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 4, 3.2, (f, fac, L) => {
      // Crisp dark-charcoal base plinth on every stepped facade segment
      f.box(-0.04, L + 0.04, -0.3, 0.72, 0.02, 0.12, DARK, S.block);

      if (dIdx === 0) {
        if (L >= 3.2 && L <= 6.2) {
          // Central stepped slate-purple modern entry tower bump-out
          f.box(-0.06, L + 0.06, 3.15, h + 1.45, 0.03, 0.36, PLUM, S.stucco, true, true);
          f.box(-0.12, L + 0.12, h + 1.32, h + 1.56, -0.05, 0.44, TRIM, S.plain, true, true);
          f.box(-0.25, L + 0.25, 3.15, 3.52, 0.08, 1.85, DARK, S.plain, true, true);
          fac.shop(0.75, L - 0.75, 0.08, 2.95, DARK);
        } else {
          // Flanking Parkway Dr dining wings: dark coping, plum accent band, wide dining glass & shade canopy
          f.box(-0.08, L + 0.08, h - 0.38, h + 0.12, -0.1, 0.22, DARK, S.plain, true, true);
          f.box(-0.06, L + 0.06, h - 0.62, h - 0.38, 0.04, 0.22, PLUM, S.plain, true);
          fac.shop(1.0, L - 1.0, 0.85, 2.95, DARK);
          f.box(0.8, L - 0.8, 3.05, 3.32, 0.06, 1.0, DARK, S.plain, true);
        }
      } else if (dIdx === 1) {
        // NE side: dining corner glass + plum fascia band
        f.box(-0.08, L + 0.08, h - 0.38, h + 0.12, -0.1, 0.22, DARK, S.plain, true, true);
        f.box(-0.06, L + 0.06, h - 0.62, h - 0.38, 0.04, 0.22, PLUM, S.plain, true);
        if (L > 6) fac.shop(1.4, L - 1.4, 0.85, 2.95, DARK);
      } else if (dIdx === 2) {
        // NW drive-thru lane: cantilevered dark canopy + pickup window
        f.box(-0.08, L + 0.08, h - 0.38, h + 0.12, -0.1, 0.22, DARK, S.plain, true, true);
        if (L > 6) {
          const c0 = L * 0.2, c1 = L * 0.8;
          f.box(c0, c1, 3.15, 3.55, 0.05, 2.25, DARK, S.plain, true, true);
          f.box(c0, c1, 3.55, 3.72, 0.05, 2.28, PLUM, S.plain, true);
          fac.slit(c0 + 0.8, c1 - 0.8, 1.1, 2.5);
        }
      } else {
        f.box(-0.08, L + 0.08, h - 0.38, h + 0.12, -0.1, 0.22, DARK, S.plain, true, true);
      }
    });
  });
}

/** Blackfoot Christian Fellowship (800 James St, osm-w369719258): cream-sand stucco & river-stone wainscot fellowship hall with glazed narthex entry, cedar-soffit steel portico on stone piers & rhythmic sanctuary windows. */
export function buildChristianFellowship(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#ddd5c5';
  const STONE = '#8d8174';
  const CHARCOAL = '#363b42';
  const CEDAR = '#96643a';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  // North street front ([0, -1]), West ([-1, 0]), East ([1, 0]), South ([0, 1])
  const dirs: [number, number][] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 10, (f, fac, L) => {
      // River-stone lower wainscot cleanly hugging the multi-part pitched sanctuary walls
      f.box(-0.04, L + 0.04, -0.3, 1.15, 0.02, 0.15, STONE, S.brick);

      if (dIdx === 0 && L > 18) {
        // Main North sanctuary front: centered cedar-soffit steel portico on 4 stone-base columns + glazed narthex
        const mid = L * 0.52;
        f.box(mid - 5.4, mid + 5.4, 2.95, 3.38, 0.08, 2.65, CHARCOAL, S.plain, true, true);
        f.box(mid - 5.2, mid + 5.2, 2.86, 2.96, 0.16, 2.55, CEDAR, S.siding, true);
        for (const px of [mid - 4.8, mid - 1.9, mid + 1.9, mid + 4.8]) {
          f.box(px - 0.24, px + 0.24, 0, 1.15, 2.1, 2.55, STONE, S.brick);
          f.post(px, 2.32, 1.15, 2.95, 0.13, 0.13, CHARCOAL, S.plain, 6);
        }
        fac.shop(mid - 3.8, mid + 3.8, 0.08, 2.8, CHARCOAL);
        const spans: [number, number][] = [];
        for (let x = 2.6; x < mid - 6.2; x += 3.8) spans.push([x - 0.75, x + 0.75]);
        for (let x = mid + 6.2; x < L - 2.6; x += 3.8) spans.push([x - 0.75, x + 0.75]);
        if (spans.length) fac.win(spans, 1.35, 2.95, CHARCOAL);
      } else {
        // Rhythmic sanctuary windows along secondary wings & sides
        const spans: [number, number][] = [];
        for (let x = 2.8; x < L - 2.8; x += 4.6) spans.push([x - 0.8, x + 0.8]);
        if (spans.length) fac.win(spans, 1.35, 2.95, CHARCOAL);
      }
    });
  });
}

/** Pony Express Commercial Center (osm-w1417651302): warm tan-adobe stucco & galvanized wainscot western plaza with terracotta roof fascia, full-length timber-post boardwalk canopy & storefront glass bays. */
export function buildPonyExpress(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#d6c5aa';
  const RUST = '#9b422d';
  const GALV = '#9aa1a8';
  const TIMBER = '#6b472b';
  const DARK = '#32353a';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 5.45;
  // SW 213° street front ([-0.54, 0.84]), NE rear ([0.54, -0.84]), NW ([-0.84, -0.54]), SE ([0.84, 0.54])
  const dirs: [number, number][] = [[-0.54, 0.84], [0.54, -0.84], [-0.84, -0.54], [0.84, 0.54]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 10, (f, fac, L) => {
      // Terracotta-rust western fascia cornice & galvanized ribbed wainscot
      f.box(-0.08, L + 0.08, h - 0.72, h + 0.16, -0.12, 0.28, RUST, S.ribbed, true, true);
      f.box(-0.04, L + 0.04, -0.3, 1.05, 0.02, 0.14, GALV, S.ribbed);

      if (dIdx === 0) {
        // SW 52.1 m street frontage: full-length timber-post covered boardwalk canopy + storefront bays
        f.box(0.8, L - 0.8, 3.2, 3.68, 0.08, 2.85, RUST, S.ribbed, true, true);
        f.box(0.8, L - 0.8, 3.12, 3.22, 0.15, 2.75, TIMBER, S.siding, true);
        for (let px = 2.0; px <= L - 1.5; px += 6.0) {
          f.post(px, 2.45, 0, 3.2, 0.14, 0.14, TIMBER, S.siding, 6);
        }
        for (let x = 3.0; x < L - 6.0; x += 11.5) {
          const x1 = Math.min(x + 7.8, L - 3.0);
          fac.shop(x, x1, 0.08, 2.95, DARK);
        }
      } else if (dIdx === 2 || dIdx === 3) {
        fac.slit(2.2, L - 2.2, 1.35, 2.75);
      }
    });
  });
}

/** Parkway Dr Commercial Plaza (XII Stones, 1247 Parkway Dr, osm-w1154900083): limestone-tan stucco & stacked-stone wainscot commercial building with timber-beam entry portico & Parkway-facing windows. */
export function buildParkwayStonePlaza(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#dad2c2';
  const STONE = '#7c756c';
  const SLATE = '#434952';
  const TIMBER = '#6e4a2e';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 3.6;
  // SW 239° street front ([-0.86, 0.51]), SE ([0.51, 0.86]), NW ([-0.51, -0.86]), NE ([0.86, -0.51])
  const dirs: [number, number][] = [[-0.86, 0.51], [0.51, 0.86], [-0.51, -0.86], [0.86, -0.51]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 12, (f, fac, L) => {
      // Flush slate eave fascia (anchored cleanly at 3.6 m eave) & stacked-stone wainscot
      f.box(-0.06, L + 0.06, h - 0.36, h + 0.08, -0.08, 0.22, SLATE, S.plain, true, true);
      f.box(-0.04, L + 0.04, -0.3, 1.12, 0.02, 0.14, STONE, S.brick);

      if (dIdx === 0) {
        // SW Parkway Dr front (16.9 m): timber-beam entry portico on stone-base columns + storefront glazing
        const mid = L * 0.5;
        f.box(mid - 3.8, mid + 3.8, 3.05, 3.55, 0.08, 2.35, SLATE, S.plain, true, true);
        f.box(mid - 3.6, mid + 3.6, 2.95, 3.08, 0.15, 2.25, TIMBER, S.siding, true);
        for (const px of [mid - 3.2, mid + 3.2]) {
          f.box(px - 0.26, px + 0.26, 0, 1.12, 1.85, 2.3, STONE, S.brick);
          f.post(px, 2.08, 1.12, 3.05, 0.13, 0.13, TIMBER, S.siding, 6);
        }
        fac.shop(mid - 2.6, mid + 2.6, 0.08, 2.85, SLATE);
        if (L > 13) {
          fac.win([[1.1, mid - 4.1], [mid + 4.1, L - 1.1]], 1.15, 2.75, SLATE);
        }
      } else if (dIdx === 1 || dIdx === 2) {
        // Side commercial storefront windows
        const spans: [number, number][] = [];
        for (let x = 3.2; x < L - 3.2; x += 5.4) spans.push([x - 1.35, x + 1.35]);
        if (spans.length) fac.win(spans, 1.15, 2.75, SLATE);
      }
    });
  });
}

/** Parkway Dr Coastal Grill (1368 Parkway Dr, osm-w1391516473): warm sand-terracotta stucco, teal-turquoise architectural fascia reveal, cedar entry portal, corner dining glass & NE drive-thru awning (no corporate logos). */
export function buildParkwayCoastalGrill(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#dfd0b8';
  const TEAL = '#1e7e86';
  const CEDAR = '#8e5a32';
  const DARK = '#2d3238';
  const TRIM = '#f0e7d8';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 5.25;
  // NW 330° street front ([-0.50, -0.87]), SW corner ([-0.87, 0.50]), NE drive-thru ([0.87, -0.50]), SE rear ([0.50, 0.87])
  const dirs: [number, number][] = [[-0.50, -0.87], [-0.87, 0.50], [0.87, -0.50], [0.50, 0.87]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 12, (f, fac, L) => {
      // Crisp dark-steel coping & coastal teal horizontal reveal
      f.box(-0.08, L + 0.08, h - 0.36, h + 0.14, -0.1, 0.24, DARK, S.plain, true, true);
      f.box(-0.06, L + 0.06, h - 0.68, h - 0.36, 0.04, 0.24, TEAL, S.plain, true);

      if (dIdx === 0) {
        // NW Parkway Dr front (16.4 m): warm cedar entry portal, cantilevered teal blade & wide dining glass
        const t0 = 2.0, t1 = 7.4;
        f.box(t0, t1, 3.25, h + 0.72, 0.04, 0.42, CEDAR, S.siding, true, true);
        f.box(t0 - 0.08, t1 + 0.08, h + 0.58, h + 0.82, -0.04, 0.5, TRIM, S.plain, true, true);
        f.box(t0 - 0.3, t1 + 0.3, 3.25, 3.6, 0.1, 1.95, TEAL, S.plain, true, true);
        fac.shop(t0 + 0.8, t1 - 0.8, 0.08, 3.05, DARK);
        fac.shop(t1 + 1.0, L - 1.6, 0.85, 3.0, DARK);
        f.box(t1 + 0.8, L - 1.4, 3.1, 3.4, 0.06, 1.05, DARK, S.plain, true);
      } else if (dIdx === 1) {
        // SW dining corner (19.3 m): wide panoramic dining windows + shade canopy
        fac.shop(2.2, L - 2.4, 0.85, 3.0, DARK);
        f.box(2.0, L - 2.2, 3.1, 3.42, 0.06, 1.15, DARK, S.plain, true);
      } else if (dIdx === 2) {
        // NE drive-thru side: cantilevered pickup canopy & service window
        const c0 = L * 0.24, c1 = L * 0.76;
        f.box(c0, c1, 3.2, 3.58, 0.05, 2.35, DARK, S.plain, true, true);
        f.box(c0, c1, 3.58, 3.76, 0.05, 2.38, TEAL, S.plain, true);
        fac.slit(c0 + 1.0, c1 - 1.0, 1.1, 2.55);
      }
    });
  });
}

/** N Meridian Auto Service Center (213 N Meridian St, osm-w1169238992): crisp off-white masonry, slate base plinth, burgundy-crimson fascia band, 3 drive-through service bays on S & N facades & glazed customer waiting room (no corporate logos). */
export function buildMeridianServiceBays(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#e8e6e0';
  const CRIMSON = '#8f2228';
  const SLATE = '#3a4048';
  const BAY = '#24292f';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.block, colour: WALL, overhang: 0 });
  const h = 4.65;
  // South street front ([0, 1]), North rear ([0, -1]), East N Meridian side ([1, 0]), West ([-1, 0])
  const dirs: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 9, (f, fac, L) => {
      // Burgundy-crimson wrap-around fascia band & slate lower plinth
      f.box(-0.08, L + 0.08, h - 0.78, h + 0.14, -0.1, 0.26, CRIMSON, S.plain, true, true);
      f.box(-0.04, L + 0.04, -0.3, 0.65, 0.02, 0.12, SLATE, S.block);

      if (dIdx === 0 || dIdx === 1) {
        // S & N drive-through fronts (16.7 m): 3 tall framed auto service bay doors
        const span = (L - 3.6) / 3;
        for (let i = 0; i < 3; i++) {
          const x0 = 1.8 + i * span + 0.45;
          const x1 = 1.8 + (i + 1) * span - 0.45;
          f.box(x0 - 0.14, x1 + 0.14, 0, 3.45, 0.02, 0.14, SLATE, S.plain);
          f.box(x0, x1, 0.04, 3.3, 0.06, 0.18, BAY, S.ribbed);
        }
      } else if (dIdx === 2) {
        // East N Meridian side (12.1 m): glazed customer waiting room + dark entry canopy
        fac.shop(2.0, L - 2.0, 0.1, 2.95, SLATE);
        f.box(1.8, L - 1.8, 3.05, 3.4, 0.06, 1.35, CRIMSON, S.plain, true, true);
      }
    });
  });
}

/** Highland Dr Kingdom Hall (1551 Highland Dr, osm-w369719262): warm tan-buff stucco & river-stone wainscot hall with flush charcoal eave fascia, covered entry portico on stone-base white columns & rhythmic tinted windows. */
export function buildKingdomHall(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#dfd6c5';
  const STONE = '#847b70';
  const SLATE = '#3a414a';
  const TRIM = '#f2efe8';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 3.75;
  // East Highland Dr front ([1, 0]), South ([0, 1]), North ([0, -1]), West ([-1, 0])
  const dirs: [number, number][] = [[1, 0], [0, 1], [0, -1], [-1, 0]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 12, (f, fac, L) => {
      // Flush charcoal eave fascia & river-stone wainscot
      f.box(-0.06, L + 0.06, h - 0.34, h + 0.08, -0.08, 0.22, SLATE, S.plain, true, true);
      f.box(-0.04, L + 0.04, -0.3, 1.05, 0.02, 0.14, STONE, S.brick);

      if (dIdx === 0 && L > 18) {
        // East Highland Dr front (34.0 m): covered entry portico on 4 stone-base white columns + glazed entry
        const mid = L * 0.5;
        f.box(mid - 5.2, mid + 5.2, 3.05, 3.52, 0.08, 2.85, SLATE, S.plain, true, true);
        f.box(mid - 5.0, mid + 5.0, 2.96, 3.06, 0.14, 2.75, TRIM, S.plain, true);
        for (const px of [mid - 4.6, mid - 1.8, mid + 1.8, mid + 4.6]) {
          f.box(px - 0.24, px + 0.24, 0, 1.05, 2.25, 2.7, STONE, S.brick);
          f.post(px, 2.48, 1.05, 3.05, 0.13, 0.13, TRIM, S.plain, 6);
        }
        fac.shop(mid - 3.6, mid + 3.6, 0.08, 2.85, SLATE);
        const spans: [number, number][] = [];
        for (let x = 2.8; x < mid - 6.0; x += 4.2) spans.push([x - 0.9, x + 0.9]);
        for (let x = mid + 6.0; x < L - 2.8; x += 4.2) spans.push([x - 0.9, x + 0.9]);
        if (spans.length) fac.win(spans, 1.25, 2.8, SLATE);
      } else {
        const spans: [number, number][] = [];
        for (let x = 3.2; x < L - 3.2; x += 4.8) spans.push([x - 0.9, x + 0.9]);
        if (spans.length) fac.win(spans, 1.25, 2.8, SLATE);
      }
    });
  });
}

/** Highland Dr Timber Hall (Gisin, 1462 Highland Dr, osm-w1093146451): warm cedar-tan lap siding, stone wainscot, flush forest-slate eave fascia, timber-post porch overhang & rhythmic windows. */
export function buildHighlandTimberHall(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#c9b498';
  const STONE = '#7b7369';
  const SLATE = '#374240';
  const TIMBER = '#6b472b';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.siding, colour: WALL, overhang: 0 });
  const h = 3.45;
  // North street front ([0.36, -0.93]), East ([0.93, 0.36]), West ([-0.93, -0.36]), South ([-0.36, 0.93])
  const dirs: [number, number][] = [[0.36, -0.93], [0.93, 0.36], [-0.93, -0.36], [-0.36, 0.93]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 2, 10, (f, fac, L) => {
      f.box(-0.06, L + 0.06, h - 0.3, h + 0.08, -0.08, 0.2, SLATE, S.plain, true, true);
      f.box(-0.04, L + 0.04, -0.3, 0.95, 0.02, 0.14, STONE, S.brick);

      if (dIdx === 0 && L > 14) {
        const mid = L * 0.5;
        f.box(mid - 4.2, mid + 4.2, 2.85, 3.25, 0.08, 2.2, SLATE, S.plain, true, true);
        for (const px of [mid - 3.6, mid + 3.6]) {
          f.post(px, 1.9, 0, 2.88, 0.13, 0.13, TIMBER, S.siding, 6);
        }
        fac.shop(mid - 2.6, mid + 2.6, 0.08, 2.7, SLATE);
        const spans: [number, number][] = [];
        for (let x = 2.6; x < mid - 5.0; x += 4.2) spans.push([x - 0.85, x + 0.85]);
        for (let x = mid + 5.0; x < L - 2.6; x += 4.2) spans.push([x - 0.85, x + 0.85]);
        if (spans.length) fac.win(spans, 1.15, 2.65, SLATE);
      } else {
        const spans: [number, number][] = [];
        for (let x = 2.8; x < L - 2.8; x += 4.6) spans.push([x - 0.85, x + 0.85]);
        if (spans.length) fac.win(spans, 1.15, 2.65, SLATE);
      }
    });
  });
}

/** Burto's Neighborhood Shop (920 Market St, osm-w1169238991): warm brick & cream stucco storefront with bronze eave coping, burgundy entry awning & side windows. */
export function buildBurtos(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  const WALL = '#dfd5c3';
  const BRICK = '#944a38';
  const BURGUNDY = '#7b242c';
  const BRONZE = '#35312e';

  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.stucco, colour: WALL, overhang: 0 });
  const h = 2.9;
  // North Market St front ([0, -1]), West ([-1, 0]), East ([1, 0]), South ([0, 1])
  const dirs: [number, number][] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

  dirs.forEach((dir, dIdx) => {
    dressEdges(m, b, ox, oz, base, dir, 1, 7, (f, fac, L) => {
      f.box(-0.06, L + 0.06, h - 0.34, h + 0.08, -0.08, 0.2, BRONZE, S.plain, true, true);
      f.box(-0.04, L + 0.04, -0.3, 0.85, 0.02, 0.14, BRICK, S.brick);

      if (dIdx === 0) {
        // North Market St storefront (9.8 m): glazed shopfront & burgundy awning
        fac.shop(1.2, L - 1.2, 0.08, 2.35, BRONZE);
        f.box(0.9, L - 0.9, 2.42, 2.75, 0.06, 1.25, BURGUNDY, S.plain, true, true);
      } else if (dIdx === 1 || dIdx === 2) {
        // Side 18.3 m facades: rhythmic shop windows
        const spans: [number, number][] = [];
        for (let x = 2.6; x < L - 2.6; x += 4.2) spans.push([x - 0.9, x + 0.9]);
        if (spans.length) fac.win(spans, 1.05, 2.3, BRONZE);
      }
    });
  });
}
