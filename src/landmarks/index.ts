import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';

/**
 * Handmade buildings, keyed by the building ID they replace. Add one file per landmark in this folder and
 * register it here. The builder receives the data record, so position, footprint and measured heights stay real.
 * (Milestones 3 and 4; empty for now, so every building is drawn from data.)
 */
export interface Handmade { build(m: Mesher, b: Building, ox: number, oz: number, base: number): void }
export const HANDMADE: Record<string, Handmade> = {};
