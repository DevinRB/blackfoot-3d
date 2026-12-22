import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildDepot } from './depot';
import { buildFront, DOWNTOWN } from './downtown';
import { buildHall, buildPavilion, buildShelter, SHELTER_IDS } from './park';

// PHOTO: 190 N Shilling, Historical Museum: all four sides. No model yet
// PHOTO: 501 N Maple, Courthouse: front and both sides. No model yet
// PHOTO: 97 Park St, fairgrounds: main gate, grandstand, largest barns. No model yet
/**
 * Handmade buildings, keyed by the building ID they replace. Add one file per landmark in this folder and
 * register it here. The builder receives the data record, so position, footprint and measured heights stay real.
 */
export interface Handmade { note: string; build(m: Mesher, b: Building, ox: number, oz: number, base: number): void }
export const HANDMADE: Record<string, Handmade> = {
  'osm-w369590781': { note: 'Idaho Potato Museum in the 1913 depot. Track side not seen in any photo', build: buildDepot },
  'osm-w1528360193': { note: 'Jensen Grove pavilion. Roof measured; trusses and piers after a brochure photo', build: buildPavilion },
  'osm-w1487067903': { note: 'Jensen Grove picnic hall. Roof measured; posts and tables inferred', build: buildHall },
};
for (const id of SHELTER_IDS) HANDMADE[id] = { note: 'Jensen Grove shelter. Roof measured; posts and table inferred', build: buildShelter };
for (const [id, d] of Object.entries(DOWNTOWN)) HANDMADE[id] = { note: d.note, build: (...a) => buildFront(d, ...a) };
