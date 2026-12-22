import { toLocal } from '../geo';
import type { Mode } from '../config';

export interface Place { id: string; name: string; note?: string; mode: Mode; x: number; z: number; az: number; dist?: number; polar?: number; pitch?: number; group: string }
const P = (group: string, id: string, name: string, lat: number, lon: number, az: number, dist: number, polar: number, note?: string): Place => ({ group, id, name, note, mode: 'orbit', ...toLocal(lon, lat), az, dist, polar });
const L = (group: string, id: string, name: string, lat: number, lon: number, az: number, note?: string): Place => ({ group, id, name, note, mode: 'walk', ...toLocal(lon, lat), az, pitch: 0 });

/** Teleport targets. Azimuth is the heading you face, in degrees. Fair, museum and courthouse are data-driven until M4. */
export const PLACES: Place[] = [
  L('Neighborhoods', 'a-street', 'W Harmony Dr, street', 43.196481, -112.322644, 178),
  L('Neighborhoods', 'a-east', 'E Harmony Dr, street', 43.196192, -112.319605, 180),
  P('Neighborhoods', 'a-over', 'Harmony Dr, overhead', 43.1944, -112.3210, 0, 330, 48),
  L('Neighborhoods', 'b-street', 'Lynn Dr, street', 43.175173, -112.340572, 192),
  P('Neighborhoods', 'b-over', 'Lynn Dr, overhead', 43.1741, -112.3405, 0, 300, 48),
  P('City', 'city', 'Whole city', 43.1880, -112.3440, 0, 5200, 48),
  P('City', 'downtown', 'Downtown, overhead', 43.1889, -112.3446, 45, 420, 55),
  P('City', 'river', 'Snake River and I-15', 43.1960, -112.3640, 40, 700, 66),
  P('City', 'airport', 'McCarley Field airport', 43.2095, -112.3500, 30, 900, 58),
  P('City', 'farm', 'Farmland edge', 43.1650, -112.3700, 60, 900, 68),
  P('Landmarks', 'potato', 'Idaho Potato Museum', 43.18955, -112.34378, 129, 34, 77),
  P('Landmarks', 'historic', 'Historic downtown', 43.18950, -112.34450, 318, 105, 71),
  L('Landmarks', 'main', 'Main Street, on foot', 43.18925, -112.34435, 318),
  P('Landmarks', 'jensen', 'Jensen Grove', 43.2040, -112.3560, 25, 620, 66),
  P('Landmarks', 'pavilion', 'Jensen Grove pavilion', 43.20222, -112.35560, 332, 48, 76),
  P('Landmarks', 'fair', 'Eastern Idaho State Fair', 43.19717, -112.34167, 20, 420, 60, 'data only, handmade in M4'),
  P('Landmarks', 'museum', 'Bingham County Historical Museum', 43.18857, -112.34125, 30, 80, 68, 'data only, handmade in M4'),
  P('Landmarks', 'court', 'Bingham County Courthouse', 43.19443, -112.34445, 30, 130, 66, 'data only, handmade in M4'),
];
