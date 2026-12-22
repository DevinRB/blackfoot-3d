import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildHouse } from '../src/engine/house';
import { Mesher } from '../src/engine/mesher';
import { unpack } from '../src/engine/pack';
import { HANDMADE } from '../src/landmarks';
import type { Building, TileJson } from '../src/layers/types';
import { applyDetail, FINISH, ITEMS, PHOTOS, SOURCES, type Detail } from '../src/photos';

const index = JSON.parse(readFileSync('public/tiles/index.json', 'utf8')), all = new Map<string, Building>();
for (const k of Object.keys(index.tiles)) {
  const g = gunzipSync(readFileSync(`public/tiles/t/${k}.bin`)), { js } = unpack<TileJson>(g.buffer.slice(g.byteOffset, g.byteOffset + g.length) as ArrayBuffer);
  for (const b of js.b) all.set(b.id, b);
}
const HEX = /^#[0-9a-f]{6}$/, KEYS = ['source', 'date', 'note', 'wall', 'finish', 'trim', 'door', 'roof', 'fronts'], IKEYS = ['k', 'x', 'y', 'c', 'shutters', 'finish', 'out'];
const draw = (b: Building) => { const m = new Mesher(), s = buildHouse(m, b, b.ring[0][0], b.ring[0][1], b.y); return { m, s }; };

/** Every rule of docs/PHOTOS.md that a machine can check. Returns what is wrong. */
export function problems(id: string, d: Detail): string[] {
  const e: string[] = [], b = all.get(id), say = (t: string) => e.push(`${id}: ${t}`);
  if (!b) return [`${id}: no such building`];
  if (HANDMADE[id]) return [`${id}: has a model in src/landmarks, edit that instead`];
  for (const k of Object.keys(d)) if (!KEYS.includes(k)) say(`unknown field "${k}"`);
  if (!SOURCES.includes(d.source)) say(`source must be one of ${SOURCES.join(', ')}`);
  if (d.date && !/^\d{4}(-\d\d){0,2}$/.test(d.date)) say('date must look like 2026-12 or 2026-12-22');
  for (const k of ['wall', 'trim', 'door', 'roof'] as const) if (d[k] !== undefined && !HEX.test(d[k]!)) say(`${k} must be a lower-case #rrggbb`);
  if (d.finish && !(d.finish in FINISH)) say(`finish must be one of ${Object.keys(FINISH).join(', ')}`);
  if (/\d+\s+([NSEW]{1,2}\s+)?\w+\s+(st|dr|rd|ave|ln|way|cir)\b/i.test(d.note ?? '')) say('note must not hold a street address');
  if (!d.fronts?.length) return e;
  const { s } = draw({ ...b, detail: undefined });
  if (!s.length) { say('irregular outline: fronts are not supported, build it in src/landmarks'); return e; }
  for (const f of d.fronts) {
    const q = s.find((p) => Math.abs(((p.facing - f.facing + 540) % 360) - 180) < 20);
    if (!q) { say(`no side faces ${f.facing}; sides face ${s.map((p) => p.facing).join(', ')}`); continue; }
    f.items.forEach((it, i) => {
      const at = `front ${f.facing} item ${i} (${it.k})`;
      for (const k of Object.keys(it)) if (!IKEYS.includes(k)) say(`${at}: unknown field "${k}"`);
      if (!ITEMS.includes(it.k)) say(`${at}: k must be one of ${ITEMS.join(', ')}`);
      if (!(it.x[1] - it.x[0] >= 0.2) || it.x[0] < -0.3 || it.x[1] > q.width + 0.3) say(`${at}: x must lie within 0..${q.width.toFixed(1)}`);
      if (!(it.y[1] > it.y[0]) || it.y[0] < -0.5 || it.y[1] > b.h + 0.3) say(`${at}: y must lie within 0..${b.h.toFixed(1)}`);
      for (const c of [it.c, it.shutters]) if (c !== undefined && !HEX.test(c)) say(`${at}: colours must be lower-case #rrggbb`);
      if (it.out !== undefined && !(it.out > 0.2 && it.out <= 5)) say(`${at}: out must be 0.2 to 5 m`);
      if (it.finish && !(it.finish in FINISH)) say(`${at}: unknown finish`);
    });
  }
  return e;
}

describe('data/photo-details.json', () => {
  it('follows the rules in docs/PHOTOS.md', () => {
    expect(Object.entries(PHOTOS.buildings).flatMap(([id, d]) => problems(id, d))).toEqual([]);
    for (const c of PHOTOS.clearTrees) expect(c.length === 3 && c.every(Number.isFinite) && c[2] > 0 && c[2] <= 15, `clearTrees ${c}`).toBe(true);
  });

  // A made-up front on a real house: proves the hook works. It is not in the data file.
  const id = 'osm-w1459605916', sample: Detail = { source: 'owner photo', wall: '#5f7480', finish: 'siding', fronts: [{ facing: 95, items: [{ k: 'garage', x: [0.8, 5.7], y: [0, 2.15] }, { k: 'window', x: [13.9, 15], y: [1, 2.2], shutters: '#2f3b45' }] }] };
  it('changes the drawn house, with positions counted from the left as seen from outside', () => {
    expect(problems(id, sample)).toEqual([]);
    const plain = draw({ ...all.get(id)! }).m, b = { ...all.get(id)! };
    applyDetail(b, sample);
    const { m, s } = draw(b), side = s.find((q) => Math.abs(q.facing - 95) < 5)!;
    expect(m.k).not.toBe(plain.k);
    expect(b.ws).toBe('owner photo');
    expect(Math.hypot(side.foot(0)[0] - side.foot(side.width)[0], side.foot(0)[1] - side.foot(side.width)[1])).toBeGreaterThan(side.width - 0.1);
    // This side looks east, so its left end is the south end: the garage must be south of the middle.
    const L = 8, zs: number[] = [];
    for (let i = 0; i < m.n; i++) if (m.col[i * 4 + 3] === L) zs.push(m.pos[i * 3 + 2] + b.ring[0][1]);
    expect(zs.length).toBeGreaterThan(0);
    expect(Math.min(...zs)).toBeGreaterThan(side.mid[1]);
  });
  it('rejects mistakes', () => {
    const bad = (d: any) => problems(id, d).length;
    expect(bad({ ...sample, wall: 'blue' })).toBe(1);
    expect(bad({ ...sample, owner: 'x' })).toBe(1);
    expect(bad({ source: 'owner photo', note: 'the blue one at 12 Example St' })).toBe(1);
    expect(bad({ source: 'owner photo', fronts: [{ facing: 40, items: [] }] })).toBe(1);
    expect(bad({ source: 'owner photo', fronts: [{ facing: 95, items: [{ k: 'door', x: [15, 19], y: [0, 2] }] }] })).toBe(1);
  });
});

it('nearly every house has a door or window on its street side', () => {
  // Guards against walls that silently lose all their openings
  let n = 0, blank = 0;
  for (const b of all.values()) {
    if (b.use !== 'house' || !b.front || !b.parts?.length) continue;
    const { m } = draw(b), open = new Set([6, 7, 8, 14]); let seen = false;
    for (let i = 0; i < m.n && !seen; i++) { const x = m.nor[i * 4], z = m.nor[i * 4 + 2], l = Math.hypot(x, m.nor[i * 4 + 1], z) || 1; seen = open.has(m.col[i * 4 + 3]) && (x * b.front[0] + z * b.front[1]) / l > 0.6; }
    n++; if (!seen) blank++;
  }
  console.log(`houses with a blank street side: ${blank} of ${n}`);
  expect(blank / n).toBeLessThan(0.02);
});

it('no photo is committed: the repository is public', () => {
  const files = execSync('git ls-files -co --exclude-standard', { maxBuffer: 1e8 }).toString().split('\n');
  expect(files.filter((f) => /\.(jpe?g|png|heic|heif|webp|dng|mp4|mov)$/i.test(f) && !f.startsWith('shots/baseline/') && !f.startsWith('public/'))).toEqual([]);
  expect(files.filter((f) => /^(public|src|data)\/.*\.(jpe?g|png|heic|heif|webp|dng|mp4|mov)$/i.test(f))).toEqual([]);
});
