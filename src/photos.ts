/**
 * Hook for photo-based corrections: data/photo-details.json, keyed by building ID. See docs/PHOTOS.md.
 * Applied when a tile is loaded, on top of the pipeline's data, so nobody needs the raw data to improve a house.
 */
import file from '../data/photo-details.json';
import { S } from './engine/surfaces';
import type { Building } from './layers/types';

export const FINISH = { siding: S.siding, brick: S.brick, stucco: S.stucco, batten: S.batten, block: S.block, stone: S.ashlar, cobble: S.cobble, shingle: S.shingle, metal: S.ribbed } as const;
export const SOURCES = ['owner photo', 'owner', 'street photo'] as const;
export const ITEMS = ['window', 'picture', 'door', 'garage', 'shop', 'panel', 'step', 'porch'] as const;

/** One thing on a front. x: metres from the front's left end, seen from outside. y: metres above the ground at the house. */
export interface Item {
  k: (typeof ITEMS)[number]; x: [number, number]; y: [number, number];
  /** Main colour: frame, door leaf, panel or porch. */ c?: string;
  /** Shutters beside a window. */ shutters?: string;
  /** Surface of a panel. */ finish?: keyof typeof FINISH;
  /** Depth in metres of a step or porch. */ out?: number;
}
/** `facing`: compass direction the front looks to, in degrees (0 north, 90 east). A listed front gets no guessed openings. */
export interface FrontDetail { facing: number; items: Item[] }
export interface Detail {
  source: (typeof SOURCES)[number]; date?: string; note?: string;
  wall?: string; finish?: keyof typeof FINISH; trim?: string; door?: string; roof?: string;
  fronts?: FrontDetail[];
}
export interface PhotoFile { buildings: Record<string, Detail>; /** [x, z, radius]: trees that no longer stand. */ clearTrees: [number, number, number][] }
export const PHOTOS = file as unknown as PhotoFile;

export const normalOf = (facing: number): [number, number] => [Math.sin((facing * Math.PI) / 180), -Math.cos((facing * Math.PI) / 180)];
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Merges a correction into the building record. Safe to call twice. */
export function applyDetail(b: Building, d: Detail | undefined = PHOTOS.buildings[b.id]) {
  if (!d) return;
  if (d.wall) { b.wall = d.wall; b.ws = d.source; }
  if (d.roof) b.rgb = hex(d.roof);
  if (d.note) b.note = d.note;
  b.detail = d;
}
export const treeCleared = (x: number, z: number) => PHOTOS.clearTrees.some(([a, c, r]) => (x - a) ** 2 + (z - c) ** 2 < r * r);
