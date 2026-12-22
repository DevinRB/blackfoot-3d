/**
 * Idaho Potato Museum in the 1913 Oregon Short Line depot, with the giant potato on its lawn.
 * Roof, outline and heights: lidar. Doors, windows, entrance and potato: 2024 street photos. Potato position: lidar.
 * Not seen in any photo: the track side and most of the south end; those walls are left plain.
 */
// PHOTO: 130 NW Main, track side and south end: doors, windows, platform canopy. Plain walls until then
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse } from '../engine/house';
import { S } from '../engine/surfaces';
import { Facade, Frame, signUv } from './kit';

const STONE = '#bba894', QUOIN = '#cfc0ae', EAVE = '#e9e7e0';

export function buildDepot(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { bare: true, wall: S.ashlar, colour: STONE, overhang: 1.25 });
  const NW: [number, number] = [-0.78, -0.62];
  const wall = (dir: [number, number], rank = 0, inset = 1.25) => { const f = Frame.wall(m, b, dir, ox, oz, base, inset + 0.1); return rank ? Frame.wall(m, b, dir, ox, oz, base, inset + 0.1, rank) : f; };
  const brackets = (f: Frame, L: number, y = 3.55) => { for (let x = 1.4; x < L - 1; x += 1.3) f.box(x, x + 0.14, y - 0.2, y, 0.1, 1.15, EAVE, S.plain, true); };
  const quoins = (f: Frame, x0: number, x1: number) => { for (let y = 0; y < 3.3; y += 0.8) { f.box(x0, x1, y, y + 0.4, 0, 0.15, QUOIN, S.plain); } };
  const plinth = (f: Frame, a: number, c: number) => f.box(a, c, -0.4, 0.55, 0, 0.17, '#9a8673', S.ashlar);

  // Southern part of the street side: white door, two small windows, dark double door. The potato stands in front.
  const s = wall(NW);
  if (s) {
    const f = new Facade(s);
    plinth(s, 1.3, 22.4); quoins(s, 21.6, 22.45);
    f.door(2.3, 3.2, 2.7, '#efede6'); f.win([[5.5, 6.8], [12.8, 13.7]], 1.75, 2.75, '#f2f0ea', '#c4b5a2');
    s.box(16, 18.1, 0, 2.9, 0.05, 0.14, '#3b2a24'); f.door(16.15, 17.03, 2.3, '#3b2f2a'); f.door(17.1, 17.98, 2.3, '#3b2f2a');
    s.box(20.4, 20.55, 0.2, 3.4, 0.1, 0.22, EAVE); brackets(s, 23.7);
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
    n.box(2.1, 2.24, 0.2, 3.4, 0.1, 0.22, EAVE); brackets(n, 7.4); for (let x = 13.9; x < 20; x += 1.3) n.box(x, x + 0.14, 3.35, 3.55, 0.1, 1.15, EAVE, S.plain, true);
  }
  // Ends, each with the old station name board on the hip
  const board = (f: Frame, x: number) => { f.box(x - 1.6, x + 1.6, 4.35, 4.95, -0.75, -0.65, EAVE, S.plain, true, true); f.quad(x - 1.5, x + 1.5, 4.4, 4.9, -0.64, [255, 255, 255], S.signs, signUv('depot')); };
  const ne = wall([0.62, -0.78]), sw = wall([-0.62, 0.78]);
  if (ne) { const f = new Facade(ne); plinth(ne, 1.3, 15.6); f.win([[7.2, 8.3], [8.7, 9.8]], 1.3, 3, '#f4f2ec', '#c4b5a2'); f.win([[12.9, 13.7]], 2, 2.9, '#f4f2ec', '#c4b5a2'); brackets(ne, 16.8); board(ne, 9.9); }
  if (sw) { const f = new Facade(sw); plinth(sw, 1.3, 14.2); f.door(1.4, 2.4, 2.5, '#efede6'); brackets(sw, 15.4); board(sw, 4.5); }
  // Chimney at the measured ridge position
  const c = Frame.at(m, 383.4 - ox, b.y - base, 57 - oz, Math.atan2(NW[0], NW[1]));
  c.box(-0.45, 0.45, 6, 8.5, -0.35, 0.35, '#9a5f4c', S.brick, false, true); c.box(-0.55, 0.55, 8.5, 8.7, -0.45, 0.45, '#b9ab9a', S.plain, true, true);

  potato(m, 371.4 - ox, 1372.2 - base, 57 - oz, Math.atan2(NW[0], NW[1]));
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
