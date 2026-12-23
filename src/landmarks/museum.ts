/**
 * Bingham County Historical Museum (190 N Shilling Ave, osm-w369717709).
 * Footprint and height: lidar / OSM. Dark basalt/lava-rock lower story, gray-blue shingled
 * upper story, 4 white Tuscan porch columns, white rooftop porch balustrade with finials,
 * centered concrete steps, paired roof dormers, and stone chimneys: from public museum photos.
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse } from '../engine/house';
import { S } from '../engine/surfaces';
import { edges, Facade, Frame } from './kit';

const SHINGLE = '#7b8892';
const LAVA = '#444649';
const TRIM = '#f3f1eb';
const BELT = '#cfc9be';
const STEP = '#cbc6bc';
const IRON = '#2c2f33';
const DOOR = '#3f3834';

export function buildHistoricalMuseum(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.shingle, colour: SHINGLE, overhang: 0.55 });

  const E: [number, number] = [0.97, -0.25];
  const W: [number, number] = [-0.97, 0.25];
  const N: [number, number] = [-0.25, -0.97];
  const Sdir: [number, number] = [0.25, 0.97];

  const wrapStoneBase = (dir: [number, number], rank = 0) => {
    const es = edges(b).filter((q) => q.n[0] * dir[0] + q.n[1] * dir[1] > 0.93).sort((p, q) => q.L - p.L);
    const edge = es[rank];
    if (!edge || edge.L < 4) return null;
    const f = Frame.wall(m, b, dir, ox, oz, base, 0, rank);
    if (!f) return null;
    const L = edge.L;
    // Basalt / lava-rock ground story cladding + pale stone belt course
    f.box(-0.04, L + 0.04, -0.4, 3.65, 0.02, 0.14, LAVA, S.ashlar);
    f.box(-0.06, L + 0.06, 3.65, 3.82, 0.02, 0.19, BELT, S.plain, true);
    return { f, L };
  };

  // Street front facing East (190 N Shilling Ave): 4 white columns, rooftop balustrade, centered stairs, dormers
  const front = wrapStoneBase(E, 0);
  if (front) {
    const { f, L } = front;
    const fac = new Facade(f);
    // Front door and flanking tall windows behind the porch
    const mid = L * 0.5;
    fac.door(mid - 0.55, mid + 0.55, 2.95, DOOR);
    fac.win(
      [
        [1.4, 2.7],
        [L - 2.7, L - 1.4],
      ],
      1.25,
      3.05,
      TRIM,
      BELT,
    );

    // Raised lava-rock porch base & concrete deck
    const p0 = 0.25;
    const p1 = L - 0.25;
    const pOut = 2.65;
    f.box(p0, p1, -0.4, 0.78, 0.08, pOut, LAVA, S.ashlar);
    f.box(p0 - 0.08, p1 + 0.08, 0.78, 0.92, 0.08, pOut + 0.1, STEP, S.stucco, true);

    // Centered concrete entry steps (5 risers) + black iron handrail
    const s0 = mid - 1.95;
    const s1 = mid + 1.95;
    for (let i = 0; i < 5; i++) {
      const yTop = 0.78 - i * 0.16;
      f.box(s0, s1, -0.35, yTop, pOut + i * 0.3, pOut + (i + 1) * 0.32, STEP, S.stucco);
    }
    f.post(s0 + 0.12, pOut + 1.55, 0, 1.05, 0.025, 0.025, IRON, S.plain, 4);
    f.post(s0 + 0.12, pOut + 0.1, 0.9, 1.75, 0.025, 0.025, IRON, S.plain, 4);

    // 4 classic white tapered Tuscan columns with bases and capitals
    const colXs = [p0 + 0.55, mid - 1.65, mid + 1.65, p1 - 0.55];
    for (const cx of colXs) {
      f.box(cx - 0.28, cx + 0.28, 0.92, 1.12, pOut - 0.52, pOut + 0.04, TRIM, S.plain);
      f.post(cx, pOut - 0.24, 1.12, 3.72, 0.23, 0.18, TRIM, S.plain, 8);
      f.box(cx - 0.27, cx + 0.27, 3.72, 3.9, pOut - 0.51, pOut + 0.03, TRIM, S.plain, true);
    }

    // Porch entablature, cornice & flat porch roof
    f.box(p0 - 0.18, p1 + 0.18, 3.9, 4.42, 0.06, pOut + 0.18, TRIM, S.plain, true, true);
    f.box(p0 - 0.3, p1 + 0.3, 4.42, 4.58, 0.06, pOut + 0.3, TRIM, S.plain, true, true);

    // Rooftop porch balustrade railing with posts & finials
    f.box(p0 + 0.15, p1 - 0.15, 5.18, 5.28, pOut - 0.18, pOut - 0.02, TRIM, S.plain, true, true);
    f.box(p0 + 0.15, p1 - 0.15, 4.62, 4.7, pOut - 0.16, pOut - 0.04, TRIM, S.plain, true, true);
    for (const bx of colXs) {
      f.box(bx - 0.14, bx + 0.14, 4.58, 5.38, pOut - 0.22, pOut + 0.02, TRIM, S.plain, false, true);
      f.post(bx, pOut - 0.1, 5.38, 5.62, 0.09, 0.02, TRIM, S.plain, 5);
    }
    for (let x = p0 + 0.95; x < p1 - 0.8; x += 0.45) {
      f.box(x - 0.03, x + 0.03, 4.7, 5.18, pOut - 0.13, pOut - 0.07, TRIM, S.plain);
    }

    // Paired upper-story roof dormers facing Shilling Ave
    for (const dx of [mid - 2.4, mid + 2.4]) {
      f.box(dx - 0.95, dx + 0.95, 5.3, 6.95, -0.5, 0.75, SHINGLE, S.shingle, false, true);
      f.box(dx - 1.15, dx + 1.15, 6.95, 7.12, -0.6, 0.95, TRIM, S.plain, true, true);
      fac.win([[dx - 0.55, dx + 0.55]], 5.55, 6.7, TRIM);
    }
  }
  // Secondary east wall segment (if recessed bay exists)
  const front2 = wrapStoneBase(E, 1);
  if (front2) {
    const fac = new Facade(front2.f);
    fac.win([[1.3, 2.5]], 1.25, 3.0, TRIM, BELT);
    fac.win([[1.3, 2.5]], 4.4, 5.8, TRIM);
  }

  // Side & rear faces: stone base + double-hung windows + tall lava-rock chimneys
  for (const [dir, isNorth] of [[N, true], [Sdir, false], [W, false]] as [[number, number], boolean][]) {
    const side = wrapStoneBase(dir, 0);
    if (!side) continue;
    const { f, L } = side;
    const fac = new Facade(f);
    const spans: [number, number][] = [];
    for (let x = 1.6; x + 1.1 < L - 1.2; x += 3.1) spans.push([x, x + 1.05]);
    if (spans.length) {
      fac.win(spans, 1.25, 2.95, TRIM, BELT);
      fac.win(spans, 4.35, 5.75, TRIM);
    }
    if (isNorth) {
      // Tall exterior lava-rock chimney rising above the roof
      f.box(L * 0.5 - 0.55, L * 0.5 + 0.55, -0.4, 10.2, -0.45, 0.45, LAVA, S.ashlar, false, true);
      f.box(L * 0.5 - 0.63, L * 0.5 + 0.63, 10.2, 10.4, -0.52, 0.52, BELT, S.plain, true, true);
    }
  }
}
