/**
 * WGS84 <-> local metres. +X east, -Z north, origin at the Blackfoot place node.
 * Ellipsoidal transverse Mercator (k=1); the same series as pipeline/common.py.
 */
import { REGION } from './config';

const A = 6378137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const RAD = Math.PI / 180;
const { lat: LAT0, lon: LON0 } = REGION.origin;

function meridian(p: number): number {
  const e4 = E2 * E2, e6 = e4 * E2;
  return A * ((1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * p
    - ((3 * E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * p)
    + ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * p)
    - ((35 * e6) / 3072) * Math.sin(6 * p));
}
const M0 = meridian(LAT0 * RAD);

export function toLocal(lon: number, lat: number): { x: number; z: number } {
  const p = lat * RAD, s = Math.sin(p), c = Math.cos(p);
  const n = A / Math.sqrt(1 - E2 * s * s);
  const t = (s / c) ** 2, cc = EP2 * c * c, a = (lon - LON0) * RAD * c;
  const x = n * (a + ((1 - t + cc) * a ** 3) / 6);
  const y = meridian(p) - M0 + n * (s / c) * (a * a / 2 + ((5 - t + 9 * cc) * a ** 4) / 24);
  return { x, z: -y };
}

export function toLonLat(x: number, z: number): { lon: number; lat: number } {
  let lat = LAT0 - z / 111100;
  let lon = LON0 + x / (111320 * Math.cos(LAT0 * RAD));
  for (let i = 0; i < 6; i++) {
    const e = toLocal(lon, lat);
    lat -= (z - e.z) / 111100;
    lon += (x - e.x) / (111320 * Math.cos(lat * RAD));
  }
  return { lon, lat };
}
