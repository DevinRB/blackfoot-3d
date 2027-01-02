import * as THREE from 'three';
import { TILE } from '../config';
import { U } from '../engine/env';
import { buildingMaterial } from '../engine/materials';
import { Mesher } from '../engine/mesher';
import { hash, rng } from '../engine/rng';
import { S } from '../engine/surfaces';
import type { World } from '../engine/world';
import { HANDMADE } from '../landmarks';
import { signUv } from '../landmarks/kit';
import type { Building, Frame, Layer, Unit } from './types';

type RGB = [number, number, number];
const LAMP_WARM: RGB = [254, 214, 131]; // odd blue bit triggers warm dusk emissive glow in buildingMaterial
const CAR_COLORS: RGB[] = [
  [214, 216, 218], // silver
  [238, 236, 230], // white
  [86, 102, 118],  // slate blue
  [124, 58, 54],   // maroon
  [82, 86, 90],    // charcoal
  [184, 170, 146], // champagne tan
  [66, 92, 74],    // forest green
];
const SHRUB_COLORS: RGB[] = [
  [82, 112, 58],
  [96, 126, 66],
  [72, 100, 68],
  [108, 132, 68],
];

/** Verified OSM downtown intersection centers & active crosswalk leg masks ([+A, -A, +B, -B] along Main/Broadway and Bridge/Pacific axes). */
const DT_AXIS_A: [number, number] = [0.64, -0.77]; // NE along Main / Broadway / Ash / Shilling
const DT_AXIS_B: [number, number] = [0.78, 0.63];  // SE along Bridge / Pacific / Idaho / Judicial
const DOWNTOWN_CROSSWALKS: [number, number, [number, number, number, number]][] = [
  [277.4, 146.9, [8.6, 13.8, 0, 12.2]],   // NW/SW Main St & W Bridge St
  [344.9, 201.0, [10.8, 10.8, 11.4, 0]],  // NE/SE Main St & E Bridge St
  [185.9,  72.0, [11.2, 11.2, 11.2, 11.2]], // N/S Broadway St & W Bridge St
  [338.6,  68.4, [10.6, 10.6, 0, 10.6]],  // NW Main St & W Pacific St
  [411.8, 119.6, [10.6, 10.6, 10.6, 0]],  // NE Main St & E Pacific St
  [249.7,  -5.7, [10.6, 10.6, 10.6, 10.6]], // N Broadway St & W Pacific St
  [213.2, 222.4, [10.6, 10.6, 0, 10.6]],  // SW Main St & W Judicial St
  [280.8, 278.8, [10.6, 10.6, 10.6, 0]],  // SE Main St & E Judicial St
  [124.0, 148.6, [10.6, 10.6, 10.6, 10.6]], // S Broadway St & W Judicial St
  [403.1,  -8.1, [10.6, 10.6, 0, 10.6]],  // NW Main St & W Idaho St
  [472.2,  45.4, [10.6, 10.6, 10.6, 0]],  // NE Main St & E Idaho St
  [116.2,  13.0, [10.6, 10.6, 10.6, 10.6]], // N/S Ash St & W Bridge St
  [441.1, 279.5, [11.0, 11.0, 11.0, 11.0]], // E Bridge St & N/S Shilling Ave
];

/** Painted white thermoplastic continental crosswalk bars on a single intersection leg (10 tris). */
function addCrosswalkLeg(
  m: Mesher, world: World, ox: number, oz: number, base: number,
  ix: number, iz: number, dx: number, dz: number,
  cwDist: number,
) {
  const rx = -dz, rz = dx; // perpendicular across roadway
  const paint: RGB = [244, 242, 236];
  // 5 crisp white continental ladder bars across the roadway; sample max corner ground + 0.24 to cleanly clear decalMaterial polygonOffset on slopes
  const hl = 1.05, hw = 0.28;
  for (const lat of [-3.2, -1.6, 0, 1.6, 3.2]) {
    const wx = ix + dx * cwDist + rx * lat;
    const wz = iz + dz * cwDist + rz * lat;
    const gMax = Math.max(
      world.ground(wx - dx * hl, wz - dz * hl),
      world.ground(wx + dx * hl, wz + dz * hl),
      world.ground(wx, wz),
    );
    flatQuad(m, wx - ox, gMax - base + 0.24, wz - oz, dx, dz, hl, hw, paint, S.plain);
  }
  // White thermoplastic stop bar across the oncoming right-hand approach lane behind the crosswalk (2 tris)
  const sbDist = cwDist + 2.65;
  const sbx = ix + dx * sbDist - rx * 2.05;
  const sbz = iz + dz * sbDist - rz * 2.05;
  const sbY = Math.max(
    world.ground(sbx - rx * 1.8, sbz - rz * 1.8),
    world.ground(sbx + rx * 1.8, sbz + rz * 1.8),
    world.ground(sbx, sbz),
  );
  flatQuad(m, sbx - ox, sbY - base + 0.24, sbz - oz, dx, dz, 0.24, 1.85, paint, S.plain);
}

/** Downtown arterial corridor segments for double-yellow centerlines (measured dead-center between facing storefronts): [ax, az, bx, bz, padA, padB]. */
const DOWNTOWN_CENTERLINES: [number, number, number, number, number, number][] = [
  // NE/SE Main St (east of Union Pacific tracks)
  [279.1, 277.4, 343.2, 199.6, 15.0, 15.5], // SE Judicial -> E Bridge
  [343.2, 199.6, 410.1, 118.2, 15.5, 15.0], // NE E Bridge -> E Pacific
  [410.1, 118.2, 470.5,  44.0, 15.0, 15.0], // NE E Pacific -> E Idaho
  // W & E Bridge St (skipping railroad crossing span between NW Main and NE Main)
  [113.3,  16.5, 183.0,  75.5, 15.0, 15.5], // W Bridge: Ash -> Broadway
  [183.0,  75.5, 274.5, 150.4, 15.5, 17.5], // W Bridge: Broadway -> NW Main
  [342.0, 204.5, 438.2, 283.0, 16.0, 15.5], // E Bridge: NE Main -> Shilling
  // N & S Broadway St
  [127.6, 151.5, 189.5,  74.9, 15.0, 15.5], // S Broadway: Judicial -> Bridge
  [189.5,  74.9, 253.3,  -2.8, 15.5, 15.0], // N Broadway: Bridge -> Pacific
];

/** Painted double-yellow thermoplastic centerline along a straight downtown arterial segment. */
function addDoubleYellowCenterline(
  m: Mesher, world: World, ox: number, oz: number, base: number,
  ax: number, az: number, bx: number, bz: number, padA: number, padB: number,
) {
  const fullL = Math.hypot(bx - ax, bz - az);
  if (fullL <= padA + padB + 4) return;
  const dx = (bx - ax) / fullL, dz = (bz - az) / fullL;
  const rx = -dz, rz = dx;
  const sx = ax + dx * padA, sz = az + dz * padA;
  const span = fullL - padA - padB;
  const segs = Math.max(2, Math.ceil(span / 14));
  const segL = span / segs;
  const yellow: RGB = [228, 178, 44];
  for (let i = 0; i < segs; i++) {
    const mid = (i + 0.5) * segL;
    const mx = sx + dx * mid, mz = sz + dz * mid;
    if (mx < ox || mx >= ox + TILE || mz < oz || mz >= oz + TILE) continue;
    const hl = segL * 0.5 + 0.08;
    const gMax = Math.max(
      world.ground(mx - dx * hl, mz - dz * hl),
      world.ground(mx + dx * hl, mz + dz * hl),
      world.ground(mx, mz),
    );
    const y = gMax - base + 0.28;
    for (const off of [-0.15, 0.15]) {
      flatQuad(m, mx + rx * off - ox, y, mz + rz * off - oz, dx, dz, hl, 0.065, yellow, S.plain);
    }
  }
}

/** Signalized downtown intersections: [ix, iz, offA1, offB1, offA2, offB2] placing signal poles cleanly on sidewalk corners. */
const DOWNTOWN_SIGNALS: [number, number, number, number, number, number][] = [
  [277.4, 146.9,  9.6, 12.0, 16.5, 11.5], // NW/SW Main St & W Bridge St (wide 4-lane US-26/91)
  [344.9, 201.0, 11.5, 11.5, 11.5, 11.5], // NE/SE Main St & E Bridge St
  [185.9,  72.0, 11.6, 11.2, 11.6, 11.2], // N/S Broadway St & W Bridge St
  [338.6,  68.4, 11.2, 11.2, 11.2, 11.2], // NW Main St & W Pacific St
  [213.2, 222.4, 11.2, 11.2, 11.2, 11.2], // SW Main St & W Judicial St
  [441.1, 279.5, 11.6, 11.6, 11.6, 11.6], // E Bridge St & N/S Shilling Ave
];

/** Cantilevered traffic signal mast arm, two hanging 3-aspect signal heads & corner pedestrian signal post. */
function addTrafficSignalCorner(
  m: Mesher, world: World, ox: number, oz: number, base: number,
  px: number, pz: number, armX: number, armZ: number, faceX: number, faceZ: number,
) {
  const y = world.ground(px, pz) - base;
  const lx = px - ox, lz = pz - oz;
  const steel: RGB = [118, 124, 130], housing: RGB = [42, 46, 50], baseCol: RGB = [196, 192, 184];
  // Concrete base + vertical galvanized mast pole + horizontal cantilever arm
  obox(m, lx, y, lz, armX, armZ, 0.24, 0.42, 0.24, baseCol, S.stucco);
  obox(m, lx, y + 0.42, lz, armX, armZ, 0.11, 5.95, 0.11, steel, S.plain);
  const armL = 6.4;
  obox(m, lx + armX * (armL * 0.5), y + 5.75, lz + armZ * (armL * 0.5), armX, armZ, armL * 0.5, 0.15, 0.09, steel, S.plain);
  // Two hanging 3-aspect traffic signal heads with red / amber / green lenses
  for (const dist of [3.0, 5.4]) {
    const hx = lx + armX * dist, hz = lz + armZ * dist;
    obox(m, hx, y + 4.78, hz, faceX, faceZ, 0.15, 0.94, 0.17, housing, S.plain);
    obox(m, hx + faceX * 0.16, y + 5.42, hz + faceZ * 0.16, faceX, faceZ, 0.04, 0.20, 0.11, [218, 52, 43], S.plain);
    obox(m, hx + faceX * 0.16, y + 5.14, hz + faceZ * 0.16, faceX, faceZ, 0.04, 0.20, 0.11, [232, 168, 38], S.plain);
    obox(m, hx + faceX * 0.16, y + 4.86, hz + faceZ * 0.16, faceX, faceZ, 0.04, 0.20, 0.11, [44, 178, 87], S.plain);
  }
  // Corner pedestrian crosswalk push-button pole + slatted downtown steel trash receptacle
  const pbx = lx + faceX * 1.15, pbz = lz + faceZ * 1.15;
  obox(m, pbx, y, pbz, faceX, faceZ, 0.05, 1.38, 0.05, steel, S.plain);
  obox(m, pbx + faceX * 0.07, y + 0.96, pbz + faceZ * 0.07, faceX, faceZ, 0.04, 0.22, 0.07, [228, 184, 42], S.plain);
  obox(m, pbx + faceX * 0.06, y + 1.22, pbz + faceZ * 0.06, faceX, faceZ, 0.02, 0.18, 0.09, [236, 236, 232], S.plain);
  const tcx = lx - armX * 1.35, tcz = lz - armZ * 1.35;
  obox(m, tcx, y, tcz, armX, armZ, 0.24, 0.88, 0.24, [44, 48, 54], S.ribbed);
  obox(m, tcx, y + 0.88, tcz, armX, armZ, 0.26, 0.08, 0.26, [58, 62, 68], S.plain);
  // Raised downtown brick sidewalk planter bed with concrete cap & manicured evergreen shrub
  const plx = lx - faceX * 2.25, plz = lz - faceZ * 2.25;
  obox(m, plx, y, plz, faceX, faceZ, 0.54, 0.48, 0.54, [152, 88, 68], S.brick);
  obox(m, plx, y + 0.48, plz, faceX, faceZ, 0.58, 0.07, 0.58, baseCol, S.stucco);
  addShrub(m, plx, y + 0.54, plz, 0.36, 0.46, [66, 98, 58], (px + pz) * 0.13);
  // Navy-blue USPS mail collection drop box near central downtown corners (Main & Bridge, Main & Judicial)
  if (Math.hypot(px - 277.4, pz - 146.9) < 28 || Math.hypot(px - 213.2, pz - 222.4) < 28) {
    const mbx = lx - armX * 2.25, mbz = lz - armZ * 2.25;
    obox(m, mbx, y, mbz, armX, armZ, 0.28, 0.14, 0.28, [34, 52, 84], S.plain);
    obox(m, mbx, y + 0.14, mbz, armX, armZ, 0.26, 0.94, 0.26, [30, 63, 114], S.plain);
    obox(m, mbx, y + 1.08, mbz, armX, armZ, 0.27, 0.16, 0.27, [36, 72, 128], S.plain);
    obox(m, mbx + faceX * 0.24, y + 0.86, mbz + faceZ * 0.24, faceX, faceZ, 0.05, 0.14, 0.20, [210, 214, 218], S.plain);
  }
  // Classic dark-iron downtown pedestal street clock with dusk-glowing faces at central Main & Bridge
  if (Math.hypot(px - 277.4, pz - 146.9) < 28 && px > 277.4) {
    const ckx = lx + armX * 1.45 - faceX * 1.15, ckz = lz + armZ * 1.45 - faceZ * 1.15;
    const iron: RGB = [38, 42, 48];
    obox(m, ckx, y, ckz, armX, armZ, 0.28, 0.45, 0.28, iron, S.plain);
    obox(m, ckx, y + 0.45, ckz, armX, armZ, 0.12, 2.55, 0.12, iron, S.plain);
    obox(m, ckx, y + 3.00, ckz, faceX, faceZ, 0.18, 0.78, 0.42, iron, S.plain);
    obox(m, ckx, y + 3.08, ckz, faceX, faceZ, 0.20, 0.56, 0.30, [254, 224, 155], S.plain);
    obox(m, ckx, y + 3.78, ckz, armX, armZ, 0.09, 0.26, 0.09, [206, 174, 88], S.plain);
  }
  // Painted cast-iron downtown newspaper / community brochure honor box beside the brick planter
  const hbx = lx - faceX * 3.25, hbz = lz - faceZ * 3.25;
  const hbColors: RGB[] = [[36, 74, 118], [46, 98, 66], [138, 46, 48], [186, 134, 42]];
  const hbCol = hbColors[Math.abs(Math.round(px + pz)) % hbColors.length];
  obox(m, hbx, y, hbz, faceX, faceZ, 0.14, 0.36, 0.14, [52, 56, 62], S.plain);
  obox(m, hbx, y + 0.36, hbz, faceX, faceZ, 0.22, 0.72, 0.24, hbCol, S.plain);
  obox(m, hbx + faceX * 0.21, y + 0.62, hbz + faceZ * 0.21, faceX, faceZ, 0.03, 0.34, 0.18, [226, 232, 236], S.plain);
  // Corner pedestrian signal post & crosswalk signal head
  const pdx = lx - faceX * 1.15, pdz = lz - faceZ * 1.15;
  const pdy = world.ground(px - faceX * 1.15, pz - faceZ * 1.15) - base;
  obox(m, pdx, pdy, pdz, armX, armZ, 0.055, 2.35, 0.055, steel, S.plain);
  obox(m, pdx, pdy + 2.15, pdz, armX, armZ, 0.14, 0.34, 0.13, housing, S.plain);
  obox(m, pdx + armX * 0.14, pdy + 2.22, pdz + armZ * 0.14, armX, armZ, 0.03, 0.18, 0.09, [238, 132, 49], S.plain);
}

/** Downtown curbside parked-car corridor specs: [startX, startZ, dirX, dirZ, lateralOffset, distances[], seedKey]. */
const DOWNTOWN_CURB_CARS: [number, number, number, number, number, number[], string][] = [
  // NW Main St storefront curb lanes (double yellow sits at lat=-4.9; outer curb lanes are at lat=-11.6 NW & +2.2 SE)
  [277.4, 146.9,  0.64, -0.77, -11.6, [24, 38, 56, 72], 'nw-main-w'],
  [277.4, 146.9,  0.64, -0.77,   2.2, [28, 48, 66],     'nw-main-e'],
  // W Bridge St storefront curb lanes (between N Broadway & NW Main; cleanly on asphalt curb lanes)
  [185.9,  72.0,  0.78,  0.63,  -2.6, [24, 46, 68, 86], 'w-bridge-n'],
  [185.9,  72.0,  0.78,  0.63,   3.0, [32, 58, 80],     'w-bridge-s'],
  // N Broadway St storefront curb lanes (between W Bridge & W Pacific)
  [185.9,  72.0,  0.64, -0.77,   3.0, [36, 64],         'n-bway-e'],
];

/** Flat upward-facing oriented quad (2 tris vs 10 tris for obox) for painted markings & flush caps. */
function flatQuad(
  m: Mesher,
  cx: number, y: number, cz: number,
  ux: number, uz: number,
  hl: number, hw: number,
  c: RGB, layer: number = S.plain,
) {
  const vx = -uz, vz = ux;
  const P = (l: number, w: number) => [cx + ux * l + vx * w, y, cz + uz * l + vz * w];
  m.poly([P(-hl, hw), P(hl, hw), P(hl, -hw), P(-hl, -hw)], c, layer);
}

/** Oriented box helper in local tile coordinates. */
function obox(
  m: Mesher,
  cx: number, y0: number, cz: number,
  ux: number, uz: number,
  hl: number, h: number, hw: number,
  c: RGB, layer: number = S.plain,
) {
  const vx = -uz, vz = ux, y1 = y0 + h;
  const P = (l: number, w: number, y: number) => [cx + ux * l + vx * w, y, cz + uz * l + vz * w];
  const a = P(-hl, hw, y0), b = P(hl, hw, y0), d = P(hl, -hw, y0), e = P(-hl, -hw, y0);
  const A = P(-hl, hw, y1), B = P(hl, hw, y1), D = P(hl, -hw, y1), E = P(-hl, -hw, y1);
  m.poly([a, b, B, A], c, layer);
  m.poly([d, e, E, D], c, layer);
  m.poly([b, d, D, B], c, layer);
  m.poly([e, a, A, E], c, layer);
  m.poly([A, B, D, E], c, layer);
}

/** Low-poly stylized sedan or Idaho pickup truck (~52 tris) parked along a driveway. */
function addVehicle(m: Mesher, x: number, y: number, z: number, ux: number, uz: number, r: () => number) {
  const paint = CAR_COLORS[(r() * CAR_COLORS.length) | 0];
  const glass: RGB = [74, 92, 108];
  const tire: RGB = [42, 44, 46];
  const pickup = r() < 0.45;
  const L = pickup ? 2.45 : 2.15, W = 0.90;
  // Lower body
  obox(m, x, y + 0.24, z, ux, uz, L, pickup ? 0.62 : 0.56, W, paint, S.plain);
  // Cabin (set back on pickup, centered on sedan)
  const cabOff = pickup ? 0.22 : -0.10, cabL = pickup ? 0.85 : 1.05, cabH = pickup ? 0.62 : 0.52;
  obox(m, x + ux * cabOff, y + 0.82, z + uz * cabOff, ux, uz, cabL, cabH, W * 0.86, glass, S.plain);
  // Roof cap (2-tri flatQuad)
  flatQuad(m, x + ux * cabOff, y + 0.83 + cabH, z + uz * cabOff, ux, uz, cabL * 0.96, W * 0.84, paint, S.plain);
  // Single low-poly undercarriage/wheel shadow skirt
  obox(m, x, y, z, ux, uz, L * 0.86, 0.24, W * 0.94, tire, S.plain);
}

/** Stylized low-poly foundation shrub (single faceted prism, 10 tris). */
function addShrub(m: Mesher, x: number, y: number, z: number, rad: number, h: number, c: RGB, ang: number) {
  const ux = Math.cos(ang), uz = Math.sin(ang);
  obox(m, x, y, z, ux, uz, rad, h * 0.88, rad * 0.86, c, S.stucco);
}

/** Cobra-head street light + warm dusk lamp lens. */
function addStreetLight(m: Mesher, x: number, y: number, z: number, ux: number, uz: number) {
  const pole: RGB = [132, 134, 136];
  const armL = 1.8;
  obox(m, x, y, z, ux, uz, 0.09, 7.2, 0.09, pole, S.plain);
  obox(m, x + ux * (armL * 0.5), y + 7.05, z + uz * (armL * 0.5), ux, uz, armL * 0.5, 0.09, 0.06, pole, S.plain);
  // Lamp head + glowing warm underside lens
  obox(m, x + ux * armL, y + 6.96, z + uz * armL, ux, uz, 0.24, 0.12, 0.14, [155, 158, 160], S.plain);
  obox(m, x + ux * armL, y + 6.90, z + uz * armL, ux, uz, 0.18, 0.07, 0.11, LAMP_WARM, S.plain);
}

/** Classic red octagonal STOP sign with crisp textured STOP lettering on a galvanized post. */
function addStopSign(m: Mesher, x: number, y: number, z: number, ux: number, uz: number) {
  const rx = -uz, rz = ux;
  const POST: RGB = [154, 158, 162];
  const WHITE: RGB = [255, 255, 255];
  const BACK: RGB = [166, 170, 174];
  // Galvanized steel U-channel post
  obox(m, x, y, z, ux, uz, 0.032, 2.38, 0.032, POST, S.plain);
  // Octagonal sign plate facing oncoming traffic along [ux, uz], UV-mapped to S.signs ('stop')
  const cy = y + 2.30;
  const [u0, v0, u1, v1] = signUv('stop');
  const front: number[][] = [];
  const back: number[][] = [];
  const rad = 0.39;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    const c = Math.cos(a), sn = Math.sin(a);
    const dr = c * rad, dy = sn * rad;
    // Viewed from +u, right is -rx (since rx x +Y = -u), so u increases toward -rx
    const u = u0 + ((1 - c) * 0.5) * (u1 - u0);
    const v = v0 + ((1 + sn) * 0.5) * (v1 - v0);
    front.push([x + ux * 0.038 + rx * dr, cy + dy, z + uz * 0.038 + rz * dr, u, v]);
    back.push([x - ux * 0.036 + rx * dr, cy + dy, z - uz * 0.036 + rz * dr]);
  }
  m.poly(front.reverse(), WHITE, S.signs);
  m.poly(back, BACK, S.plain);
}

/** MUTCD SPEED LIMIT 25 regulatory sign on a galvanized steel post facing oncoming traffic. */
function addSpeedSign(m: Mesher, x: number, y: number, z: number, ux: number, uz: number) {
  const rx = -uz, rz = ux;
  const POST: RGB = [154, 158, 162];
  const WHITE: RGB = [255, 255, 255];
  const BACK: RGB = [166, 170, 174];
  obox(m, x, y, z, ux, uz, 0.032, 2.45, 0.032, POST, S.plain);
  const [u0, v0, u1, v1] = signUv('speed25');
  const hw = 0.30, y0 = y + 1.92, y1 = y + 2.70;
  // Viewed from +u: left is +rx, right is -rx -> CCW order: BL(+rx,y0), BR(-rx,y0), TR(-rx,y1), TL(+rx,y1)
  const fx = x + ux * 0.038, fz = z + uz * 0.038;
  m.poly([
    [fx + rx * hw, y0, fz + rz * hw, u0, v0],
    [fx - rx * hw, y0, fz - rz * hw, u1, v0],
    [fx - rx * hw, y1, fz - rz * hw, u1, v1],
    [fx + rx * hw, y1, fz + rz * hw, u0, v1],
  ], WHITE, S.signs);
  const bx = x - ux * 0.036, bz = z - uz * 0.036;
  m.poly([
    [bx - rx * hw, y0, bz - rz * hw],
    [bx + rx * hw, y0, bz + rz * hw],
    [bx + rx * hw, y1, bz + rz * hw],
    [bx - rx * hw, y1, bz - rz * hw],
  ], BACK, S.plain);
}

/** Tall dual-head commercial parking-lot light pole with warm dusk LED lenses. */
function addLotLight(m: Mesher, x: number, y: number, z: number, ux: number, uz: number) {
  const pole: RGB = [76, 80, 86];
  obox(m, x, y, z, ux, uz, 0.11, 9.2, 0.11, pole, S.plain);
  obox(m, x, y + 9.02, z, ux, uz, 0.20, 0.14, 1.05, [96, 100, 106], S.plain);
  obox(m, x, y + 8.94, z, ux, uz, 0.16, 0.07, 0.92, LAMP_WARM, S.plain);
}

/** Wooden utility pole with crossarm, porcelain insulators, and optional distribution transformer. */
function addUtilityPole(m: Mesher, x: number, y: number, z: number, ux: number, uz: number, hasTransformer: boolean) {
  const wood: RGB = [122, 102, 84], ins: RGB = [214, 220, 224], xfm: RGB = [138, 144, 150];
  obox(m, x, y, z, ux, uz, 0.12, 9.4, 0.12, wood, S.plain);
  obox(m, x, y + 8.65, z, ux, uz, 0.08, 0.14, 1.15, wood, S.plain);
  obox(m, x, y + 8.79, z, ux, uz, 0.045, 0.13, 0.98, ins, S.plain);
  if (hasTransformer) {
    obox(m, x + ux * 0.34, y + 7.25, z + uz * 0.34, ux, uz, 0.22, 0.82, 0.22, xfm, S.plain);
  }
}

/** Thin sagging wire ribbon between two pole-top endpoints. */
function addWire(m: Mesher, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const c: RGB = [52, 54, 58];
  const segs = 3, w = 0.028;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const sag0 = -0.65 * 4 * t0 * (1 - t0), sag1 = -0.65 * 4 * t1 * (1 - t1);
    const x0 = ax + (bx - ax) * t0, y0 = ay + (by - ay) * t0 + sag0, z0 = az + (bz - az) * t0;
    const x1 = ax + (bx - ax) * t1, y1 = ay + (by - ay) * t1 + sag1, z1 = az + (bz - az) * t1;
    m.poly([[x0, y0 - w, z0], [x1, y1 - w, z1], [x1, y1 + w, z1], [x0, y0 + w, z0]], c, S.plain);
  }
}


interface ParkingLotSpec {
  dir?: [number, number];
  offset: number;
  width: number;
  depth: number;
  rows?: number;
}

/** Verified commercial parking aprons (curated to sit strictly on open paved lots, never crossing streets). */
const COMMERCIAL_LOTS: Record<string, ParkingLotSpec> = {
  'osm-w1169238991': { offset: 3.0, width: 16, depth: 11, rows: 1 },                  // Burto's
  'osm-w587470452':  { dir: [0, 1], offset: 8.5, width: 62, depth: 22, rows: 2 },    // Walmart Supercenter
  'osm-w1417631606': { offset: 5.2, width: 26, depth: 11, rows: 1 },                 // Kesler's Market
  'osm-w1377916198': { dir: [-1, 0], offset: 4.0, width: 22, depth: 12, rows: 1 },   // Corner Pharmacy
  'osm-w1154900083': { offset: 4.0, width: 18, depth: 10, rows: 1 },                 // Parkway Dr Commercial Plaza
  'osm-w442986594':  { offset: 3.6, width: 18, depth: 9.5, rows: 1 },                 // Parkway Dr Modern Drive-Thru
  'osm-w442986585':  { offset: 4.0, width: 18, depth: 10, rows: 1 },                 // Parkway Dr Cantina Drive-Thru
  'osm-w1391516473': { offset: 4.0, width: 16, depth: 10, rows: 1 },                 // Parkway Dr Coastal Grill
  'osm-w1282536082': { offset: 4.5, width: 28, depth: 12, rows: 1 },                 // S Spruce Hardware
  'osm-w1417651302': { offset: 5.0, width: 34, depth: 11, rows: 1 },                 // Pony Express Commercial Center
  'osm-w369719258':  { offset: 5.0, width: 32, depth: 11, rows: 1 },                 // Blackfoot Christian Fellowship
  'osm-w1227149678': { offset: 7.0, width: 34, depth: 11, rows: 1 },                 // Super 8
};

/** Painted commercial parking-lot apron: dark asphalt pad, white stall stripes, ADA blue stall, wheel stops & landscaped curb islands. */
function addCommercialParkingLot(
  m: Mesher,
  world: World,
  ox: number, oz: number, base: number,
  cx: number, cz: number,
  fx: number, fz: number,
  width: number, depth: number, rows: number,
  r: () => number,
) {
  const rx = -fz, rz = fx;
  const ASPHALT: RGB = [62, 65, 70];
  const STRIPE: RGB = [234, 236, 238];
  const ADA_BLUE: RGB = [44, 112, 202];
  const CURB: RGB = [204, 200, 192];
  const MULCH: RGB = [92, 78, 62];
  const STOP: RGB = [194, 192, 186];

  const wy = world.ground(cx, cz) - base;
  const lx = cx - ox, lz = cz - oz;
  // Dark asphalt pad flush above local terrain
  obox(m, lx, wy - 0.03, lz, fx, fz, depth * 0.5, 0.072, width * 0.5, ASPHALT, S.plain);

  const stallW = 2.85;
  const stallL = 4.7;
  const usableW = Math.max(stallW * 2, width - 4.4);
  const nStalls = Math.max(2, Math.floor(usableW / stallW));
  const totalStallW = nStalls * stallW;
  const adaIdx = (nStalls / 2) | 0;

  const rowOffsets = rows >= 2 ? [-depth * 0.5 + stallL * 0.5 + 0.8, depth * 0.5 - stallL * 0.5 - 0.8] : [-depth * 0.5 + stallL * 0.5 + 0.8];
  for (let ri = 0; ri < rowOffsets.length; ri++) {
    const fOff = rowOffsets[ri];
    const rowCx = cx + fx * fOff, rowCz = cz + fz * fOff;
    const ry = world.ground(rowCx, rowCz) - base;
    const rlx = rowCx - ox, rlz = rowCz - oz;

    // Header stripe along the front of the stall row
    const headOff = ri === 0 ? -stallL * 0.5 : stallL * 0.5;
    flatQuad(m, rlx + fx * headOff, ry + 0.056, rlz + fz * headOff, fx, fz, 0.07, totalStallW * 0.5, STRIPE, S.plain);

    // Individual stall divider stripes
    for (let i = 0; i <= nStalls; i++) {
      const lat = -totalStallW * 0.5 + i * stallW;
      flatQuad(m, rlx + rx * lat, ry + 0.056, rlz + rz * lat, fx, fz, stallL * 0.5, 0.065, STRIPE, S.plain);
    }

    // Per-stall details: ADA blue marking (row 0), concrete wheel stops, and sparse parked cars
    for (let i = 0; i < nStalls; i++) {
      const lat = -totalStallW * 0.5 + (i + 0.5) * stallW;
      const sx = rlx + rx * lat, sz = rlz + rz * lat;
      if (ri === 0 && i === adaIdx) {
        // ADA accessible stall: blue side stripes + crisp centered blue badge with white icon mark
        flatQuad(m, sx - rx * (stallW * 0.44), ry + 0.058, sz - rz * (stallW * 0.44), fx, fz, stallL * 0.46, 0.08, ADA_BLUE, S.plain);
        flatQuad(m, sx + rx * (stallW * 0.44), ry + 0.058, sz + rz * (stallW * 0.44), fx, fz, stallL * 0.46, 0.08, ADA_BLUE, S.plain);
        flatQuad(m, sx, ry + 0.058, sz, fx, fz, 0.64, 0.64, ADA_BLUE, S.plain);
        flatQuad(m, sx, ry + 0.068, sz, fx, fz, 0.34, 0.30, STRIPE, S.plain);
      } else {
        // Concrete wheel stop near the front of the stall
        const stopOff = ri === 0 ? -stallL * 0.36 : stallL * 0.36;
        obox(m, sx + fx * stopOff, ry + 0.042, sz + fz * stopOff, fx, fz, 0.09, 0.13, 0.88, STOP, S.stucco);
        // Sparse parked cars (~28% occupancy, deterministic)
        if (r() < 0.28) {
          const carWx = rowCx + rx * lat, carWz = rowCz + rz * lat;
          const carY = world.ground(carWx, carWz) - base + 0.04;
          const dirSign = ri === 0 ? 1 : -1;
          addVehicle(m, sx, carY, sz, fx * dirSign, fz * dirSign, r);
        }
      }
    }

    // Raised concrete landscaped curb islands flanking both ends of the stall row
    for (const side of [-1, 1]) {
      const iLat = side * (totalStallW * 0.5 + 1.05);
      const ix = rlx + rx * iLat, iz = rlz + rz * iLat;
      const iwy = world.ground(rowCx + rx * iLat, rowCz + rz * iLat) - base;
      obox(m, ix, iwy + 0.03, iz, fx, fz, stallL * 0.48, 0.18, 0.82, CURB, S.stucco);
      obox(m, ix, iwy + 0.20, iz, fx, fz, stallL * 0.42, 0.04, 0.66, MULCH, S.stucco);
      for (const sOff of [-1.15, 1.15]) {
        const col = SHRUB_COLORS[(r() * SHRUB_COLORS.length) | 0];
        addShrub(m, ix + fx * sOff, iwy + 0.22, iz + fz * sOff, 0.44, 0.62, col, r() * 6.28);
      }
    }
  }

  // Roadside twin-post commercial plaza sign at the street-facing corner (zero corporate logos, warm dusk top light)
  const signLat = width * 0.5 - 1.6, signFwd = depth * 0.5 - 1.0;
  const sWx = cx + rx * signLat + fx * signFwd, sWz = cz + rz * signLat + fz * signFwd;
  const sWy = world.ground(sWx, sWz) - base;
  const slx = sWx - ox, slz = sWz - oz;
  const postC: RGB = [62, 66, 72];
  for (const sOff of [-0.95, 0.95]) {
    obox(m, slx + rx * sOff, sWy, slz + rz * sOff, fx, fz, 0.08, 4.4, 0.08, postC, S.plain);
  }
  obox(m, slx, sWy + 2.55, slz, fx, fz, 0.16, 1.55, 1.25, [48, 52, 58], S.plain);
  obox(m, slx, sWy + 2.68, slz, fx, fz, 0.18, 1.25, 1.12, [238, 234, 222], S.plain);
  obox(m, slx, sWy + 4.10, slz, fx, fz, 0.20, 0.12, 1.22, LAMP_WARM, S.plain);
}

/**
 * Sparse, seeded suburban streetscape decoration layer:
 * - Foundation shrubs along residential house fronts
 * - Roadside mailboxes & sparse curbside trash bins
 * - Sparse stylized parked cars/pickups on measured driveways
 * - Intersection street lights (warm amber glow + dusk ground pools)
 * - Residential wooden utility poles & sagging wires
 * All items are deterministic per tile, tagged as decoration (never in building inspect data).
 */

/**
 * Union Pacific downtown railroad corridor behind Blackfoot Depot (osm-w369590781):
 * crushed-granite ballast bed, creosote timber crossties, standard-gauge steel rails,
 * flush grade-crossing decks, and flashing crossbuck/gate masts at Judicial, Bridge, Alice & Francis Sts.
 * Merged into the tile StreetscapeLayer mesh (0 extra draw calls).
 */
function addRailroadCorridor(m: Mesher, world: World, ox: number, oz: number, base: number) {
  // Rail centerline anchored 7.5 m SE of Depot SE wall midpoint (390.5, 59.7)
  const nx = 0.7809, nz = 0.6247;
  const tx = 0.6247, tz = -0.7809;
  const rx0 = 390.5 + 6.1 * nx, rz0 = 59.7 + 6.1 * nz;
  const CROSSINGS = [-258, -159, 135, 236]; // Judicial, Bridge, Alice, Francis Sts
  const inTile = (wx: number, wz: number) => wx >= ox && wx < ox + TILE && wz >= oz && wz < oz + TILE;
  const isCrossing = (s: number, pad = 8.5) => CROSSINGS.some((c) => Math.abs(s - c) < pad);

  const BALLAST: RGB = [138, 131, 121];
  const BALLAST_TOP: RGB = [118, 112, 103];
  const DECK: RGB = [152, 148, 140];
  const TIE: RGB = [78, 62, 50];
  const RAIL_WEB: RGB = [92, 96, 102];
  const RAIL_TOP: RGB = [178, 184, 190];
  const STEEL: RGB = [170, 175, 182];
  const WHITE: RGB = [242, 242, 238];
  const RED: RGB = [198, 54, 48];
  const DARK: RGB = [44, 46, 52];

  // 1. Ballast bed / crossing decks + twin standard-gauge steel rails (12 m segments from -280 to +250)
  const segLen = 8;
  for (let a = -280; a < 248; a += segLen) {
    const s = a + segLen * 0.5;
    const wx = rx0 + tx * s, wz = rz0 + tz * s;
    if (!inTile(wx, wz)) continue;
    const wy = world.ground(wx, wz) - base;
    const lx = wx - ox, lz = wz - oz;
    const crossing = isCrossing(s, 9.2);
    if (crossing) {
      flatQuad(m, lx, wy + 0.055, lz, tx, tz, segLen * 0.5, 1.55, DECK, S.stucco);
    } else {
      obox(m, lx, wy - 0.04, lz, tx, tz, segLen * 0.5, 0.14, 2.25, BALLAST, S.stucco);
      obox(m, lx, wy + 0.09, lz, tx, tz, segLen * 0.5, 0.06, 1.48, BALLAST_TOP, S.stucco);
    }
    const railY = crossing ? wy + 0.05 : wy + 0.19;
    for (const side of [-0.72, 0.72]) {
      const rlx = lx + nx * side, rlz = lz + nz * side;
      obox(m, rlx, railY, rlz, tx, tz, segLen * 0.5, 0.09, 0.05, RAIL_WEB, S.plain);
      flatQuad(m, rlx, railY + 0.098, rlz, tx, tz, segLen * 0.5, 0.048, RAIL_TOP, S.plain);
    }
  }

  // 2. Creosote timber crossties (dense behind Depot, leaner along outer blocks, skipped on paved crossings)
  let s = -278;
  while (s <= 246) {
    const step = Math.abs(s) < 54 ? 1.15 : 2.4;
    if (!isCrossing(s, 8.5)) {
      const wx = rx0 + tx * s, wz = rz0 + tz * s;
      if (inTile(wx, wz)) {
        const wy = world.ground(wx, wz) - base;
        obox(m, wx - ox, wy + 0.12, wz - oz, tx, tz, 0.11, 0.085, 1.28, TIE, S.plain);
      }
    }
    s += step;
  }

  // 3. Railroad crossing crossbucks, flasher housings & raised red/white gate arms at all 4 downtown crossings
  for (const c of CROSSINGS) {
    for (const side of [-1, 1]) {
      const cs = c + side * 8.6;
      const cp = side * 4.2;
      const wx = rx0 + tx * cs + nx * cp;
      const wz = rz0 + tz * cs + nz * cp;
      if (!inTile(wx, wz)) continue;
      const wy = world.ground(wx, wz) - base;
      const lx = wx - ox, lz = wz - oz;
      // Concrete pedestal + galvanized mast
      obox(m, lx, wy - 0.05, lz, tx, tz, 0.24, 0.34, 0.24, [196, 192, 182], S.stucco);
      obox(m, lx, wy + 0.28, lz, tx, tz, 0.065, 4.1, 0.065, STEEL, S.plain);
      // Horizontal flasher cross-bar + twin red warning lenses
      obox(m, lx, wy + 2.55, lz, tx, tz, 0.58, 0.06, 0.06, STEEL, S.plain);
      for (const fo of [-0.46, 0.46]) {
        obox(m, lx + tx * fo, wy + 2.46, lz + tz * fo, tx, tz, 0.14, 0.24, 0.12, DARK, S.plain);
        obox(m, lx + tx * fo, wy + 2.51, lz + tz * fo, tx, tz, 0.09, 0.14, 0.14, [226, 48, 43], S.plain);
      }
      // White X crossbuck sign blades near top of mast
      for (const tilt of [-1, 1]) {
        const hLen = 0.58, thick = 0.075, yc = wy + 3.58;
        const p0 = [lx - tx * hLen, yc - tilt * 0.34, lz - tz * hLen];
        const p1 = [lx + tx * hLen, yc + tilt * 0.34, lz + tz * hLen];
        const o0 = [p0[0] + nx * 0.08, p0[1] - thick, p0[2] + nz * 0.08];
        const o1 = [p1[0] + nx * 0.08, p1[1] - thick, p1[2] + nz * 0.08];
        const o2 = [p1[0] + nx * 0.08, p1[1] + thick, p1[2] + nz * 0.08];
        const o3 = [p0[0] + nx * 0.08, p0[1] + thick, p0[2] + nz * 0.08];
        m.poly([o0, o1, o2, o3], WHITE, S.plain);
        m.poly([o3, o2, o1, o0], WHITE, S.plain);
      }
      // Gate mechanism box + continuous upright red-and-white striped crossing gate arm
      const go = -side * 0.22;
      obox(m, lx + tx * (go * 0.6), wy + 1.02, lz + tz * (go * 0.6), tx, tz, 0.18, 0.28, 0.16, DARK, S.plain);
      for (let g = 0; g < 6; g++) {
        obox(m, lx + tx * go, wy + 1.24 + g * 0.52, lz + tz * go, tx, tz, 0.055, 0.52, 0.038, g % 2 === 0 ? RED : WHITE, S.plain);
      }
      // Galvanized steel railroad signal relay bungalow beside one corner of each crossing
      if (side === 1) {
        const bx = wx + tx * 4.4 + nx * 2.2, bz = wz + tz * 4.4 + nz * 2.2;
        if (inTile(bx, bz)) {
          const by = world.ground(bx, bz) - base;
          obox(m, bx - ox, by - 0.04, bz - oz, tx, tz, 1.05, 0.14, 0.78, [196, 192, 182], S.stucco);
          obox(m, bx - ox, by + 0.10, bz - oz, tx, tz, 0.96, 2.15, 0.68, [176, 182, 188], S.ribbed);
          obox(m, bx - ox, by + 2.25, bz - oz, tx, tz, 1.04, 0.12, 0.76, [128, 134, 140], S.plain);
        }
      }
    }
  }
  // White trackside railroad milepost markers along the corridor
  for (const ms of [-220, -100, 20, 140]) {
    const mx = rx0 + tx * ms + nx * 3.4, mz = rz0 + tz * ms + nz * 3.4;
    if (!inTile(mx, mz)) continue;
    const my = world.ground(mx, mz) - base;
    obox(m, mx - ox, my - 0.04, mz - oz, tx, tz, 0.06, 1.35, 0.06, WHITE, S.plain);
    obox(m, mx - ox, my + 1.05, mz - oz, tx, tz, 0.07, 0.22, 0.07, DARK, S.plain);
  }
}

export class StreetscapeLayer implements Layer {
  readonly name = 'streetscape';
  private mat = buildingMaterial();
  private poolMat: THREE.ShaderMaterial;
  private meshes = new Map<string, { main: THREE.Mesh; pools?: THREE.Mesh }>();

  constructor(private scene: THREE.Scene, private world: World) {
    this.poolMat = new THREE.ShaderMaterial({
      uniforms: { uNight: U.uNight },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uNight; varying vec2 vUv;
        void main(){
          if (uNight < 0.03) discard;
          float d = length(vUv * 2.0 - 1.0);
          float a = smoothstep(1.0, 0.05, d);
          a = a * a * 0.52 * uNight;
          gl_FragColor = vec4(1.0, 0.72, 0.36, a);
        }`,
    });
  }

  load(u: Unit) {
    if (u.kind !== 'tile') return;
    const k = new Mesher(), base = u.js.base;
    k.bid = 65534;
    const poolPos: number[] = [], poolUv: number[] = [], poolIdx: number[] = [];
    const addPool = (wx: number, wz: number, r = 7.5) => {
      const y = this.world.ground(wx, wz) + 0.08;
      const s = poolPos.length / 3;
      poolPos.push(wx - r, y, wz - r, wx + r, y, wz - r, wx + r, y, wz + r, wx - r, y, wz + r);
      poolUv.push(0, 0, 1, 0, 1, 1, 0, 1);
      poolIdx.push(s, s + 2, s + 1, s, s + 3, s + 2);
    };

    const poles: [number, number, number, number, number][] = [];

    // 1. Street lights & utility poles at intersections (from OSM intersection sign positions)
    for (const s of u.js.s) {
      const [sx, sz] = s.p as [number, number];
      const ang = (s.n?.[0]?.[1] ?? 0) as number;
      const ux = Math.cos(ang), uz = Math.sin(ang);
      // Offset 1.8 m from the street sign post so they never collide
      const lx = sx - uz * 1.8, lz = sz + ux * 1.8;
      const ly = this.world.ground(lx, lz);
      addStreetLight(k, lx - u.ox, ly - base, lz - u.oz, uz, -ux);
      // Pale concrete ADA corner ramp pad & subtle ochre tactile strip at intersection corners
      const rx = lx - u.ox + uz * 0.55, rz = lz - u.oz - ux * 0.55;
      const ry = this.world.ground(u.ox + rx, u.oz + rz) - base;
      flatQuad(k, rx, ry + 0.05, rz, ux, uz, 0.7, 0.7, [212, 207, 196], S.stucco);
      flatQuad(k, rx, ry + 0.066, rz, ux, uz, 0.44, 0.18, [208, 174, 72], S.plain);
      addPool(lx + uz * 1.8, lz - ux * 1.8, 8.5);
      // Red octagonal STOP sign on non-signalized neighborhood intersection corners
      if (!DOWNTOWN_SIGNALS.some(([ix, iz]) => Math.hypot(ix - sx, iz - sz) < 28)) {
        const stx = sx + ux * 2.4 + uz * 0.4, stz = sz + uz * 2.4 - ux * 0.4;
        const sty = this.world.ground(stx, stz);
        addStopSign(k, stx - u.ox, sty - base, stz - u.oz, ux, uz);
        if ((hash(`${Math.round(sx)},${Math.round(sz)}`) % 6) === 0) {
          const spx = stx - ux * 4.5, spz = stz - uz * 4.5;
          const spy = this.world.ground(spx, spz);
          addSpeedSign(k, spx - u.ox, spy - base, spz - u.oz, ux, uz);
        }
      }
      // streetlight stays separate from 9.4m timber utility poles
    }

    // 1b. Painted white pedestrian crosswalks & stop lines at major downtown intersections
    const dirs: [number, number][] = [
      [DT_AXIS_A[0], DT_AXIS_A[1]],
      [-DT_AXIS_A[0], -DT_AXIS_A[1]],
      [DT_AXIS_B[0], DT_AXIS_B[1]],
      [-DT_AXIS_B[0], -DT_AXIS_B[1]],
    ];
    for (const [ix, iz, mask] of DOWNTOWN_CROSSWALKS) {
      if (ix < u.ox || ix >= u.ox + TILE || iz < u.oz || iz >= u.oz + TILE) continue;
      for (let i = 0; i < 4; i++) {
        if (mask[i] > 0) addCrosswalkLeg(k, this.world, u.ox, u.oz, base, ix, iz, dirs[i][0], dirs[i][1], mask[i]);
      }
    }
    for (const [ax, az, bx, bz, padA, padB] of DOWNTOWN_CENTERLINES) {
      addDoubleYellowCenterline(k, this.world, u.ox, u.oz, base, ax, az, bx, bz, padA, padB);
    }

    // 1c. Downtown cantilevered traffic signal arms & pedestrian signal poles at major signalized intersections
    for (const [ix, iz, a1, b1, a2, b2] of DOWNTOWN_SIGNALS) {
      if (ix < u.ox || ix >= u.ox + TILE || iz < u.oz || iz >= u.oz + TILE) continue;
      // Two opposing sidewalk corners per signalized intersection, arms reaching across the oncoming lanes
      const c1x = ix + DT_AXIS_A[0] * a1 - DT_AXIS_B[0] * b1;
      const c1z = iz + DT_AXIS_A[1] * a1 - DT_AXIS_B[1] * b1;
      addTrafficSignalCorner(k, this.world, u.ox, u.oz, base, c1x, c1z, DT_AXIS_B[0], DT_AXIS_B[1], -DT_AXIS_A[0], -DT_AXIS_A[1]);
      const c2x = ix - DT_AXIS_A[0] * a2 + DT_AXIS_B[0] * b2;
      const c2z = iz - DT_AXIS_A[1] * a2 + DT_AXIS_B[1] * b2;
      addTrafficSignalCorner(k, this.world, u.ox, u.oz, base, c2x, c2z, -DT_AXIS_B[0], -DT_AXIS_B[1], DT_AXIS_A[0], DT_AXIS_A[1]);
    }

    // 1d. Downtown curbside parallel-parked cars along Main St, Bridge St & Broadway storefronts
    for (const [sx, sz, dx, dz, lat, dists, key] of DOWNTOWN_CURB_CARS) {
      const rx = -dz, rz = dx;
      const rCar = rng(hash('curb ' + key));
      for (const dist of dists) {
        const cx = sx + dx * dist + rx * lat;
        const cz = sz + dz * dist + rz * lat;
        if (cx < u.ox || cx >= u.ox + TILE || cz < u.oz || cz >= u.oz + TILE) continue;
        const cy = this.world.ground(cx, cz) - base + 0.04;
        const dirSign = lat > 0 ? 1 : -1;
        addVehicle(k, cx - u.ox, cy, cz - u.oz, dx * dirSign, dz * dirSign, rCar);
      }
    }

    // 2. Per-house streetscape + sparse commercial parking-lot light poles (clear of handmade landmark fronts)
    const landmarkZones: [number, number, number][] = [];
    for (const b of u.js.b as Building[]) {
      if (!HANDMADE[b.id] || !b.ring.length) continue;
      let cx = 0, cz = 0;
      for (const [px, pz] of b.ring) { cx += px; cz += pz; }
      cx /= b.ring.length; cz /= b.ring.length;
      let maxR = 0;
      for (const [px, pz] of b.ring) maxR = Math.max(maxR, Math.hypot(px - cx, pz - cz));
      landmarkZones.push([cx, cz, maxR + 18]);
    }
    const lotPoles: [number, number][] = [];
    for (const b of u.js.b as Building[]) {
      const lotSpec = COMMERCIAL_LOTS[b.id];
      if (lotSpec && b.ring.length) {
        let cx = 0, cz = 0;
        for (const [px, pz] of b.ring) { cx += px; cz += pz; }
        cx /= b.ring.length; cz /= b.ring.length;
        const [fx, fz] = lotSpec.dir ?? b.front ?? [0, 1];
        let maxF = -Infinity;
        for (const [px, pz] of b.ring) {
          const d = (px - cx) * fx + (pz - cz) * fz;
          if (d > maxF) maxF = d;
        }
        const lotCx = cx + fx * (maxF + lotSpec.offset + lotSpec.depth * 0.5);
        const lotCz = cz + fz * (maxF + lotSpec.offset + lotSpec.depth * 0.5);
        addCommercialParkingLot(
          k, this.world, u.ox, u.oz, base,
          lotCx, lotCz, fx, fz,
          lotSpec.width, lotSpec.depth, lotSpec.rows ?? 1,
          rng(hash(b.id + ' lot')),
        );
        // Commercial service green steel dumpster + galvanized meter bank tucked at lot corner
        const crx = -fz, crz = fx;
        const dpx = lotCx + crx * (lotSpec.width * 0.44) - fx * (lotSpec.depth * 0.36);
        const dpz = lotCz + crz * (lotSpec.width * 0.44) - fz * (lotSpec.depth * 0.36);
        const dpy = this.world.ground(dpx, dpz) - base;
        obox(k, dpx - u.ox, dpy - 0.02, dpz - u.oz, fx, fz, 0.95, 1.28, 1.15, [44, 78, 56], S.ribbed);
        obox(k, dpx - u.ox, dpy + 1.26, dpz - u.oz, fx, fz, 0.98, 0.10, 1.18, [34, 38, 42], S.plain);
        obox(k, dpx - fx * 1.4 - u.ox, dpy + 0.65, dpz - fz * 1.4 - u.oz, fx, fz, 0.14, 0.85, 0.42, [156, 162, 168], S.plain);
        // Safety-yellow steel bollards flanking service dumpster + rear dusk alley security light pole
        for (const bo of [-1.45, 1.45]) {
          const bbx = dpx + fx * 1.25 + crx * bo - u.ox, bbz = dpz + fz * 1.25 + crz * bo - u.oz;
          obox(k, bbx, dpy - 0.02, bbz, fx, fz, 0.08, 1.05, 0.08, [232, 190, 44], S.plain);
          obox(k, bbx, dpy + 0.84, bbz, fx, fz, 0.086, 0.10, 0.086, [202, 52, 46], S.plain);
        }
        const alx = dpx - crx * 1.85 - u.ox, alz = dpz - crz * 1.85 - u.oz;
        obox(k, alx, dpy - 0.02, alz, fx, fz, 0.07, 4.4, 0.07, [58, 62, 68], S.plain);
        obox(k, alx + fx * 0.22, dpy + 4.18, alz + fz * 0.22, fx, fz, 0.24, 0.18, 0.14, [44, 48, 54], S.plain);
        obox(k, alx + fx * 0.28, dpy + 4.12, alz + fz * 0.28, fx, fz, 0.18, 0.08, 0.11, LAMP_WARM, S.plain);
      }
      if (b.use === 'large' && b.area > 600 && b.front) {
        if (HANDMADE[b.id]) continue;
        const [fx, fz] = b.front;
        const rx = -fz, rz = fx;
        let maxDot = -Infinity, cx = 0, cz = 0;
        for (const [px, pz] of b.ring) { cx += px; cz += pz; }
        cx /= b.ring.length; cz /= b.ring.length;
        for (const [px, pz] of b.ring) {
          const d = (px - cx) * fx + (pz - cz) * fz;
          if (d > maxDot) maxDot = d;
        }
        const count = b.area > 1800 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const lat = count === 1 ? 0 : (i === 0 ? -9 : 9);
          const wx = cx + fx * (maxDot + 11.5) + rx * lat;
          const wz = cz + fz * (maxDot + 11.5) + rz * lat;
          if (landmarkZones.some(([lx2, lz2, lr]) => Math.hypot(lx2 - wx, lz2 - wz) < lr)) continue;
          if (lotPoles.some(([ox2, oz2]) => Math.hypot(ox2 - wx, oz2 - wz) < 24)) continue;
          const wy = this.world.ground(wx, wz);
          addLotLight(k, wx - u.ox, wy - base, wz - u.oz, fx, fz);
          addPool(wx, wz, 11.0);
          lotPoles.push([wx, wz]);
        }
        continue;
      }
      if (b.use !== 'house' || !b.front) continue;
      const r = rng(hash(b.id + ' street'));
      const [fx, fz] = b.front;
      const rx = -fz, rz = fx; // right along front face

      // Find the front-most point of the footprint along `b.front`
      let maxDot = -Infinity, cx = 0, cz = 0;
      for (const [px, pz] of b.ring) { cx += px; cz += pz; }
      cx /= b.ring.length; cz /= b.ring.length;
      for (const [px, pz] of b.ring) {
        const d = (px - cx) * fx + (pz - cz) * fz;
        if (d > maxDot) maxDot = d;
      }

      // Foundation shrubs tucked along the front edge (~64% of houses, 1-2 tidy shrubs)
      if (r() < 0.64) {
        const count = 1 + ((r() * 2) | 0);
        for (let i = 0; i < count; i++) {
          const lat = (r() - 0.5) * Math.min(8.5, Math.sqrt(b.area) * 0.55);
          const wx = cx + fx * (maxDot + 0.55) + rx * lat;
          const wz = cz + fz * (maxDot + 0.55) + rz * lat;
          if (b.door && Math.hypot(wx - b.door[0], wz - b.door[1]) < 2.2) continue;
          const wy = this.world.ground(wx, wz);
          const col = SHRUB_COLORS[(r() * SHRUB_COLORS.length) | 0];
          addShrub(k, wx - u.ox, wy - base - 0.04, wz - u.oz, 0.42 + r() * 0.24, 0.58 + r() * 0.34, col, r() * 6.28);
        }
      }

      // Driveway & front walkway items (when measured door point exists)
      if (b.door) {
        const [dx, dz] = b.door;
        // Concrete front entry stoop at door + optional 3D covered front porch & columns (~58% of homes)
        const hasPorch = b.h >= 3.2 && b.h <= 9.5 && r() < 0.44;
        const stoopDepth = hasPorch ? 0.92 : 0.58;
        const stoopHalfW = hasPorch ? 1.24 : 0.82;
        const sxStoop = dx + fx * (hasPorch ? 0.82 : 0.45), szStoop = dz + fz * (hasPorch ? 0.82 : 0.45);
        const syStoop = this.world.ground(sxStoop, szStoop) - base;
        obox(k, sxStoop - u.ox, syStoop - 0.02, szStoop - u.oz, fx, fz, stoopDepth, 0.18, stoopHalfW, [212, 208, 200], S.stucco);
        if (hasPorch) {
          const trimC: RGB = r() < 0.7 ? [240, 238, 232] : [214, 205, 190];
          const roofC: RGB = r() < 0.5 ? [96, 98, 102] : [118, 108, 96];
          const pyTop = syStoop + 2.58;
          // Two slim porch columns at outer stoop corners
          for (const side of [-1, 1]) {
            const pcx = dx + fx * 1.56 + rx * (side * 1.06);
            const pcz = dz + fz * 1.56 + rz * (side * 1.06);
            obox(k, pcx - u.ox, syStoop + 0.14, pcz - u.oz, fx, fz, 0.075, 2.46, 0.075, trimC, S.plain);
          }
          // Covered porch fascia + slightly overhanging dark porch roof cap + warm dusk porch soffit light
          obox(k, sxStoop - u.ox, pyTop, szStoop - u.oz, fx, fz, 0.98, 0.16, 1.32, trimC, S.plain);
          obox(k, sxStoop - u.ox, pyTop + 0.16, szStoop - u.oz, fx, fz, 1.06, 0.14, 1.40, roofC, S.ribbed);
          obox(k, dx + fx * 0.65 - u.ox, pyTop - 0.06, dz + fz * 0.65 - u.oz, fx, fz, 0.11, 0.07, 0.11, LAMP_WARM, S.plain);
          // Painted wooden front porch chair tucked to one side of the stoop (~50% of covered porches)
          if (r() < 0.50) {
            const cSide = r() > 0.5 ? 1 : -1;
            const pcx2 = dx + fx * 0.72 + rx * (cSide * 0.86);
            const pcz2 = dz + fz * 0.72 + rz * (cSide * 0.86);
            const chC: RGB = r() < 0.5 ? [232, 228, 220] : [132, 96, 68];
            obox(k, pcx2 - u.ox, syStoop + 0.16, pcz2 - u.oz, fx, fz, 0.24, 0.38, 0.24, chC, S.plain);
            obox(k, pcx2 - fx * 0.18 - u.ox, syStoop + 0.52, pcz2 - fz * 0.18 - u.oz, fx, fz, 0.05, 0.44, 0.24, chC, S.plain);
          }
        }
        const wxWalk = dx + fx * 2.45, wzWalk = dz + fz * 2.45;
        const wyWalk = this.world.ground(wxWalk, wzWalk) - base + 0.045;
        flatQuad(k, wxWalk - u.ox, wyWalk, wzWalk - u.oz, fx, fz, 1.75, 0.54, [206, 202, 194], S.stucco);
        const dSide = r() > 0.5 ? 1 : -1;
        // Concrete spur walk linking front stoop path across to the driveway apron
        const sxConn = dx + fx * 3.15 + rx * (dSide * 1.15), szConn = dz + fz * 3.15 + rz * (dSide * 1.15);
        const syConn = this.world.ground(sxConn, szConn) - base + 0.044;
        flatQuad(k, sxConn - u.ox, syConn, szConn - u.oz, rx * dSide, rz * dSide, 1.25, 0.44, [206, 202, 194], S.stucco);
        const axDrv = dx + fx * 4.4 + rx * (dSide * 2.5), azDrv = dz + fz * 4.4 + rz * (dSide * 2.5);
        const ayDrv = this.world.ground(axDrv, azDrv) - base + 0.042;
        flatQuad(k, axDrv - u.ox, ayDrv, azDrv - u.oz, fx, fz, 2.35, 1.55, [196, 193, 187], S.stucco);
        // Twin warm-dusk garage coach lights flanking the driveway side of the house (~36% of detached homes)
        if (b.h >= 3.2 && b.h <= 9.5 && r() < 0.36) {
          for (const gOff of [1.25, 3.75]) {
            const glx = dx + fx * 0.14 + rx * (dSide * gOff);
            const glz = dz + fz * 0.14 + rz * (dSide * gOff);
            const gly = this.world.ground(glx, glz) - base + 2.12;
            obox(k, glx - u.ox, gly, glz - u.oz, fx, fz, 0.09, 0.24, 0.08, [44, 48, 52], S.plain);
            obox(k, glx + fx * 0.05 - u.ox, gly + 0.04, glz + fz * 0.05 - u.oz, fx, fz, 0.07, 0.14, 0.06, LAMP_WARM, S.plain);
          }
        }
        // Roadside mailbox near driveway apron (~62% of houses)
        if (r() < 0.62) {
          const side = r() > 0.5 ? 1 : -1;
          const mx = dx + fx * 6.2 + rx * (side * 2.1);
          const mz = dz + fz * 6.2 + rz * (side * 2.1);
          const my = this.world.ground(mx, mz);
          const postC: RGB = [118, 100, 82];
          const boxC: RGB = r() < 0.5 ? [58, 60, 64] : r() < 0.8 ? [232, 230, 224] : [142, 146, 150];
          obox(k, mx - u.ox, my - base, mz - u.oz, fx, fz, 0.05, 1.05, 0.05, postC);
          obox(k, mx - u.ox, my - base + 1.02, mz - u.oz, fx, fz, 0.24, 0.20, 0.11, boxC);
        }
        // Side-yard AC condenser unit on concrete pad (~28% of detached houses)
        if (b.h >= 3.2 && b.h <= 9.5 && r() < 0.28) {
          const acSide = -dSide;
          const acx = dx - fx * 1.6 + rx * (acSide * 4.4);
          const acz = dz - fz * 1.6 + rz * (acSide * 4.4);
          const acy = this.world.ground(acx, acz) - base;
          obox(k, acx - u.ox, acy - 0.02, acz - u.oz, fx, fz, 0.44, 0.08, 0.44, [202, 198, 190], S.stucco);
          obox(k, acx - u.ox, acy + 0.06, acz - u.oz, fx, fz, 0.36, 0.68, 0.36, [154, 158, 160], S.ribbed);
          obox(k, acx - u.ox, acy + 0.74, acz - u.oz, fx, fz, 0.26, 0.04, 0.26, [52, 56, 60], S.plain);
        }
        // Forest-green pad-mounted utility transformer box near street curb (~10% of residential lots)
        if (r() < 0.10) {
          const txu = dx + fx * 6.4 - rx * (dSide * 4.2);
          const tzu = dz + fz * 6.4 - rz * (dSide * 4.2);
          const tyu = this.world.ground(txu, tzu) - base;
          obox(k, txu - u.ox, tyu - 0.02, tzu - u.oz, fx, fz, 0.56, 0.10, 0.56, [202, 198, 190], S.stucco);
          obox(k, txu - u.ox, tyu + 0.08, tzu - u.oz, fx, fz, 0.45, 0.86, 0.45, [58, 86, 64], S.plain);
        }
        // Sparse rolling curbside trash bin (~18% of houses)
        if (r() < 0.18) {
          const bx = dx + fx * 5.2 - rx * 1.9;
          const bz = dz + fz * 5.2 - rz * 1.9;
          const by = this.world.ground(bx, bz);
          const binC: RGB = r() < 0.55 ? [56, 60, 64] : [52, 82, 62];
          obox(k, bx - u.ox, by - base, bz - u.oz, fx, fz, 0.30, 0.96, 0.26, binC);
        }
        // Sparse parked car/pickup on driveway (~16% of houses)
        if (r() < 0.16) {
          const vx = dx + fx * 3.4, vz = dz + fz * 3.4;
          const vy = this.world.ground(vx, vz);
          addVehicle(k, vx - u.ox, vy - base, vz - u.oz, fx, fz, r);
        }
        // Driveway basketball hoop beside apron (~15% of residential driveways)
        if (r() < 0.12) {
          const bbx = dx + fx * 4.5 + rx * (dSide * 4.2), bbz = dz + fz * 4.5 + rz * (dSide * 4.2);
          const bby = this.world.ground(bbx, bbz) - base;
          const ix = -rx * dSide, iz = -rz * dSide; // backboard faces inward onto driveway
          obox(k, bbx - u.ox, bby, bbz - u.oz, ix, iz, 0.06, 3.05, 0.06, [52, 56, 62], S.plain);
          obox(k, bbx + ix * 0.28 - u.ox, bby + 2.86, bbz + iz * 0.28 - u.oz, ix, iz, 0.26, 0.06, 0.06, [52, 56, 62], S.plain);
          obox(k, bbx + ix * 0.56 - u.ox, bby + 2.74, bbz + iz * 0.56 - u.oz, ix, iz, 0.03, 0.86, 0.62, [242, 240, 236], S.plain);
          obox(k, bbx + ix * 0.60 - u.ox, bby + 2.94, bbz + iz * 0.60 - u.oz, ix, iz, 0.015, 0.30, 0.22, [202, 52, 44], S.plain);
          obox(k, bbx + ix * 0.78 - u.ox, bby + 2.88, bbz + iz * 0.78 - u.oz, ix, iz, 0.20, 0.04, 0.20, [218, 86, 34], S.plain);
        }
        // Residential masonry brick chimney with concrete crown & dark flue cap (~28% of detached homes)
        if (b.h >= 3.4 && b.h <= 9.5 && r() < 0.28) {
          const cxB = b.ring.reduce((a, p2) => a + p2[0], 0) / b.ring.length;
          const czB = b.ring.reduce((a, p2) => a + p2[1], 0) / b.ring.length;
          const cSide = r() > 0.5 ? 1 : -1;
          const chx = cxB + rx * (cSide * 1.4) - fx * 0.6;
          const chz = czB + rz * (cSide * 1.4) - fz * 0.6;
          const chy = b.y - base + b.h - 0.55;
          const brickC: RGB = r() < 0.65 ? [146, 86, 68] : [132, 124, 114];
          obox(k, chx - u.ox, chy, chz - u.oz, fx, fz, 0.34, 1.45, 0.28, brickC, S.brick);
          obox(k, chx - u.ox, chy + 1.45, chz - u.oz, fx, fz, 0.40, 0.10, 0.34, [212, 206, 196], S.stucco);
          obox(k, chx - u.ox, chy + 1.55, chz - u.oz, fx, fz, 0.18, 0.24, 0.18, [56, 60, 64], S.plain);
        }
        // Backyard timber patio deck opposite front door (~24% of detached homes)
        if (b.h >= 3.2 && b.h <= 9.5 && r() < 0.18) {
          let maxBack = 0;
          for (const pt of b.ring) {
            const proj = (pt[0] - dx) * (-fx) + (pt[1] - dz) * (-fz);
            if (proj > maxBack) maxBack = proj;
          }
          if (maxBack > 5 && maxBack < 24) {
            const dkx = dx - fx * (maxBack + 1.35), dkz = dz - fz * (maxBack + 1.35);
            const dky = this.world.ground(dkx, dkz) - base;
            const deckC: RGB = r() < 0.5 ? [144, 108, 78] : [126, 98, 76];
            obox(k, dkx - u.ox, dky - 0.05, dkz - u.oz, -fx, -fz, 1.15, 0.32, 1.95, deckC, S.batten);
            for (const s2 of [-1, 1]) {
              obox(k, dkx - fx * 1.05 + rx * (s2 * 1.85) - u.ox, dky + 0.24, dkz - fz * 1.05 + rz * (s2 * 1.85) - u.oz, -fx, -fz, 0.05, 0.76, 0.05, deckC, S.plain);
            }
            obox(k, dkx - fx * 1.05 - u.ox, dky + 0.94, dkz - fz * 1.05 - u.oz, -fx, -fz, 0.06, 0.07, 1.92, deckC, S.plain);
            // Backyard picnic table or stone fire-pit ring beside the timber deck
            const bpx = dkx - fx * 2.4, bpz = dkz - fz * 2.4;
            const bpy = this.world.ground(bpx, bpz) - base;
            if (r() < 0.55) {
              obox(k, bpx - u.ox, bpy + 0.68, bpz - u.oz, fx, fz, 0.42, 0.07, 0.82, [148, 114, 82], S.batten);
              obox(k, bpx + fx * 0.64 - u.ox, bpy + 0.42, bpz + fz * 0.64 - u.oz, fx, fz, 0.14, 0.06, 0.82, [148, 114, 82], S.plain);
              obox(k, bpx - fx * 0.64 - u.ox, bpy + 0.42, bpz - fz * 0.64 - u.oz, fx, fz, 0.14, 0.06, 0.82, [148, 114, 82], S.plain);
              obox(k, bpx - u.ox, bpy, bpz - u.oz, fx, fz, 0.58, 0.68, 0.08, [96, 74, 54], S.plain);
            } else {
              obox(k, bpx - u.ox, bpy - 0.02, bpz - u.oz, fx, fz, 0.64, 0.34, 0.64, [138, 132, 124], S.brick);
              obox(k, bpx - u.ox, bpy + 0.18, bpz - u.oz, fx, fz, 0.42, 0.18, 0.42, [58, 52, 48], S.plain);
            }
          }
        }
        // Low-profile dark galvanized roof box vents (~42% of detached homes)
        if (b.h >= 3.2 && b.h <= 9.5 && r() < 0.42) {
          const cxV = b.ring.reduce((a, p2) => a + p2[0], 0) / b.ring.length;
          const czV = b.ring.reduce((a, p2) => a + p2[1], 0) / b.ring.length;
          const vy = b.y - base + b.h - 0.25;
          for (const vOff of [-1.8, 1.8]) {
            const vx = cxV + rx * vOff - fx * 0.9, vz = czV + rz * vOff - fz * 0.9;
            obox(k, vx - u.ox, vy, vz - u.oz, fx, fz, 0.18, 0.16, 0.18, [68, 72, 76], S.plain);
          }
        }
        // Backyard raised timber garden bed (~10%) or compact A-frame swing set (~7%)
        if (b.h >= 3.2 && b.h <= 9.5 && r() < 0.17) {
          let maxBack2 = 0;
          for (const pt of b.ring) {
            const proj = (pt[0] - dx) * (-fx) + (pt[1] - dz) * (-fz);
            if (proj > maxBack2) maxBack2 = proj;
          }
          if (maxBack2 > 5 && maxBack2 < 24) {
            const ySide = r() > 0.5 ? 1 : -1;
            const yx = dx - fx * (maxBack2 + 3.6) + rx * (ySide * 2.8);
            const yz = dz - fz * (maxBack2 + 3.6) + rz * (ySide * 2.8);
            const yy = this.world.ground(yx, yz) - base;
            if (r() < 0.58) {
              // Raised cedar vegetable garden bed with rich dark soil & greenery tufts
              obox(k, yx - u.ox, yy - 0.02, yz - u.oz, fx, fz, 0.65, 0.36, 1.35, [142, 102, 68], S.batten);
              obox(k, yx - u.ox, yy + 0.30, yz - u.oz, fx, fz, 0.54, 0.06, 1.24, [76, 58, 44], S.stucco);
              obox(k, yx + rx * 0.5 - u.ox, yy + 0.34, yz + rz * 0.5 - u.oz, fx, fz, 0.22, 0.24, 0.36, [72, 112, 56], S.plain);
              obox(k, yx - rx * 0.5 - u.ox, yy + 0.34, yz - rz * 0.5 - u.oz, fx, fz, 0.22, 0.24, 0.36, [82, 122, 60], S.plain);
            } else {
              // Compact backyard A-frame timber/steel swing set
              const swC: RGB = [138, 98, 66];
              obox(k, yx - u.ox, yy + 2.15, yz - u.oz, fx, fz, 0.06, 0.10, 1.45, swC, S.plain);
              for (const s3 of [-1.35, 1.35]) {
                obox(k, yx + rx * s3 + fx * 0.45 - u.ox, yy, yz + rz * s3 + fz * 0.45 - u.oz, fx, fz, 0.06, 2.22, 0.06, swC, S.plain);
                obox(k, yx + rx * s3 - fx * 0.45 - u.ox, yy, yz + rz * s3 - fz * 0.45 - u.oz, fx, fz, 0.06, 2.22, 0.06, swC, S.plain);
              }
              for (const s4 of [-0.45, 0.45]) {
                obox(k, yx + rx * s4 - u.ox, yy + 0.58, yz + rz * s4 - u.oz, fx, fz, 0.16, 0.05, 0.26, [206, 164, 48], S.plain);
              }
            }
          }
        }
        // Compact backyard storage/garden shed on larger detached lots (~12%)
        if (b.area >= 135 && b.h >= 3.2 && b.h <= 9.5 && r() < 0.12) {
          let maxBack3 = 0;
          for (const pt of b.ring) {
            const proj = (pt[0] - dx) * (-fx) + (pt[1] - dz) * (-fz);
            if (proj > maxBack3) maxBack3 = proj;
          }
          if (maxBack3 > 6 && maxBack3 < 24) {
            const shSide = -dSide;
            const shx = dx - fx * (maxBack3 + 4.8) + rx * (shSide * 4.4);
            const shz = dz - fz * (maxBack3 + 4.8) + rz * (shSide * 4.4);
            const shy = this.world.ground(shx, shz) - base;
            const shWall: RGB = r() < 0.5 ? [196, 190, 178] : [148, 134, 118];
            obox(k, shx - u.ox, shy - 0.02, shz - u.oz, fx, fz, 1.05, 2.05, 1.25, shWall, S.batten);
            obox(k, shx - u.ox, shy + 2.03, shz - u.oz, fx, fz, 1.16, 0.34, 1.36, [92, 88, 84], S.shingle);
          }
        }
        // Systematic residential wooden utility poles behind curb (~30% of houses, 34m spacing, avoiding OSM poles)
        if (r() < 0.30) {
          const px = dx + fx * 7.0 + rx * 4.2, pz = dz + fz * 7.0 + rz * 4.2;
          const lx = px - u.ox, lz = pz - u.oz;
          const nearOsm = (u.js.p as [number, number, string][]).some(([oxp, ozp]) => Math.hypot(oxp - px, ozp - pz) < 18);
          if (!nearOsm && !poles.some(([ox2, , oz2]) => Math.hypot(ox2 - lx, oz2 - lz) < 34)) {
            const py = this.world.ground(px, pz) - base;
            addUtilityPole(k, lx, py, lz, fx, fz, r() < 0.28);
            poles.push([lx, py, lz, fx, fz]);
          }
        }
      }
    }

    // 3. Chain utility poles continuously along residential corridors (up to 2 opposing neighbors + tile-edge continuity)
    const connected = new Set<string>();
    const deg = new Int32Array(poles.length);
    const span3 = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      const dL = Math.hypot(bx - ax, bz - az) || 1;
      const pnx = -(bz - az) / dL, pnz = (bx - ax) / dL;
      addWire(k, ax + pnx * 0.9, ay + 8.9, az + pnz * 0.9, bx + pnx * 0.9, by + 8.9, bz + pnz * 0.9);
      addWire(k, ax - pnx * 0.9, ay + 8.9, az - pnz * 0.9, bx - pnx * 0.9, by + 8.9, bz - pnz * 0.9);
      addWire(k, ax, ay + 8.1, az, bx, by + 8.1, bz);
    };
    for (let i = 0; i < poles.length; i++) {
      const [ax, ay, az, afx, afz] = poles[i];
      const tx = -afz, tz = afx; // street tangent direction
      let bestPos = -1, bdPos = 68, bestNeg = -1, bdNeg = 68;
      for (let j = 0; j < poles.length; j++) {
        if (i === j) continue;
        const dx2 = poles[j][0] - ax, dz2 = poles[j][2] - az;
        const d = Math.hypot(dx2, dz2);
        if (d <= 20 || d >= 68) continue;
        const proj = (dx2 * tx + dz2 * tz) / d;
        if (proj >= 0.45 && d < bdPos) { bdPos = d; bestPos = j; }
        else if (proj <= -0.45 && d < bdNeg) { bdNeg = d; bestNeg = j; }
      }
      for (const j of [bestPos, bestNeg]) {
        if (j < 0) continue;
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (connected.has(key)) continue;
        connected.add(key);
        deg[i]++; deg[j]++;
        span3(ax, ay, az, poles[j][0], poles[j][1], poles[j][2]);
      }
    }
    // Project tile-edge corridor spans for boundary poles so lines continue cleanly across tile seams
    for (let i = 0; i < poles.length; i++) {
      if (deg[i] !== 1) continue;
      const [ax, ay, az, afx, afz] = poles[i];
      if (ax > 36 && ax < 214 && az > 36 && az < 214) continue;
      const tx = -afz, tz = afx;
      for (const dir of [1, -1]) {
        const vx = tx * dir, vz = tz * dir;
        let tEdge = 1e9;
        if (vx < -0.2) tEdge = Math.min(tEdge, ax / -vx);
        if (vx > 0.2) tEdge = Math.min(tEdge, (250 - ax) / vx);
        if (vz < -0.2) tEdge = Math.min(tEdge, az / -vz);
        if (vz > 0.2) tEdge = Math.min(tEdge, (250 - az) / vz);
        if (tEdge > 6 && tEdge <= 38) {
          const ex = ax + vx * tEdge, ez = az + vz * tEdge;
          const ey = this.world.ground(u.ox + ex, u.oz + ez) - base;
          span3(ax, ay, az, ex, ey, ez);
          break;
        }
      }
    }

    // 4. Union Pacific downtown railroad corridor (ballast, crossties, steel rails & crossing crossbucks)
    addRailroadCorridor(k, this.world, u.ox, u.oz, base);

    if (!k.n) return;
    const main = k.mesh(this.mat, u.ox, base, u.oz);
    main.castShadow = true;
    main.receiveShadow = true;
    this.scene.add(main);

    let pools: THREE.Mesh | undefined;
    if (poolPos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(poolPos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(poolUv, 2));
      g.setIndex(poolIdx);
      pools = new THREE.Mesh(g, this.poolMat);
      pools.renderOrder = 2;
      this.scene.add(pools);
    }
    this.meshes.set(u.key, { main, pools });
  }

  unload(u: Unit) {
    const e = this.meshes.get(u.key);
    if (!e) return;
    this.scene.remove(e.main); e.main.geometry.dispose();
    if (e.pools) { this.scene.remove(e.pools); e.pools.geometry.dispose(); }
    this.meshes.delete(u.key);
  }

  update(_: Frame) {
    const showPools = U.uNight.value > 0.03;
    for (const e of this.meshes.values()) if (e.pools) e.pools.visible = showPools;
  }

  dispose() {
    for (const e of this.meshes.values()) {
      this.scene.remove(e.main); e.main.geometry.dispose();
      if (e.pools) { this.scene.remove(e.pools); e.pools.geometry.dispose(); }
    }
    this.meshes.clear();
    this.mat.dispose();
    this.poolMat.dispose();
  }
}
