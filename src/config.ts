/** Every tunable value lives here. Distances are metres, angles are degrees unless noted. */
import region from '../data/region.json';

export type Tier = 'low' | 'medium' | 'high';
export type Season = 'summer' | 'winter';
export type Mode = 'orbit' | 'walk' | 'drive';

export const REGION = region;
export const TILE = region.tile;
export const CHUNK = region.tile * region.chunkTiles;
export const STEP = region.terrainStep;
export const X0 = region.tileMin[0] * TILE;
export const Z0 = region.tileMin[1] * TILE;
export const X1 = (region.tileMax[0] + 1) * TILE;
export const Z1 = (region.tileMax[1] + 1) * TILE;
export const NX = region.tileMax[0] - region.tileMin[0] + 1;
export const NZ = region.tileMax[1] - region.tileMin[1] + 1;
export const YBASE = 1300;

export interface TierSpec {
  pixelRatio: number; nearRadius: number; treeFull: number; treeMid: number; maxFull: number; maxMid: number;
  shadow: number; shadowRange: number; anisotropy: number; farTreeShare: number; signRange: number; farSheds: number;
}
export const TIERS: Record<Tier, TierSpec> = {
  low: { pixelRatio: 1, nearRadius: 260, treeFull: 28, treeMid: 170, maxFull: 24, maxMid: 700, shadow: 0, shadowRange: 0, anisotropy: 1, farTreeShare: 0.6, signRange: 120, farSheds: 0 },
  medium: { pixelRatio: 1.5, nearRadius: 380, treeFull: 55, treeMid: 250, maxFull: 70, maxMid: 1200, shadow: 1024, shadowRange: 75, anisotropy: 4, farTreeShare: 1, signRange: 200, farSheds: 500 },
  high: { pixelRatio: 2, nearRadius: 380, treeFull: 85, treeMid: 320, maxFull: 90, maxMid: 1050, shadow: 2048, shadowRange: 110, anisotropy: 8, farTreeShare: 1, signRange: 300, farSheds: 300 },
};

export const BUDGET = { drawCalls: 150, triangles: 500_000, gpuMB: 250, initialMB: 8 };

export const STREAM = {
  concurrency: 4,
  buildMsPerFrame: 7,
  /** Extra distance before a loaded tile is dropped, so the edge does not flicker. */
  hysteresis: 90,
  /** Above this camera height over ground no near tiles are needed. */
  maxAltitude: 620,
};

export const ADAPT = { slowMs: 34, fastMs: 17.5, windowS: 3, upAfterS: 14, maxUps: 2 };

export const CAMERA = {
  fov: 55, walkFov: 68, far: 26000,
  eye: 1.7, walkSpeed: 3.2, runSpeed: 9, lookSpeed: 0.0042,
  orbitMin: 12, orbitMax: 9000, polarMin: 4, polarMax: 86,
  driveMax: 26, driveAccel: 7, driveBrake: 16, driveSteer: 1.15, chaseDist: 7.5, chaseHeight: 2.9,
};

export const SKY = {
  /** Clock offset from solar time for Blackfoot: longitude 112.35 W in Mountain time (UTC-6 in summer, UTC-7 in winter). */
  summerOffset: 1.49, winterOffset: 0.49, summerDecl: 22.5, winterDecl: -21,
  fogNear: 1800, fogFar: 17000,
};

export const START = { x: 640, z: 60, dist: 2600, az: 200, polar: 52, hour: 16.5, season: 'summer' as Season };

export const WALLS = {
  /** Wall colours are not in any data source; harmonized with docs/STYLE.md Blackfoot reference palette. */
  siding: ['#ebe6da', '#dcd3c0', '#cfc5b0', '#c9c2b4', '#b8b2a4', '#9eab94', '#8e9ea6', '#d6cbb6', '#b9a68c', '#e5decb', '#a8b0a6', '#d9ceb8'],
  brick: ['#945846', '#a46b52', '#825042', '#ab7e62', '#b39076'],
  trim: ['#f3f1eb', '#e8e3d8', '#746657', '#f5f3ee'],
  door: ['#6f372d', '#3a4e5c', '#7a424a', '#495d4b', '#e6e1d5', '#5d4736'],
  large: ['#cbc3b4', '#b9ad99', '#ada89e', '#d6d0c6', '#9e9180', '#bfb9ad'],
  metal: ['#c6cacb', '#b8b3a2', '#a3b3bb', '#d4d0c5', '#aba696'],
};
