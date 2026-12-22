import type * as THREE from 'three';
import type { Mode, Season, Tier, TierSpec } from '../config';
import type { Detail } from '../photos';

/** One building as written by pipeline/tiles.py. Coordinates are local metres; heights are above y. */
export interface Building {
  id: string; tag: 'sourced' | 'inferred' | 'handmade'; src: string; hs: string; h: number; y: number; ymin: number;
  use: 'house' | 'garage' | 'shed' | 'large'; kind: string; ang: number; area: number;
  ring: [number, number][]; rgb: [number, number, number];
  /** [cx, cz, halfU, halfV, type, eave, ridge] */
  parts?: number[][]; name?: string; outline?: string; hn?: string; wall?: string; /** Where a known wall colour came from. */ ws?: string; note?: string;
  front?: [number, number]; door?: [number, number, number];
  /** Set at load time from data/photo-details.json. */
  detail?: Detail;
}
export interface TileJson {
  base: number; b: Building[]; f: [number, number, number, number, number, 'w' | 'v' | 'c'][];
  s: { p: [number, number]; n: [string, number][] }[]; p: [number, number, string][];
}
export interface ChunkJson { ox: number; oz: number; nx: number; nz: number; rings: [number, number, number, number, number, number, number[]][] }

export interface Unit {
  kind: 'tile' | 'chunk';
  key: string;
  /** Tile indices for tiles, chunk indices for chunks. */
  ix: number; iz: number;
  ox: number; oz: number; size: number;
  js: any; buf: Record<string, any>; tex?: THREE.Texture;
}
export interface Frame {
  camera: THREE.PerspectiveCamera; dt: number; time: number; tier: Tier; spec: TierSpec; mode: Mode; season: Season;
  /** Point the user is looking at (orbit) or standing on (walk/drive). */
  focus: THREE.Vector3;
  moved: boolean;
  /** Triangles drawn in the previous frame, all layers and shadows. */
  tris: number;
}
/** Every layer has the same life cycle. load() may be a generator so big tiles build over several frames. */
export interface Layer {
  readonly name: string;
  load(u: Unit): void | Generator<void>;
  unload(u: Unit): void;
  update(f: Frame): void;
  dispose(): void;
}
