/**
 * Historic downtown. Fronts measured from 2024 Mapillary street photos (CC BY-SA), checked against lidar rooflines.
 * Signs are limited to a few that help recognition. Murals are original placeholders in the places of the real ones.
 * Not surveyed: exact mouldings, colours in shade, and anything hidden by trees or parked cars.
 */
import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildHouse, type HouseOpts } from '../engine/house';
import { S } from '../engine/surfaces';
import { edges, Facade, Frame } from './kit';

type Dir = [number, number];
/** The four directions walls face on the downtown grid. */
const MAIN: Dir = [0.78, 0.63], BRIDGE: Dir = [-0.62, 0.78], NORTH: Dir = [0.63, -0.78], WEST: Dir = [-0.78, -0.62];
interface Front { note: string; base?: HouseOpts; fronts: [Dir, (f: Facade) => void][] }
const { brick, stucco, ribbed, ashlar, cobble, siding, block, plain, shingle } = S;
// City Hall & Public Library (157 N Broadway, osm-w448205395) is now handmade in eastside.ts.

export const DOWNTOWN: Record<string, Front> = {
  // ---- the long block on Main Street, from the corner bank to the Judicial Street corner ----
  'osm-w1364603622': { note: 'Main Street block with the former Standrod Bank corner', base: { wall: brick, colour: '#94604a' }, fronts: [
    [MAIN, (f) => {
      f.seg(0, 6.5, 9.4, brick, '#94604a');
      f.band(-0.4, 6.7, 8.7, 9.5, 0.95, '#aea796');
      for (const x of [0.4, 2.1, 4.3, 6]) f.band(x, x + 0.22, 8.1, 8.7, 0.7, '#a39c8b');
      for (const y of [5, 1.05]) f.win([[1.1, 1.9], [2.5, 4.1], [4.6, 5.4]], y, y + 1.95, '#e6dfcd', '#cfc6b2');
      f.panel(1.1, 5.4, 3.05, 3.85, '#ddd3bb'); f.band(0, 6.5, 0.85, 1.02, 0.08, '#c9c0ac');
      f.seg(6.5, 19, 9.7, brick, '#a0674b', '#b9a68c');
      f.panel(8.2, 17.4, 8.15, 8.85, '#a58a6c', stucco);
      f.win([[7.6, 8.7], [9.7, 10.8], [14.8, 15.9], [16.8, 18.1]], 5, 7.2, '#5c4a42', '#8b573f');
      f.disc(12.75, 6.15, 1.2, 'lodge');
      f.panel(7.2, 18.7, 0, 4, '#7e4238'); f.panel(8.6, 13.8, 1.5, 2.9, '#c6cec9', block, 0.04);
      f.win([[14.4, 16.8]], 0.6, 2.9, '#c9c4b8'); f.door(17.1, 18.2, 2.3, '#c9c4b8'); f.door(7.4, 8.4, 2.1, '#7e4238');
      f.seg(19, 26.4, 6.7, brick, '#9c6350', '#8a7b6c');
      f.panel(19.4, 26.2, 2.9, 4.25, '#242426'); f.band(19.4, 26.2, 2.65, 2.9, 0.12, '#e8e6e0'); f.shop(19.6, 26.1, 0.2, 2.65, '#b9b6ae');
      // Restaurant: ribbed cream front, white fins, red pylon, long sloping canopy
      f.seg(26.4, 49.2, 10, ribbed, '#e3cd96');
      for (const [a, b] of [[29.2, 31.1], [36.9, 38.8], [44.5, 46.5]]) f.band(a, b, 5.2, 10.4, 0.45, '#e2e2dd', ribbed);
      f.band(37.45, 38.2, 3.9, 12.6, 1.1, '#a9483f');
      f.panel(26.5, 37.8, 0, 2.7, '#74483a', brick); f.panel(37.8, 49.1, 0, 2.7, '#a39a8b', stucco);
      f.f.poly([f.f.p(26.3, 2.75, 1.8, 0, 0), f.f.p(49.3, 2.75, 1.8, 23, 0), f.f.p(47.4, 5.3, 0.35, 21, 3), f.f.p(28.3, 5.3, 0.35, 2, 3)], '#eadfc2', shingle);
      f.f.poly([f.f.p(49.3, 2.75, 1.8, 0, 0), f.f.p(49.3, 2.75, 0.1, 1.7, 0), f.f.p(47.4, 5.3, 0.3, 1.5, 3)], '#e0d5b8', shingle);
      f.f.poly([f.f.p(26.3, 2.75, 0.1, 0, 0), f.f.p(26.3, 2.75, 1.8, 1.7, 0), f.f.p(28.3, 5.3, 0.3, 0.2, 3)], '#e0d5b8', shingle);
      f.f.poly([f.f.p(26.3, 2.74, 0.1), f.f.p(49.3, 2.74, 0.1), f.f.p(49.3, 2.74, 1.8), f.f.p(26.3, 2.74, 1.8)], '#8d877a');
      f.sign(35.3, 47.3, 3, 4.05, 'restaurant', 1.62, '#cfc3a4'); f.sign(28, 33.7, 3, 4, 'blank', 1.62, '#cfc3a4');
      f.win([[39.7, 41.3], [42.6, 44], [45.3, 46.8]], 0.7, 2.1, '#7a746a'); f.door(38.1, 39.2, 2.3, '#cfcabd'); f.door(28.1, 29, 2.2, '#5a4238'); f.win([[30, 31], [32.2, 33.2]], 1, 2, '#5a4238');
      // Red sandstone front with a stepped centre
      f.seg(49.2, 56.6, 8.7, ashlar, '#a5654d'); f.seg(51.5, 54.5, 9.5, ashlar, '#a5654d', '#8c5240'); f.seg(49.2, 49.9, 9.2, ashlar, '#a5654d', '#8c5240'); f.seg(55.9, 56.6, 9.2, ashlar, '#a5654d', '#8c5240');
      f.band(49.2, 56.6, 7.75, 7.95, 0.32, '#8c5240'); for (let x = 49.5; x < 56.3; x += 0.55) f.band(x, x + 0.24, 7.25, 7.75, 0.24, '#8c5240');
      f.win([[53.3, 55.9]], 1.25, 3.05, '#cfcabd', '#8c5240'); f.panel(53.3, 55.9, 3.2, 4.4, '#4d4258'); f.recess(50, 51.7, 2.9); f.panel(50, 51.7, 3.15, 4.4, '#b8b2a5');
      // Wide grey stone front
      f.seg(56.6, 67.5, 8.2, ashlar, '#a08e80'); f.seg(56.6, 57.2, 8.4, ashlar, '#a5654d', '#8c5240'); f.seg(66.8, 67.5, 8.6, ashlar, '#a5654d', '#8c5240');
      f.band(56.6, 67.5, 7.8, 8, 0.32, '#7d5b4d'); for (let x = 57; x < 67; x += 0.55) f.band(x, x + 0.24, 7.3, 7.8, 0.24, '#7d5b4d');
      f.sign(60.4, 63, 5.3, 7.8, 'blank', 0.2); f.panel(56.9, 67.2, 3.5, 4.9, '#54476a');
      f.shop(56.9, 60.2, 0.3, 3.1, '#5d9fc4'); f.shop(63.4, 67, 0.3, 3.1, '#5d9fc4'); f.recess(60.3, 63.3, 3.1);
      f.seg(67.5, 75, 6.6, brick, '#bd9066', '#a58763');
      f.panel(68.1, 74.6, 5, 5.9, '#dcbd8e'); f.band(67.5, 75, 4.2, 4.6, 0.3, '#8f9294'); f.panel(67.8, 74.7, 2.95, 4.2, '#aeb2a4'); f.panel(70, 74.6, 0.3, 2.95, '#bfc0b6', ribbed); f.door(68, 69.3, 2.4, '#8f9294');
      f.seg(75, 81.6, 6.6, brick, '#bd8a62', '#a58763');
      f.panel(75.1, 81.4, 3, 3.8, '#b76c40'); f.shop(75.3, 81.2, 0.6, 3, '#cfcabd'); f.panel(75.3, 81.2, 0, 0.6, '#b76c40');
      f.seg(81.6, 88.9, 8.3, siding, '#e4e2dc', '#c9c6be');
      f.panel(81.6, 88.9, 0, 3, '#8f8b86', cobble); f.shop(83, 87.6, 0.7, 2.6, '#6a655f');
    }],
    [BRIDGE, (f) => {
      f.seg(0, 12.2, 5.6, ribbed, '#733733');
      f.panel(0, 12, 3.9, 4.9, '#1f1f21'); f.panel(0, 12, 2.75, 3.55, '#1f1f21'); f.panel(0, 12, 0, 2.75, '#a9c0b0'); f.shop(0.4, 5.6, 0.5, 2.5, '#a9c0b0'); f.shop(6.6, 11.6, 0.5, 2.5, '#a9c0b0');
      f.seg(12.2, 36.5, 9.4, brick, '#94604a');
      f.band(12, 36.9, 8.7, 9.5, 0.95, '#aea796');
      for (const x of [12.6, 15, 19.1, 23.1, 27.2, 31.1, 35.4]) { f.band(x - 0.3, x + 0.3, 0, 7.4, 0.14, '#8c5a45', brick); f.band(x - 0.4, x + 0.4, 7.4, 7.75, 0.24, '#d9d2c0'); f.band(x - 0.12, x + 0.12, 8, 8.7, 0.7, '#a39c8b'); }
      f.win([[13.4, 14.5], [15.7, 18.6], [19.9, 22.4], [23.8, 26.6], [27.9, 30.6], [31.8, 34.6]], 5, 7.1, '#d9d0b8', '#cfc6b2');
      f.panel(15.7, 34.6, 3.5, 4.3, '#ddd3bb'); f.win([[15.6, 16.4], [17.6, 18.6], [19.9, 22.4], [23.8, 26.6], [27.9, 30.6], [31.8, 34.6]], 1.2, 3.5, '#d9d0b8'); f.door(16.5, 17.5, 2.9, '#6a2f3a'); f.door(13.5, 14.4, 2.4);
      f.band(12.2, 36.5, 0.9, 1.1, 0.1, '#c9c0ac');
    }],
    [NORTH, (f) => {
      f.seg(0.2, 24, 8.3, siding, '#8d8c8d', '#75736f');
      f.panel(0.2, 7.2, 0, 3, '#5d5856', cobble); f.panel(7.2, 24, 0, 3, '#7a3f3a'); f.shop(2.6, 6.8, 1.2, 2.5, '#4a4644');
      f.win([[5.9, 6.8], [8, 8.9], [11, 11.9], [12.5, 13.4], [14.1, 14.9], [16.6, 17.5], [20.2, 21.1]], 5.1, 6.5, '#d8d5cc');
      f.band(1.9, 2.55, 4.6, 8.8, 0.9, '#e5b52c');
    }],
    [WEST, (f) => {
      f.f.box(0, 18.6, -0.4, 5.2, -0.3, 0.12, '#b08c6b', brick, false, true);
      f.mural(9.6, 13.6, 0.5, 4, 0); f.mural(14, 17, 0.5, 4, 1);
    }],
  ] },
  // ---- the block opposite the depot ----
  'osm-w1291806587': { note: 'Corner shop with a striped awning and stylized Bridge St side-wall art', base: { wall: stucco, colour: '#ddd3c0' }, fronts: [
    [MAIN, (f) => {
      f.seg(0.9, 7.2, 9.1, stucco, '#e9e1cf', '#d6ccb6');
      for (let x = 1.4; x < 7; x += 0.62) f.band(x, x + 0.22, 8.15, 8.75, 0.12, '#d6ccb6');
      f.win([[2.4, 4], [5.5, 6.9]], 5.3, 6.6, '#5a5550', '#d6ccb6'); f.shop(1.8, 7.1, 0.6, 3.7, '#3a3837'); f.panel(1.8, 7.1, 0, 0.6, '#8d857b', cobble); f.door(3.7, 5.2, 2.5, '#2f2d2c'); f.awning(1.6, 7.15, 3.7, 4.9, 1.1, 'candy');
    }],
    [BRIDGE, (f) => {
      f.seg(0.2, 36.8, 9.1, stucco, '#e3dac6', '#cfc5ae');
      f.band(0.2, 36.8, 8.5, 9.15, 0.18, '#cfc5ae');
      for (const x of [3.2, 13.0, 23.6, 33.4]) f.band(x, x + 0.55, 0, 8.5, 0.14, '#d2c7b0', stucco);
      // Framed original stylized geometric wall-art panels along the Bridge St side elevation
      f.panel(4.3, 12.1, 0.85, 5.05, '#c4b89f'); f.mural(4.55, 11.85, 1.05, 4.85, 0);
      f.panel(14.2, 22.4, 0.85, 5.05, '#c4b89f'); f.mural(14.45, 22.15, 1.05, 4.85, 2);
      f.win([[5.8, 7.2], [9.4, 10.8], [16.0, 17.4], [19.6, 21.0], [26.2, 27.6], [30.0, 31.4]], 5.6, 7.1, '#5a5550', '#d6ccb6');
      f.door(27.8, 29.0, 2.4, '#5a5046');
    }],
  ] },
  'osm-w1291806588': { note: 'Yellow shopfront', base: { wall: stucco, colour: '#ddd3c0' }, fronts: [[[0.73, 0.68], (f) => {
    f.seg(0, 3.6, 9.1, stucco, '#e9e1cf', '#d6ccb6'); for (let x = 0.3; x < 3.4; x += 0.62) f.band(x, x + 0.22, 8.15, 8.75, 0.12, '#d6ccb6');
    f.win([[1.1, 2.5]], 5.3, 6.6, '#5a5550', '#d6ccb6'); f.shop(0.1, 2.2, 0.6, 3.6, '#3a3837'); f.door(2.3, 3.1, 2.3, '#8a7c68'); f.awning(0, 3.1, 3.7, 4.9, 1.1, 'candy');
    f.seg(3.7, 9.2, 5.8, stucco, '#dfb863', '#d8cdb4'); f.shop(5.6, 9.1, 0.4, 2.5, '#6b4a35'); f.awning(5.5, 9.15, 2.4, 3.4, 1.1, 'redstripe'); f.sign(7.2, 8.9, 4.1, 5.1, 'blank', 0.08);
  }]] },
  'osm-w1291806589': { note: 'Orange and white shopfronts', base: { wall: stucco, colour: '#d0c5b2' }, fronts: [[MAIN, (f) => {
    f.seg(0, 2.1, 5.8, stucco, '#dfb863', '#d8cdb4'); f.shop(0.1, 1.7, 0.4, 2.4, '#6b4a35'); f.awning(0, 1.7, 2.4, 3.4, 1.1, 'redstripe');
    f.seg(2.1, 10, 6.3, stucco, '#b5743f', '#8d5a34'); f.seg(2.1, 2.8, 7, stucco, '#b18f62', '#a07c50'); f.seg(9.3, 10, 7, stucco, '#b18f62', '#a07c50');
    f.shop(2.9, 9.2, 0.6, 2.6, '#4a3a30'); f.panel(2.9, 9.2, 0, 0.6, '#8d7d6c', cobble); for (let x = 4.4; x < 7.8; x += 0.4) f.band(x, x + 0.1, 2.9, 3.35, 0.8, '#3a2e28'); f.disc(5.8, 4.4, 0.62, 'blank', 0.12); f.panel(4.2, 7.9, 4.15, 4.7, '#e8e2d2');
    f.seg(10, 17.2, 6.6, brick, '#f1efe9', '#dcd9d0'); f.band(10, 17.2, 3.2, 3.4, 0.08, '#c4c1b8'); f.win([[11, 11.8], [12.9, 13.6], [13.7, 14.4], [15.4, 16.2]], 4.1, 5.6, '#8f979c', '#e0ddd4'); f.win([[14.2, 16.7]], 1.1, 2.3, '#e8e6e0'); f.door(10.6, 11.5, 2.3, '#6a4a36'); f.door(12, 12.9, 2.3, '#e8e6e0');
    f.seg(17.2, 20.5, 6.3, stucco, '#dfc59c', '#a8614a'); f.band(17.2, 17.7, 0, 6, 0.1, '#b3a48c', ashlar); f.shop(17.8, 20.4, 0.9, 3, '#4a4038'); f.panel(17.8, 20.4, 0, 0.9, '#a08a72', cobble); f.sign(18.6, 20.1, 3.9, 4.9, 'blank', 0.08);
  }]] },
  'osm-w1291806590': { note: 'Main Street shopfronts', base: { wall: stucco, colour: '#c9bda6' }, fronts: [[[0.76, 0.65], (f) => {
    f.seg(0, 13.2, 6.4, stucco, '#e5d2a9', '#a8614a'); f.band(12.7, 13.2, 0, 6.2, 0.1, '#b3a48c', ashlar); f.shop(0.5, 8.2, 0.9, 3, '#4a4038'); f.shop(10.5, 12.6, 0.9, 3, '#4a4038'); f.panel(0.5, 12.6, 0, 0.9, '#a08a72', cobble); f.recess(8.7, 10, 2.7); f.band(8.2, 10.5, 2.7, 3.35, 0.5, '#e5d2a9');
    f.seg(13.2, 21.7, 9, stucco, '#aa967e'); f.band(13.2, 21.7, 8.3, 9.05, 0.25, '#e2d8c4'); f.win([[14.5, 16.2], [18.8, 20.5]], 4.9, 6.5, '#f1efe9', '#b7a48c'); f.panel(13.3, 21.6, 0, 2.8, '#9a7458', brick); f.shop(15.2, 21.2, 0.3, 2.7, '#4a4644'); f.band(13.3, 21.7, 2.85, 3.15, 0.8, '#bcbab4', ribbed);
    f.seg(21.7, 36.5, 6.9, stucco, '#e0cfae'); f.band(21.7, 36.5, 6.6, 6.95, 0.3, '#cdbb9a'); f.band(21.7, 36.5, 5, 5.3, 0.2, '#b59d7e');
    f.shop(23.2, 26.2, 0.8, 2.4, '#6a5d50'); f.shop(27.6, 32.5, 0.8, 2.4, '#6a5d50'); f.shop(33.9, 36.4, 0.8, 2.4, '#6a5d50'); f.door(29, 30, 2.3, '#4a4038');
    for (const x of [21.8, 26.3, 32.6]) { f.band(x, x + 1.2, 0, 7.3, 0.32, '#b09a7f', stucco); f.band(x - 0.08, x + 1.28, 0, 1.6, 0.4, '#9a8068', cobble); f.band(x - 0.1, x + 1.3, 7, 7.35, 0.42, '#e2d8c4'); f.panel(x + 0.25, x + 0.95, 5.9, 6.4, '#e6dcc4', plain, 0.34); }
  }]] },
  // ---- Bridge Street side, seen from the north-east ----
  'osm-w1158085920': { note: 'Shopfront', base: { wall: stucco, colour: '#a59a8a' }, fronts: [[NORTH, (f) => { f.seg(0, 13.8, 4.5, stucco, '#a59a8a', '#7a7167'); f.band(5, 5.6, 0, 4.4, 0.15, '#8d8275', stucco); f.awning(0.4, 5, 2.8, 3.6, 0.5, '#8d8478'); f.awning(5.7, 12.8, 2.8, 3.6, 0.5, '#8d8478'); f.shop(0.5, 4.9, 0.9, 2.7); f.shop(5.8, 12.7, 0.9, 2.7); }]] },
  'osm-w1158085921': { note: 'Shopfront', base: { wall: stucco, colour: '#a59a8a' }, fronts: [[NORTH, (f) => { f.seg(2.8, 12.7, 5.9, stucco, '#a1968a', '#7a7167'); f.seg(0, 2.8, 6.6, cobble, '#a08f7c', '#7a7167'); f.recess(0.4, 1.9, 2.6); f.awning(3, 10.8, 2.9, 3.7, 0.5, '#8d8478'); f.shop(3, 10.6, 0.6, 2.8); f.band(11, 11.6, 0, 5.8, 0.15, '#8d8275', stucco); }]] },
  'osm-w1158085922': { note: 'Brick saloon with a white awning and stylized Main St side-wall art', base: { wall: brick, colour: '#ac9883' }, fronts: [
    [NORTH, (f) => { f.seg(0, 8.5, 8.8, brick, '#ac9883', '#8f7d6a'); f.band(0.2, 8.3, 7.3, 7.6, 0.14, '#99866f', brick); f.win([[1.2, 2], [3.5, 5.2], [6.6, 7.4]], 5, 6.6, '#5f86a8', '#c4b49e'); f.panel(0, 8.5, 4.25, 5, '#35597c'); f.panel(0.3, 8.2, 0, 3.1, '#35597c'); f.shop(0.6, 3, 0.5, 2.8, '#7d97ad'); f.shop(4.9, 7.6, 0.5, 2.8, '#7d97ad'); f.door(3.6, 4.6, 2.5, '#d8d5cc');
      f.awning(0.7, 8, 3.1, 4.25, 0.95, '#f1efe8'); f.f.m.poly([f.f.p(0.9, 3.15, 1.09, 0, 0.4688), f.f.p(7.8, 3.15, 1.09, 1, 0.4688), f.f.p(7.8, 3.95, 0.46, 1, 0.5625), f.f.p(0.9, 3.95, 0.46, 0, 0.5625)], [255, 255, 255], S.signs); }],
    [MAIN, (f) => {
      f.seg(0.2, 32.8, 8.8, brick, '#ac9883', '#8f7d6a');
      f.band(0.2, 32.8, 7.5, 7.8, 0.14, '#99866f', brick);
      for (const x of [2.4, 12.6, 22.8, 31.8]) f.band(x, x + 0.55, 0, 7.6, 0.16, '#99866f', brick);
      // Framed original stylized geometric wall-art panel on the brick side wall
      f.panel(3.6, 11.8, 0.85, 4.95, '#8f7d6a'); f.mural(3.85, 11.55, 1.05, 4.75, 1);
      f.win([[4.8, 6.0], [9.2, 10.4], [15.4, 16.6], [19.4, 20.6], [25.6, 26.8]], 5.2, 6.7, '#5f86a8', '#c4b49e');
      f.door(16.8, 18.0, 2.45, '#35597c');
    }],
  ] },
  'osm-w1158085928': { note: 'Panelled front', base: { wall: stucco, colour: '#cdb997' }, fronts: [[NORTH, (f) => { f.seg(0, 5.5, 7.4, stucco, '#cdb997', '#a99676'); for (const x of [0.6, 1.8, 3, 4.2, 5]) f.band(x, x + 0.14, 2.8, 7.2, 0.18, '#b7a380'); f.shop(0.2, 5.3, 0.3, 2.6, '#5a5550'); }]] },
  'osm-w1158085929': { note: 'Dark brick two-storey front', base: { wall: brick, colour: '#8d574a' }, fronts: [[NORTH, (f) => { f.seg(0, 13.5, 7.2, brick, '#8d574a', '#6a4238'); f.seg(13.5, 15.1, 7.9, stucco, '#d3bf9d', '#a99676'); f.win([[0.2, 1.3], [2.3, 3.6], [5.7, 6.9], [9.1, 10.4], [11.2, 12.4]], 4.8, 5.7, '#4a4644'); for (const x of [0.1, 2.2, 5.6, 9, 11.1]) f.awning(x, x + 1.4, 5.6, 6.1, 0.5, '#3a3634'); f.shop(0.8, 4.8, 0.3, 2.8, '#4a4644'); f.shop(7.4, 12.6, 0.3, 2.8, '#4a4644'); f.recess(5.2, 7.2, 2.8); f.awning(4.9, 7.4, 2.8, 3.3, 0.8, '#3a3634'); }]] },
  'osm-w1158085930': { note: 'Low brick shop with a corner tower', base: { wall: brick, colour: '#a05a47' }, fronts: [
    [NORTH, (f) => { f.seg(0, 14.3, 4.2, brick, '#a05a47', '#d8d4c8'); f.seg(14.3, 16.1, 6.6, brick, '#a05a47', '#7d4638'); f.band(0, 14.3, 2.65, 2.85, 1, '#d8d4c8'); f.win([[1.2, 2.6], [3.6, 5], [6.2, 7.8], [8.2, 10.4], [12.3, 14.1]], 1.1, 2.35, '#d8d4c8'); f.door(0.1, 1, 2.2); }],
    [MAIN, (f) => { f.seg(0, 33, 4.2, brick, '#a05a47', '#d8d4c8'); f.band(16, 33, 2.65, 2.85, 1, '#d8d4c8'); f.win([[17.5, 19], [23.5, 25], [30.5, 32]], 1.1, 2.3, '#d8d4c8'); }]] },
  'osm-w1408881498': { note: 'Shop with a white sign band', base: { wall: brick, colour: '#a08068' }, fronts: [[NORTH, (f) => { f.seg(1.6, 16, 5.5, brick, '#a08068'); f.band(2.9, 15.7, 3.3, 5.6, 0.2, '#ecebe6', ribbed); f.sign(6, 12.2, 3.9, 5.1, 'blank', 0.28, '#2c3a52'); f.band(2.7, 15.8, 3.05, 3.3, 1, '#c9c6be'); f.shop(3, 15.5, 0.5, 3, '#8a857b'); f.door(12.4, 13.8, 2.4, '#c9c6be'); }]] },
  'osm-w1093146991': { note: 'Brick and stucco offices', base: { wall: brick, colour: '#9a5f4e' }, fronts: [[NORTH, (f) => {
    f.seg(0, 13.6, 7, brick, '#915849', '#e2ddd0'); for (const x of [0, 13.1]) for (let y = 0.2; y < 6.6; y += 0.8) f.band(x, x + (Math.round(y / 0.8) % 2 ? 0.5 : 0.36), y, y + 0.42, 0.06, '#c9b594');
    f.band(5.2, 7.7, 0, 6.8, 0.16, '#a08d76', cobble); for (const y of [1, 4]) f.win([[0.9, 1.7], [2.7, 3.5], [4.1, 4.9], [8.4, 9], [9.7, 10.5], [11.3, 12.6]], y, y + 1.35, '#d9d2c0'); f.f.quad(5.7, 7.2, 4, 5.5, 0.3, [230, 226, 215], S.window); f.f.quad(5.8, 7.1, 0, 2.4, 0.3, [110, 90, 76], S.door);
    f.seg(13.6, 29, 6.8, stucco, '#b19c80', '#7d6d5a'); f.win([[15.2, 17], [18.6, 20.3], [21.7, 23.1], [26.1, 27.9]], 4.1, 5.1, '#4f4a45'); f.panel(13.7, 28.9, 3, 3.4, '#8f7d66'); f.panel(17, 28.8, 0, 0.8, '#a08d76', cobble); for (const x of [19.5, 21.2, 22.9]) f.arch(x, x + 1.4, 0.9, 2.4, '#5f564c'); f.win([[24.8, 26.8]], 0.9, 2.1, '#5f564c'); f.door(17.6, 18.6, 2.2); f.sign(14.4, 16.6, 2.7, 3.7, 'blank', 0.06);
    f.seg(29, 36.4, 3.9, stucco, '#a18e77', '#7d6d5a'); f.panel(29, 36.4, 0, 0.8, '#a08d76', cobble); f.shop(29.4, 34.6, 0.9, 2.1, '#5f564c'); f.door(35, 36, 2.2); f.sign(32, 34, 2.7, 3.4, 'blank', 0.06);
  }]] },
  'osm-w1364603624': { note: 'Two-storey painted brick corner with arched windows', base: { wall: brick, colour: '#b9776a' }, fronts: [
    [[0.64, -0.77], (f) => {
      f.seg(0, 17.7, 9.4, brick, '#b06f63'); f.band(0, 17.7, 9.1, 9.5, 0.3, '#dbc9b4'); f.band(0, 17.7, 3.95, 4.2, 0.1, '#dbc9b4'); f.band(0, 17.7, 1.6, 1.78, 0.08, '#dbc9b4');
      f.win([[1, 1.8], [2.8, 3.6], [4.7, 5.5], [6.6, 7.4], [8.6, 9.5], [10.6, 11.5], [12.6, 13.4], [14.8, 15.6]], 5.2, 7, '#e6e2d8', '#dbc9b4'); f.win([[4.2, 5.6], [9.6, 10.6], [13.6, 14.8]], 1.7, 2.9, '#d8d4c8'); f.door(11.9, 12.8, 2.4, '#e6e2d8');
      f.seg(17.7, 37.2, 5.2, stucco, '#decdab', '#bba988'); f.shop(18.1, 21, 0.4, 2.7, '#6a655f'); f.shop(23.3, 27.6, 0.4, 2.7, '#6a655f'); f.shop(28.3, 31.5, 0.4, 2.7, '#6a655f'); f.shop(32.6, 35.6, 0.4, 2.7, '#6a655f'); f.door(21.6, 22.8, 2.4, '#d8d4c8'); f.door(35.9, 36.8, 2.4, '#d8d4c8');
    }],
    [[0.76, 0.64], (f) => { f.seg(1.4, 4.2, 5.3, brick, '#b9776a', '#dbc9b4'); f.seg(4.2, 14.3, 9.6, brick, '#b9776a'); f.band(4.2, 14.3, 9.3, 9.7, 0.3, '#dbc9b4'); f.band(1.4, 14.3, 4.2, 4.4, 0.1, '#dbc9b4'); f.band(1.4, 14.3, 1.4, 1.55, 0.08, '#dbc9b4'); f.win([[5.4, 6.2], [7.4, 8.2], [10.1, 10.9], [12.8, 13.6]], 5.3, 7.1, '#e6e2d8', '#dbc9b4'); f.win([[7.4, 8.9]], 1.4, 2.8, '#d8d4c8'); f.door(9.1, 9.9, 2.4, '#e6e2d8'); }]] },
  // ---- Judicial and Broadway ----
  'osm-w1282535140': { note: 'Shopfronts', base: { wall: stucco, colour: '#c9c0b0' }, fronts: [[BRIDGE, (f) => {
    f.seg(0, 15, 6, stucco, '#c4bcae', '#a89f90'); f.seg(8.3, 14.8, 6.7, stucco, '#bcb3a4', '#a89f90'); f.shop(0.5, 8.1, 0.4, 2.3, '#a89f90'); f.shop(9.3, 14, 0.6, 2.4, '#a89f90'); f.band(8.4, 9.2, 0, 2.6, 0.3, '#b3aa9b', stucco); f.band(14, 14.8, 0, 2.6, 0.3, '#b3aa9b', stucco); f.panel(3, 6.4, 2.9, 3.7, '#2c2b2c');
    f.seg(15, 18.6, 6, stucco, '#bd9650', '#a9483f'); f.band(15, 18.6, 3.7, 4, 0.25, '#a9483f'); f.panel(15.8, 17.9, 0, 3.6, '#8d857b'); f.door(16.2, 17.6, 2.4, '#c9c6be');
    f.seg(18.6, 38.2, 5.4, stucco, '#d9d1c3', '#b9b0a0'); f.win([[22.2, 25.4], [26.2, 29.5], [30, 33.2], [34, 37.2]], 1, 2.8, '#5f5a54'); f.sign(19.2, 20.8, 2.2, 3.4, 'blank', 0.05);
  }], [MAIN, (f) => { f.seg(6, 27, 5.4, stucco, '#ded6c8', '#b9b0a0'); f.win([[8.5, 11], [12, 14.8]], 1, 2.8, '#5f5a54'); f.mural(15.6, 21.4, 0.6, 3.6, 3); }]] },
  'osm-w1408881490': { note: 'Idaho Republican Building (1916) and the arcade beside it', base: { wall: brick, colour: '#8d5844' }, fronts: [[BRIDGE, (f) => {
    f.seg(3, 25.2, 5.6, brick, '#8d5844'); f.f.box(0.6, 25.2, 5.7, 6.2, -6, 1.7, '#c9b592', S.plain, true);
    for (const [a, b] of [[4.3, 6.9], [7.4, 10], [10.6, 13.2]]) f.arch(a, b, 0.4, 3.6, '#4a4038'); f.shop(14.2, 18.3, 0.4, 3.2, '#4a4038'); f.shop(19.4, 24.4, 0.4, 3.2, '#4a4038');
    // 1916 newspaper office: red brick, stucco frieze, tiled edge, round-headed windows, arched centre
    f.seg(25.2, 37.6, 5.5, brick, '#9b5a45'); f.band(25.2, 37.6, 4.75, 5.5, 0.1, '#dccfb2', stucco); f.awning(25.1, 37.7, 5.5, 6.05, 0.5, '#b0614a');
    f.arch(26, 27.9, 1.1, 3.9); f.arch(28.6, 30.5, 1.1, 3.9); f.arch(33.9, 35.7, 1.1, 3.9); f.arch(36, 37.4, 1.1, 3.8);
    f.seg(31.1, 33.3, 6.1, brick, '#9b5a45'); f.f.slab([[31, 5.9], [33.4, 5.9], [33.1, 6.4], [32.6, 6.7], [31.8, 6.7], [31.3, 6.4]], -0.2, 0.4, '#dccfb2', stucco, true); f.band(31.1, 31.4, 0, 4.7, 0.3, '#dccfb2'); f.band(33, 33.3, 0, 4.7, 0.3, '#dccfb2'); f.band(31, 33.4, 4.4, 4.75, 0.35, '#dccfb2'); f.recess(31.5, 32.9, 3.2);
  }]] },
  'osm-w735342664': { note: 'Blackfoot Movie Mill', base: { wall: ribbed, colour: '#93a2af' }, fronts: [[BRIDGE, (f) => {
    f.f.box(1, 33.4, 4, 7.85, -0.4, 0, '#93a2af', ribbed, false, true);
    for (const [a, b, y] of [[2.8, 6.4, 5.2], [6.4, 12, 5.7], [12, 15, 6.1], [15, 22.5, 6.6], [22.5, 25.7, 6.1], [25.7, 31, 5.7], [31, 33.4, 5.3]]) f.seg(a, b, y, brick, '#ab7850', '#8d6243');
    f.sign(3, 7, 2.9, 4.6, 'reader', 0.25); for (const x of [3.3, 4.65, 6]) f.sign(x, x + 0.75, 0.7, 1.9, 'poster', 0.05); f.sign(8, 15, 3.85, 4.75, 'mill', 0.02);
    f.shop(8.2, 10.2, 0.2, 2.3); f.door(10.3, 11.2, 2.3, '#e2dfd6'); f.door(11.3, 12.2, 2.3, '#e2dfd6'); f.win([[15.4, 16.7], [18.4, 19.2], [21, 22.1]], 3.6, 5, '#cfd8d8'); f.shop(14.9, 17.5, 0.6, 2.5); f.shop(20.2, 22.8, 0.6, 2.5); f.door(18.4, 19.3, 2.2); f.sign(17.4, 20.2, 2.6, 3.4, 'blank', 0.1); f.shop(25.6, 28.6, 1, 2.3, '#5f5a54'); f.shop(29.9, 32.6, 1, 2.3, '#5f5a54');
  }]] },
  'osm-w1408881493': { note: 'Bank with a red scalloped roof edge', base: { wall: stucco, colour: '#d3cfc4' }, fronts: [
    [BRIDGE, (f) => {
      f.seg(0, 9.9, 4.4, stucco, '#d6d2c7', '#a63e31'); f.panel(1.2, 9.8, 0.6, 3.6, '#e6e3da', plain, 0.01); f.shop(1.5, 9.5, 0.9, 3.4, '#d8d5cc');
      f.seg(9.9, 34, 5.7, stucco, '#d3cfc4'); for (const x of [10.7, 11.35, 13.8, 14.5, 17.8, 18.8, 21.7, 22.5, 25.7, 26.6, 29.3, 30.4, 33.1]) f.slit(x, x + 0.4, 0.8, 5);
      for (let i = 0; i < 6; i++) { const a = 9.9 + i * 4.02, w = 4.02; f.f.slab([[a, 5.45], [a + w, 5.45], [a + w, 5.75], [a + w * 0.8, 6.3], [a + w * 0.5, 6.55], [a + w * 0.2, 6.3], [a, 5.75]], -2, 0.95, '#a63e31'); }
    }],
    [MAIN, (f) => { f.seg(0, 17.5, 5.8, stucco, '#e0dcd0', '#a63e31'); f.shop(11.7, 16.4, 0.9, 5, '#d8d5cc'); f.win([[7.4, 10]], 3.8, 5, '#d8d5cc'); f.door(7.4, 8.5, 2.4, '#c9c6be'); f.door(8.6, 9.7, 2.4, '#c9c6be'); for (let i = 0; i < 4; i++) { const a = 6.6 + i * 1.3; f.f.slab([[a, 2.9], [a + 1.3, 2.9], [a + 1, 3.3], [a + 0.65, 3.42], [a + 0.3, 3.3]], 0.1, 1.4, '#a63e31'); } }]] },
  'osm-w1408881496': { note: 'Tan brick garage with an arched parapet', base: { wall: brick, colour: '#c9a477' }, fronts: [[[0.77, 0.64], (f) => {
    f.seg(1.6, 12, 4.9, brick, '#cda474', '#a63e31'); f.f.slab([[12, -0.4], [23.1, -0.4], [23.1, 4.9], [21.6, 5.5], [19.6, 5.85], [17.5, 5.98], [15.4, 5.85], [13.4, 5.5], [12, 4.9]], -0.35, 0.12, '#cda474', brick, true);
    for (const [a, b, y0, y1] of [[12, 13.4, 4.9, 5.5], [13.4, 15.4, 5.5, 5.85], [15.4, 17.5, 5.85, 5.98], [17.5, 19.6, 5.98, 5.85], [19.6, 21.6, 5.85, 5.5], [21.6, 23.1, 5.5, 4.9]]) f.f.slab([[a, y0], [b, y1], [b, y1 + 0.16], [a, y0 + 0.16]], -0.4, 0.22, '#a63e31');
    f.panel(1.9, 22.8, 0.75, 2.8, '#eadba9', stucco); f.panel(1.7, 23, 0, 0.75, '#a8493f'); f.band(12, 12.5, 0, 4.9, 0.12, '#c0966a', brick); f.win([[2.5, 4], [4.6, 7.5], [14, 15.6], [16.3, 17.9], [19, 20.6], [21, 22.3]], 1.2, 2.2, '#8a857b'); f.shop(8.2, 10.8, 0.2, 2.75, '#5a5550'); f.door(12.8, 13.7, 2.4);
  }]] },
  'osm-w1408881506': { note: 'Plain brick two-storey front', base: { wall: brick, colour: '#8f5a4d' }, fronts: [[MAIN, (f) => { f.seg(1.4, 10.5, 8.3, brick, '#8f5a4d', '#6a4238'); f.win([[3.2, 4.4], [6.6, 7.4], [9.1, 10.2]], 5, 6.5, '#b9b6ae', '#a57565'); f.shop(2.4, 5, 0.8, 2.7); f.door(6.3, 7.3, 2.5, '#b9b6ae'); f.door(8.7, 9.5, 2.5, '#b9b6ae'); }]] },
  // Nuart Theater (1929): verified against exterior facade photos (stepped terra-cotta pilasters, upper checkerboard frieze, wide marquee).
  'osm-w1408881500': { note: 'Nuart Theater (1929). Art Deco brick & terra-cotta front verified from exterior photos', base: { wall: brick, colour: '#8a5a48' }, fronts: [[MAIN, (f) => {
    const L = 13.2, c = L / 2;
    f.seg(0, L, 8.6, brick, '#7a4236'); f.band(0, L, 8.35, 8.75, 0.12, '#e0d3b6');
    for (const x of [0, 4.1, 8.5, L - 0.6]) { f.band(x, x + 0.6, 0, 9.1, 0.28, '#6a382e', brick); f.band(x - 0.06, x + 0.66, 8.15, 9.35, 0.38, '#e0d3b6'); }
    for (const x of [5.3, 6.4, 7.5]) { f.band(x, x + 0.3, 4.1, 8.4, 0.16, '#6a382e', brick); f.band(x - 0.04, x + 0.34, 7.7, 8.45, 0.24, '#e0d3b6'); }
    for (const x of [2.2, 10.7]) { f.band(x, x + 0.3, 4.1, 8.4, 0.16, '#6a382e', brick); f.band(x - 0.04, x + 0.34, 7.7, 8.45, 0.24, '#e0d3b6'); }
    // Iconic Art Deco cream terra-cotta checkerboard medallions at top of bays
    for (const [a, b] of [[0.8, 2.1], [2.7, 4], [9.3, 10.6], [11.2, 12.5]]) { f.panel(a, b, 4.6, 7.4, '#93553f', block); f.panel(a + 0.2, b - 0.2, 7.2, 7.9, '#e0d3b6'); }
    for (const cx of [5.85, 7.05]) { f.panel(cx - 0.38, cx + 0.38, 7.35, 8.15, '#e0d3b6'); f.panel(cx - 0.18, cx + 0.18, 7.55, 7.95, '#6a382e'); }
    f.win([[5.6, 6.25], [6.75, 7.4]], 5.0, 7.05, '#e0d3b6', '#e0d3b6');
    f.shop(0.8, 3.9, 0.45, 2.6, '#ece9e0'); f.shop(9.2, 12.4, 0.45, 2.6, '#ece9e0'); f.panel(0.8, 3.9, 2.65, 3.4, '#d8d5cc', block); f.panel(9.2, 12.4, 2.65, 3.4, '#d8d5cc', block);
    f.recess(4.6, 8.6, 3.0); f.door(4.9, 5.8, 2.35, '#8a6a4a'); f.door(7.4, 8.3, 2.35, '#8a6a4a'); f.f.box(c - 0.5, c + 0.5, 0, 2.45, 0.1, 0.72, '#c9a765'); f.f.quad(c - 0.4, c + 0.4, 1.0, 2.05, 0.74, [200, 196, 185], S.window);
    f.f.box(3.8, 9.4, 3.0, 4.05, 0.1, 2.35, '#ece6d6', S.plain, true); f.f.quad(4.0, 9.2, 3.12, 3.92, 2.37, [255, 255, 255], S.signs, [0.75, 0.29, 1, 0.42]);
    // Dusk-glowing warm marquee bulb rims (#fed683 odd blue bit), under-canopy downlights & blade-sign accent strips
    f.f.box(3.82, 9.38, 3.01, 3.09, 2.33, 2.40, '#fed683', S.plain, true); f.f.box(3.82, 9.38, 3.96, 4.04, 2.33, 2.40, '#fed683', S.plain, true);
    for (const bx of [4.6, 6.6, 8.6]) f.f.box(bx - 0.35, bx + 0.35, 2.96, 3.01, 0.85, 1.75, '#fed683', S.plain, true);
    f.f.box(c - 0.45, c + 0.45, 4, 7.6, 0.1, 1.5, '#6e2e2c', S.plain, true);
    f.f.box(c - 0.47, c - 0.39, 4.1, 7.5, 1.46, 1.53, '#fed683', S.plain, true); f.f.box(c + 0.39, c + 0.47, 4.1, 7.5, 1.46, 1.53, '#fed683', S.plain, true);
    for (const s of [-1, 1]) { const x = c + s * 0.47; const q = [f.f.p(x, 4.2, s > 0 ? 1.4 : 0.35, 0, 0), f.f.p(x, 4.2, s > 0 ? 0.35 : 1.4, 0.125, 0), f.f.p(x, 7.4, s > 0 ? 0.35 : 1.4, 0.125, 0.34375), f.f.p(x, 7.4, s > 0 ? 1.4 : 0.35, 0, 0.34375)]; f.f.m.poly(q, [255, 255, 255], S.signs); }
  }]] },
};

/** Lightweight rooftop HVAC package units, fan grilles & exhaust vents for flat-roofed downtown commercial blocks. */
function addRooftopEquipment(m: Mesher, b: Building, ox: number, oz: number, base: number) {
  if (!b.ring.length || b.area < 140) return;
  let cx = 0, cz = 0;
  for (const [px, pz] of b.ring) { cx += px; cz += pz; }
  cx /= b.ring.length; cz /= b.ring.length;
  // Determine principal axis from longest footprint edge
  let bestL = 0, ux = 1, uz = 0;
  for (let i = 0; i < b.ring.length; i++) {
    const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
    if (L > bestL) { bestL = L; ux = dx / L; uz = dz / L; }
  }
  const ang = Math.atan2(ux, -uz);
  // Roof deck sits at b.y + b.h (flat commercial roof); inset units well inside footprint
  const ry = b.y + b.h - base;
  const f = Frame.at(m, cx - ox, ry, cz - oz, ang);
  const count = b.area > 1400 ? 4 : b.area > 600 ? 3 : b.area > 280 ? 2 : 1;
  const span = Math.min(bestL * 0.30, count * 4.8);
  for (let i = 0; i < count; i++) {
    const o = count === 1 ? 0 : -span * 0.5 + (i / (count - 1)) * span;
    const x = (i % 2 === 0 ? -0.55 : 0.55);
    // Steel roof curb + galvanized HVAC cabinet + recessed dark fan grille on top
    f.box(x - 0.95, x + 0.95, -0.15, 0.22, o - 0.72, o + 0.72, '#7d8288', S.plain, false, true);
    f.box(x - 0.88, x + 0.88, 0.22, 1.05, o - 0.65, o + 0.65, '#b6bcc2', S.ribbed, true, true);
    f.box(x - 0.52, x + 0.52, 1.05, 1.11, o - 0.42, o + 0.42, '#34383e', S.plain, true, true);
    // Small exhaust hood beside every other unit
    if (i % 2 === 0) {
      f.box(x + 1.25, x + 1.75, -0.1, 0.52, o - 0.25, o + 0.25, '#9ea4aa', S.plain, true, true);
    }
  }
}

/** Compact rear-alley commercial dumpster & electric meter box tucked against the back wall of downtown blocks. */
function addAlleyProps(d: Front, m: Mesher, b: Building, ox: number, oz: number, base: number) {
  if (!d.fronts.length || !b.ring.length || b.area < 220) return;
  const [fnx, fnz] = d.fronts[0][0];
  // Rear alley faces opposite the primary street front; never place on a wall that already has a storefront or mural
  const back: Dir = [-fnx, -fnz];
  if (d.fronts.some(([[nx, nz]]) => nx * back[0] + nz * back[1] > 0.7)) return;
  const f = Facade.on(m, b, back, ox, oz, base);
  if (!f) return;
  const L = Math.max(0, ...edges(b).filter((q) => q.n[0] * f.f.n[0] + q.n[1] * f.f.n[1] > 0.99).map((q) => q.L));
  if (L < 6) return;
  const cx = L * 0.5;
  // Dark-green steel commercial alley dumpster with black sloped lid
  f.f.box(cx - 1.15, cx + 0.55, 0, 1.18, 0.12, 1.25, '#2e4c3a', S.plain, true, true);
  f.f.box(cx - 1.18, cx + 0.58, 1.18, 1.28, 0.10, 1.28, '#282a2e', S.plain, true, true);
  // Galvanized utility meter box & conduit mounted on the rear wall beside the dumpster
  f.f.box(cx + 1.15, cx + 1.65, 1.15, 1.85, 0.02, 0.22, '#9ca2a8', S.plain, true, true);
  f.f.box(cx + 1.36, cx + 1.44, 0, 2.8, 0.02, 0.10, '#787e84', S.plain, false, true);
  // Steel rear service door, concrete landing pad & galvanized weather hood on wider rear walls
  if (L >= 11) {
    const dx = cx + 2.75;
    f.f.box(dx - 0.62, dx + 0.62, 0, 2.18, 0.02, 0.12, '#62686e', S.plain, false, true);
    f.f.box(dx - 0.50, dx + 0.50, 0.02, 2.10, 0.08, 0.16, '#3a3f46', S.plain, false, true);
    f.f.box(dx - 0.72, dx + 0.72, 2.22, 2.34, 0.04, 0.68, '#9aa2aa', S.plain, true, true);
    f.f.box(dx - 0.85, dx + 0.85, -0.02, 0.08, 0.04, 1.15, '#c2beb6', S.stucco, false, true);
  }
}

/** Downtown sidewalk street furniture (dark-steel slat bench, iron trash can & brick planter box) along wide Main/Bridge storefronts. */
function addSidewalkFurniture(d: Front, m: Mesher, b: Building, ox: number, oz: number, base: number) {
  if (!d.fronts.length || !b.ring.length) return;
  const [n] = d.fronts[0];
  const f = Facade.on(m, b, n, ox, oz, base);
  if (!f) return;
  const L = Math.max(0, ...edges(b).filter((q) => q.n[0] * f.f.n[0] + q.n[1] * f.f.n[1] > 0.99).map((q) => q.L));
  if (L < 12) return;
  // Place curb-zone furniture stations every ~24 m along long blocks, kept clear of corners and recessed shop entries
  const stations: number[] = L >= 55 ? [10.5, 34.5, 58.5, 79.5] : L >= 30 ? [5.2, L - 6.2] : [L * 0.28];
  for (let i = 0; i < stations.length; i++) {
    const sx = stations[i];
    if (sx < 2.2 || sx > L - 2.6) continue;
    // Brick & precast-concrete downtown sidewalk planter box with greenery (z = 1.75..2.55 m)
    const px = sx - 1.55;
    if (px >= 1.2) {
      f.f.box(px - 0.44, px + 0.44, 0, 0.58, 1.78, 2.52, '#8d5b47', S.brick, false, true);
      f.f.box(px - 0.49, px + 0.49, 0.58, 0.67, 1.73, 2.57, '#d2cbc0', S.stucco, true, true);
      f.f.box(px - 0.34, px + 0.34, 0.67, 1.24, 1.86, 2.44, '#4e7844', S.stucco, true, true);
    }
    // Dark-steel slat park bench along the outer sidewalk edge (z = 1.92..2.48 m)
    f.f.box(sx - 0.72, sx + 0.72, 0.42, 0.48, 1.94, 2.44, '#4c3e34', S.plain, true, true);
    f.f.box(sx - 0.72, sx + 0.72, 0.52, 0.86, 2.38, 2.46, '#4c3e34', S.plain, true, true);
    f.f.box(sx - 0.74, sx - 0.64, 0, 0.62, 1.92, 2.48, '#2b3036', S.plain, true, true);
    f.f.box(sx + 0.64, sx + 0.74, 0, 0.62, 1.92, 2.48, '#2b3036', S.plain, true, true);
    // Dark-iron sidewalk trash receptacle beside the bench
    const tx = sx + 1.38;
    if (tx <= L - 1.2) {
      f.f.box(tx - 0.24, tx + 0.24, 0, 0.82, 1.96, 2.44, '#2d3238', S.plain, false, true);
      f.f.box(tx - 0.26, tx + 0.26, 0.82, 0.94, 1.94, 2.46, '#22262b', S.plain, true, true);
    }
    // Pedestrian-scale dark-iron decorative downtown lamp with warm dusk-glowing lantern globe (odd blue bit #fed683)
    const lx = sx + 2.45;
    if (lx <= L - 1.0) {
      f.f.box(lx - 0.14, lx + 0.14, 0, 0.55, 2.04, 2.32, '#24292e', S.plain, false, true);
      f.f.box(lx - 0.06, lx + 0.06, 0.55, 3.15, 2.12, 2.24, '#2b3036', S.plain, false, true);
      f.f.box(lx - 0.17, lx + 0.17, 3.15, 3.52, 2.01, 2.35, '#fed683', S.plain, true, true);
      f.f.box(lx - 0.21, lx + 0.21, 3.52, 3.64, 1.97, 2.39, '#22262b', S.plain, true, true);
    }
  }
  // Projecting wrought-iron heritage downtown storefront blade signs (original enamel palettes, zero logos)
  if (b.id !== 'osm-w1408881500') {
    const palettes: [string, string][] = [
      ['#264234', '#ece4cc'], // heritage forest green & cream
      ['#6b282c', '#f0dfb4'], // vintage burgundy & warm gold
      ['#24364a', '#ebe6d8'], // deep navy & parchment
      ['#363332', '#e8c474'], // charcoal & brass
    ];
    const bladeXs = L >= 40 ? [8.2, 24.5, 42.0, L - 9.5].filter((x) => x > 3 && x < L - 3) : [L * 0.52];
    bladeXs.forEach((bx, idx) => {
      const [bg, trim] = palettes[(Math.round(L) + idx) % palettes.length];
      // Wrought-iron wall bracket & upper scroll bar
      f.f.box(bx - 0.04, bx + 0.04, 3.88, 3.96, 0.08, 1.08, '#23272c', S.plain, true, true);
      f.f.box(bx - 0.03, bx + 0.03, 3.16, 3.22, 0.08, 0.98, '#23272c', S.plain, true, true);
      // Double-sided projecting enamel sign plaque + crisp cream border frame + subtle dusk light bar
      f.f.box(bx - 0.055, bx + 0.055, 3.22, 3.86, 0.18, 0.98, trim, S.plain, true, true);
      f.f.box(bx - 0.065, bx + 0.065, 3.28, 3.80, 0.24, 0.92, bg, S.plain, true, true);
      f.f.box(bx - 0.04, bx + 0.04, 3.84, 3.89, 0.28, 0.88, '#fed683', S.plain, true, true);
    });
  }
  // Classic red cast-iron corner fire hydrant on longer downtown blocks
  if (L >= 20) {
    const hx = 1.65;
    f.f.box(hx - 0.15, hx + 0.15, 0, 0.66, 2.06, 2.36, '#b82e24', S.plain, false, true);
    f.f.box(hx - 0.22, hx + 0.22, 0.36, 0.50, 2.14, 2.28, '#c2c6ca', S.plain, true, true);
    f.f.box(hx - 0.18, hx + 0.18, 0.66, 0.78, 2.03, 2.39, '#9e261e', S.plain, true, true);
  }
}

export function buildFront(d: Front, m: Mesher, b: Building, ox: number, oz: number, base: number) {
  buildHouse(m, b, ox, oz, base, { ...d.base, front: d.fronts.map(([n]) => n) });
  for (const [n, draw] of d.fronts) { const f = Facade.on(m, b, n, ox, oz, base); if (f) draw(f); }
  addRooftopEquipment(m, b, ox, oz, base);
  addAlleyProps(d, m, b, ox, oz, base);
  addSidewalkFurniture(d, m, b, ox, oz, base);
}
