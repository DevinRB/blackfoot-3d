/**
 * Idaho Potato Museum in the 1913 Oregon Short Line depot, with the giant potato on its lawn.
 * Roof, outline and heights: lidar. Street side, entrance and potato: 2024 street photos. Potato position: lidar.
 * Track side (SE) and south end (SW): archival Union Pacific depot track-side photo (operator's bay gable,
 * paired double-hung windows, freight/baggage doors, eave brackets, and trackside platform apron).
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse } from '../engine/house';
import { S } from '../engine/surfaces';
import { Facade, Frame, signUv } from './kit';

const STONE = '#bba894', QUOIN = '#cfc0ae', EAVE = '#e9e7e0';

export function buildDepot(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.ashlar, colour: STONE, overhang: 1.25 });
  const NW: [number, number] = [-0.78, -0.62];
  const SE: [number, number] = [0.78, 0.62];
  const wall = (dir: [number, number], rank = 0, inset = 1.25) => { const f = Frame.wall(m, b, dir, ox, oz, base, inset + 0.1); return rank ? Frame.wall(m, b, dir, ox, oz, base, inset + 0.1, rank) : f; };
  const brackets = (f: Frame, x0: number, x1: number, y = 3.55) => { for (let x = x0; x < x1; x += 1.3) f.box(x, x + 0.14, y - 0.2, y, 0.1, 1.15, EAVE, S.plain, true); };
  const quoins = (f: Frame, x0: number, x1: number) => { for (let y = 0; y < 3.3; y += 0.8) { f.box(x0, x1, y, y + 0.4, 0, 0.15, QUOIN, S.plain); } };
  const plinth = (f: Frame, a: number, c: number) => f.box(a, c, -0.4, 0.55, 0, 0.17, '#9a8673', S.ashlar);

  // Southern part of the street side: white door, two small windows, dark double door. The potato stands in front.
  const s = wall(NW);
  if (s) {
    const f = new Facade(s);
    plinth(s, 1.3, 22.4); quoins(s, 21.6, 22.45);
    f.door(2.3, 3.2, 2.7, '#efede6'); f.win([[5.5, 6.8], [12.8, 13.7]], 1.75, 2.75, '#f2f0ea', '#c4b5a2');
    s.box(16, 18.1, 0, 2.9, 0.05, 0.14, '#3b2a24'); f.door(16.15, 17.03, 2.3, '#3b2f2a'); f.door(17.1, 17.98, 2.3, '#3b2f2a');
    s.box(20.4, 20.55, 0.2, 3.4, 0.1, 0.22, EAVE); brackets(s, 1.4, 22.7);
  }
  // Northern part: stone entrance with a gabled parapet
  const n = wall(NW, 1);
  if (n) {
    const f = new Facade(n);
    plinth(n, 1.3, 7); plinth(n, 13, 20.6); quoins(n, 1.25, 2.1);
    f.win([[3.3, 4.55], [4.9, 6.1], [14.3, 15.3], [18.8, 20]], 1.15, 2.95, '#f4f2ec', '#c4b5a2'); f.win([[16.3, 17.2]], 1.15, 2.95, '#f4f2ec', '#c4b5a2');
    n.slab([[7, -0.4], [8.65, -0.4], [8.65, 3.1], [7, 3.1]], -0.3, 1.9, STONE, S.ashlar); n.slab([[11.35, -0.4], [13.1, -0.4], [13.1, 3.1], [11.35, 3.1]], -0.3, 1.9, STONE, S.ashlar);
    n.slab([[7, 3.1], [13.1, 3.1], [13.1, 5], [12.4, 5.05], [10.9, 5.9], [10.05, 6.35], [9.2, 5.9], [7.7, 5.05], [7, 5]], -2.6, 1.9, STONE, S.ashlar);
    n.box(8.65, 11.35, 2.9, 3.1, 1.2, 1.98, QUOIN, S.plain, true); // lintel
    for (const [a, c, y] of [[6.9, 7.75, 5], [12.35, 13.2, 5]]) { n.box(a, c, y, y + 0.55, 1.2, 2.05, QUOIN, S.plain, true, true); n.box(a + 0.15, c - 0.15, y + 0.55, y + 0.75, 1.35, 1.9, QUOIN, S.plain, false, true); }
    for (const [x0, y0, x1, y1] of [[7.7, 5.05, 9.2, 5.9], [9.2, 5.9, 10.05, 6.35], [10.05, 6.35, 10.9, 5.9], [10.9, 5.9, 12.4, 5.05]]) n.slab([[x0, y0], [x1, y1], [x1, y1 + 0.18], [x0, y0 + 0.18]], -2.6, 2.02, QUOIN);
    n.quad(8.65, 11.35, 0, 3, 0.9, [50, 40, 36], S.plain);
    const d = new Facade(new Frame(m, n.p(0, 0, 0.8).slice(0, 3) as [number, number, number], n.e, n.n));
    d.door(8.95, 9.95, 2.2, '#3b2f2a'); d.door(10.05, 11.05, 2.2, '#3b2f2a'); d.slit(8.95, 11.05, 2.35, 2.85);
    n.post(10.05, 1.5, 6.3, 11.2, 0.05, 0.03, '#8d9196', S.plain, 5); // flagpole
    n.box(8.2, 11.8, -0.4, 0.02, 1.9, 3.4, '#a8a49b', S.stucco); for (let i = 0; i < 3; i++) n.box(8.4, 11.6, -0.6, -0.12 - i * 0.14, 3.4 + i * 0.32, 3.72 + i * 0.32, '#b4b0a6', S.stucco);
    for (const x of [8.3, 11.7]) for (const o of [2, 2.7, 3.35]) n.post(x, o, 0, 0.95, 0.025, 0.025, '#77797c', S.plain, 4); for (const x of [8.27, 11.67]) n.box(x, x + 0.06, 0.9, 0.96, 1.95, 3.4, '#77797c', S.plain, true, true);
    n.box(2.1, 2.24, 0.2, 3.4, 0.1, 0.22, EAVE); brackets(n, 1.4, 6.4); brackets(n, 13.9, 20);
  }
  // Track side (SE, 44.8 m): baggage/freight doors, paired double-hung windows, projecting operator's bay with
  // stepped stone parapet gable, continuous eave brackets, and concrete trackside platform apron.
  const se = wall(SE);
  if (se) {
    const f = new Facade(se);
    // Trackside concrete platform apron + darker curb edge
    se.box(1.0, 43.8, -0.38, 0.04, 0.0, 4.1, '#a8a49b', S.stucco, false, true);
    se.box(1.0, 43.8, -0.38, 0.06, 4.1, 4.32, '#8b877f', S.plain, false, true);
    // Stone plinth segments (breaking at baggage/freight doors) + corner quoins
    plinth(se, 1.3, 4.9); plinth(se, 7.6, 12.1); plinth(se, 14.8, 24.4); plinth(se, 26.0, 43.5);
    quoins(se, 1.25, 2.1); quoins(se, 42.7, 43.55);
    // Two wide dark timber baggage/freight double doors in the southern freight wing
    for (const dx of [5.0, 12.2]) {
      se.box(dx, dx + 2.5, 0.04, 2.85, 0.04, 0.14, '#3b2a24');
      f.door(dx + 0.14, dx + 1.21, 2.35, '#3b2f2a');
      f.door(dx + 1.29, dx + 2.36, 2.35, '#3b2f2a');
      f.slit(dx + 0.14, dx + 2.36, 2.42, 2.78);
    }
    // Passenger platform door just south of the operator's bay
    se.box(24.5, 25.9, 0.04, 2.85, 0.04, 0.14, '#3b2a24');
    f.door(24.64, 25.76, 2.3, '#3b2f2a');
    f.slit(24.64, 25.76, 2.38, 2.75);
    // Paired tall double-hung white-trimmed windows along freight and waiting-room bays
    f.win([[2.6, 3.8], [8.7, 9.8], [10.1, 11.2], [16.4, 17.6], [18.0, 19.2], [21.0, 22.2], [22.6, 23.8]], 1.15, 2.95, '#f4f2ec', '#c4b5a2');
    f.win([[34.4, 35.6], [36.0, 37.2], [38.8, 40.0], [40.4, 41.6]], 1.15, 2.95, '#f4f2ec', '#c4b5a2');
    // Projecting telegrapher's / operator's bay window + stepped stone parapet gable (clears the 1.25 m eave)
    se.box(26.8, 32.8, -0.38, 0.55, 0.0, 1.38, '#9a8673', S.ashlar, false, true);
    se.box(26.8, 32.8, 0.55, 3.25, 0.0, 1.3, STONE, S.ashlar, false, true);
    se.box(26.7, 32.9, 3.2, 3.4, 0.0, 1.46, QUOIN, S.plain, true, true);
    se.slab([[26.8, 3.25], [32.8, 3.25], [32.8, 5.0], [32.1, 5.05], [30.65, 5.9], [29.8, 6.32], [28.95, 5.9], [27.5, 5.05], [26.8, 5.0]], -2.4, 1.34, STONE, S.ashlar);
    for (const [a, c, y] of [[26.7, 27.55, 5.0], [32.05, 32.9, 5.0]]) {
      se.box(a, c, y, y + 0.5, 0.75, 1.46, QUOIN, S.plain, true, true);
      se.box(a + 0.14, c - 0.14, y + 0.5, y + 0.68, 0.88, 1.34, QUOIN, S.plain, false, true);
    }
    for (const [x0, y0, x1, y1] of [[27.5, 5.05, 28.95, 5.9], [28.95, 5.9, 29.8, 6.32], [29.8, 6.32, 30.65, 5.9], [30.65, 5.9, 32.1, 5.05]]) {
      se.slab([[x0, y0], [x1, y1], [x1, y1 + 0.18], [x0, y0 + 0.18]], -2.4, 1.44, QUOIN);
    }
    const bay = new Facade(new Frame(m, se.p(0, 0, 1.3).slice(0, 3) as [number, number, number], se.e, se.n));
    bay.win([[27.35, 28.55], [29.2, 30.4], [31.05, 32.25]], 1.05, 2.92, '#f4f2ec', '#c4b5a2');
    // Continuous white eave brackets flanking the operator's gable
    brackets(se, 1.4, 26.2);
    brackets(se, 33.4, 43.4);
    // Classic dark-iron railroad platform benches & warm dusk bollard lamps along trackside apron
    for (const bx of [11.6, 34.2]) {
      se.box(bx, bx + 1.7, 0.48, 0.56, 2.15, 2.62, '#6d4c36', S.plain, true, true);
      se.box(bx, bx + 1.7, 0.56, 0.90, 2.12, 2.20, '#6d4c36', S.plain, true, true);
      se.box(bx + 0.12, bx + 0.24, 0.12, 0.48, 2.18, 2.58, '#2d3136', S.plain);
      se.box(bx + 1.46, bx + 1.58, 0.12, 0.48, 2.18, 2.58, '#2d3136', S.plain);
    }
    for (const lx of [5.4, 24.4, 41.8]) {
      se.box(lx - 0.10, lx + 0.10, 0.12, 0.98, 2.55, 2.75, '#2d3136', S.plain, false, true);
      se.box(lx - 0.08, lx + 0.08, 0.88, 1.06, 2.57, 2.73, '#fed683', S.plain, true, true);
      se.box(lx - 0.11, lx + 0.11, 1.06, 1.12, 2.54, 2.76, '#2d3136', S.plain, true, true);
    }
  }
  // Ends, each with the old station name board on the hip
  const board = (f: Frame, x: number, dy = 0) => { f.box(x - 1.6, x + 1.6, 4.35 + dy, 4.95 + dy, -0.75, -0.65, EAVE, S.plain, true, true); f.quad(x - 1.5, x + 1.5, 4.4 + dy, 4.9 + dy, -0.64, [255, 255, 255], S.signs, signUv('depot')); };
  const ne = wall([0.62, -0.78]), sw = wall([-0.62, 0.78]);
  if (ne) { const f = new Facade(ne); plinth(ne, 1.3, 15.6); f.win([[7.2, 8.3], [8.7, 9.8]], 1.3, 3, '#f4f2ec', '#c4b5a2'); f.win([[12.9, 13.7]], 2, 2.9, '#f4f2ec', '#c4b5a2'); brackets(ne, 1.4, 15.8); board(ne, 9.9); }
  if (sw) {
    const f = new Facade(sw);
    plinth(sw, 1.3, 14.2); quoins(sw, 1.25, 2.1); quoins(sw, 13.4, 14.25);
    f.door(2.4, 3.4, 2.55, '#efede6');
    f.win([[5.8, 6.9], [7.3, 8.4], [10.4, 11.5], [11.9, 13.0]], 1.3, 3.0, '#f4f2ec', '#c4b5a2');
    brackets(sw, 1.4, 14.4); board(sw, 4.5, 0.22);
  }
  // Chimney at the measured ridge position
  const c = Frame.at(m, 383.4 - ox, b.y - base, 57 - oz, Math.atan2(NW[0], NW[1]));
  c.box(-0.45, 0.45, 6, 8.5, -0.35, 0.35, '#9a5f4c', S.brick, false, true); c.box(-0.55, 0.55, 8.5, 8.7, -0.45, 0.45, '#b9ab9a', S.plain, true, true);

  potato(m, 371.4 - ox, 1372.2 - base, 57 - oz, Math.atan2(NW[0], NW[1]));
  // Landscaped shrub border & weathered railroad-tie parking wheel stops along the NW museum lot edge
  const df = Frame.at(m, 371.4 - ox, 1372.2 - base, 57 - oz, Math.atan2(NW[0], NW[1]));
  for (const sx of [-4.6, -3.4, 3.4, 4.6]) {
    df.blob(sx, 0.36, -1.6, 0.56, 0.38, 0.52, '#47653e', 0, 0.02, 7, 4);
  }
  for (const wx of [-8.8, -5.6, 5.6, 8.8]) {
    df.box(wx - 0.95, wx + 0.95, -0.2, 0.16, 4.8, 5.04, '#5a4634', S.batten, false, true);
  }
}

/** The giant baked potato: 4.9 m long, 2.8 m to the top of the butter, sour cream included. */
function potato(m: Mesher, x: number, y: number, z: number, ang: number) {
  const f = Frame.at(m, x, y, z, ang);
  f.blob(0, 1.28, 0, 2.45, 1.02, 1.05, '#c08f55', -1, 0.018, 18, 8);
  f.blob(0, 1.72, 0, 2, 0.78, 0.94, '#f3efe4', 0.02, 0.05, 18, 5);
  f.box(-0.32, 0.32, 2.42, 2.74, -0.24, 0.24, '#edd58a', S.plain, false, true);
  f.box(-2.05, 2.05, 0.1, 1.02, 1.02, 1.12, '#7a5a34', S.plain, true, true);
  f.quad(-2, 2, 0.14, 0.98, 1.13, [255, 255, 255], S.signs, signUv('potato'));
  for (const a of [-1.8, 1.8]) f.box(a - 0.06, a + 0.06, -0.3, 0.1, 1.03, 1.1, '#7a5a34');
  f.box(-1.5, 1.5, -0.3, 0.4, -0.5, 0.5, '#8d857b', S.stucco, false, true);
}
