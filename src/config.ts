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
  medium: { pixelRatio: 1.5, nearRadius: 380, treeFull: 55, treeMid: 260, maxFull: 70, maxMid: 1300, shadow: 1024, shadowRange: 70, anisotropy: 4, farTreeShare: 1, signRange: 200, farSheds: 500 },
  high: { pixelRatio: 2, nearRadius: 520, treeFull: 90, treeMid: 360, maxFull: 130, maxMid: 1700, shadow: 2048, shadowRange: 110, anisotropy: 8, farTreeShare: 1, signRange: 300, farSheds: 500 },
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
  /** Wall colours are not in any data source, so these are guesses drawn from common local finishes. */
  siding: ['#e9e6dd', '#dcd5c4', '#cfc6b2', '#b9b4a6', '#a8aca8', '#8f9a9e', '#c8c2b8', '#9aa48f', '#b8a68c', '#e4ddcb', '#7f8a92', '#d8cdb9'],
  brick: ['#8d5a48', '#9c6a52', '#7c5145', '#a57b62', '#b08d74'],
  trim: ['#f0eee8', '#e6e2d8', '#6a5d50', '#f2f1ee'],
  door: ['#6b3a2e', '#3f4e5a', '#7a424a', '#4a5a48', '#e6e2d8', '#5a4636'],
  large: ['#c9c2b4', '#b7ab98', '#a9a59c', '#d3cec4', '#9c8f7e', '#bdb8ad'],
  metal: ['#c4c8c8', '#b5b09f', '#9fb0b8', '#d2cfc4', '#a8a393'],
};
