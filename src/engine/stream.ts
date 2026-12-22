import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { CHUNK, NX, NZ, REGION, STREAM, TILE, X0, Z0 } from '../config';
import type { Frame, Layer, Unit } from '../layers/types';
import { fetchPack } from './pack';

type State = 'loading' | 'building' | 'ready';
interface Slot { state: State; unit?: Unit; steps?: Generator<void>; abort: AbortController; dist: number }

/** Loads far chunks once and near tiles by distance; builds within a per-frame time budget; frees what is far. */
export class Streamer {
  readonly slots = new Map<string, Slot>();
  /** One texel per tile, 255 where the near tile is shown and the far version must hide. */
  readonly mask: THREE.DataTexture;
  private ktx: KTX2Loader;
  private cooldown = new Map<string, number>();
  chunksReady = 0;
  chunkTotal = 0;
  errors: string[] = [];
  bytes = 0;
  onTile?: () => void;

  constructor(private base: string, renderer: THREE.WebGLRenderer, private layers: Layer[], private index: any) {
    this.mask = new THREE.DataTexture(new Uint8Array(NX * NZ), NX, NZ, THREE.RedFormat);
    this.mask.needsUpdate = true;
    this.ktx = new KTX2Loader().setTranscoderPath(new URL('basis/', base).href).setWorkerLimit(2).detectSupport(renderer);
  }

  texture(path: string): Promise<THREE.Texture> {
    return this.ktx.loadAsync(new URL(path, this.base).href);
  }

  async loadChunks(onProgress: (p: number) => void) {
    const [nx, nz] = this.index.chunks;
    this.chunkTotal = nx * nz;
    const jobs: Promise<void>[] = [];
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const key = `${ix}_${iz}`;
      jobs.push((async () => {
        const [p, tex] = await Promise.all([
          fetchPack<any>(new URL(`tiles/c/${key}.bin`, this.base).href),
          this.texture(`tiles/c/${key}.ktx2`),
        ]);
        const u: Unit = { kind: 'chunk', key, ix, iz, ox: X0 + ix * CHUNK, oz: Z0 + iz * CHUNK, size: CHUNK, js: p.js, buf: p.buf, tex };
        for (const l of this.layers) { const g = l.load(u); if (g) for (const _ of g); }
        onProgress(++this.chunksReady / this.chunkTotal);
      })().catch((e) => { this.errors.push(`chunk ${key}: ${e.message}`); }));
    }
    await Promise.all(jobs);
  }

  private tileDist(ix: number, iz: number, c: THREE.Vector3, ground: number): number {
    const x = ix * TILE, z = iz * TILE;
    const dx = Math.max(x - c.x, 0, c.x - x - TILE), dz = Math.max(z - c.z, 0, c.z - z - TILE);
    return Math.hypot(dx, dz, Math.max(0, c.y - ground) * 0.9);
  }

  update(f: Frame, ground: number) {
    const cam = f.camera.position, alt = cam.y - ground, now = performance.now();
    const R = alt > STREAM.maxAltitude ? 0 : f.spec.nearRadius;
    if (R > 0) {
      const want: [number, number, number][] = [];
      const cx = Math.floor(cam.x / TILE), cz = Math.floor(cam.z / TILE), n = Math.ceil(R / TILE);
      const dir = new THREE.Vector3();
      f.camera.getWorldDirection(dir);
      for (let iz = cz - n; iz <= cz + n; iz++) for (let ix = cx - n; ix <= cx + n; ix++) {
        if (ix < REGION.tileMin[0] || iz < REGION.tileMin[1] || ix > REGION.tileMax[0] || iz > REGION.tileMax[1]) continue;
        const d = this.tileDist(ix, iz, cam, ground);
        if (d > R) continue;
        const ahead = (ix * TILE + TILE / 2 - cam.x) * dir.x + (iz * TILE + TILE / 2 - cam.z) * dir.z > -TILE * 0.6;
        want.push([ix, iz, d + (ahead ? 0 : 200)]);
      }
      want.sort((a, b) => a[2] - b[2]);
      let busy = 0;
      for (const s of this.slots.values()) if (s.state === 'loading') busy++;
      for (const [ix, iz, d] of want) {
        const k = `${ix}_${iz}`;
        if (this.slots.has(k)) { this.slots.get(k)!.dist = d; continue; }
        if (busy >= STREAM.concurrency) break;
        if ((this.cooldown.get(k) ?? 0) > now) continue;
        busy++;
        this.fetchTile(k, ix, iz, d);
      }
    }
    for (const [k, s] of this.slots) {
      const [ix, iz] = k.split('_').map(Number);
      const d = this.tileDist(ix, iz, cam, ground);
      if (R === 0 || d > R + STREAM.hysteresis) this.drop(k, s);
    }
    // Build nearest first within the time budget.
    const t0 = performance.now();
    while (performance.now() - t0 < STREAM.buildMsPerFrame) {
      let best: Slot | undefined, bk = '';
      for (const [k, s] of this.slots) if (s.state === 'building' && (!best || s.dist < best.dist)) { best = s; bk = k; }
      if (!best) break;
      try {
        if (best.steps!.next().done) { best.state = 'ready'; this.setMask(bk, 255); this.onTile?.(); }
      } catch (e: any) {
        this.errors.push(`tile ${bk}: ${e.message}`);
        this.drop(bk, best);
        this.cooldown.set(bk, now + 60000);
      }
    }
  }

  get pending(): number {
    let n = 0;
    for (const s of this.slots.values()) if (s.state !== 'ready') n++;
    return n;
  }
  *units(): Generator<Unit> {
    for (const s of this.slots.values()) if (s.state === 'ready') yield s.unit!;
  }

  private setMask(k: string, v: number) {
    const [ix, iz] = k.split('_').map(Number);
    (this.mask.image.data as Uint8Array)[(iz - REGION.tileMin[1]) * NX + ix - REGION.tileMin[0]] = v;
    this.mask.needsUpdate = true;
  }

  private fetchTile(k: string, ix: number, iz: number, dist: number) {
    const slot: Slot = { state: 'loading', abort: new AbortController(), dist };
    this.slots.set(k, slot);
    Promise.all([
      fetchPack<any>(new URL(`tiles/t/${k}.bin`, this.base).href, slot.abort.signal),
      this.texture(`tiles/g/${k}.ktx2`),
    ]).then(([p, tex]) => {
      if (slot.abort.signal.aborted) { tex.dispose(); return; }
      slot.unit = { kind: 'tile', key: k, ix, iz, ox: ix * TILE, oz: iz * TILE, size: TILE, js: p.js, buf: p.buf, tex };
      slot.steps = this.build(slot.unit);
      slot.state = 'building';
    }).catch((e) => {
      if (slot.abort.signal.aborted) return;
      this.errors.push(`tile ${k}: ${e.message}`);
      this.slots.delete(k);
      this.cooldown.set(k, performance.now() + 8000);
    });
  }

  private *build(u: Unit): Generator<void> {
    for (const l of this.layers) {
      const g = l.load(u);
      if (g) yield* g;
      yield;
    }
  }

  private drop(k: string, s: Slot) {
    s.abort.abort();
    if (s.unit) {
      this.setMask(k, 0);
      for (const l of this.layers) l.unload(s.unit);
      s.unit.tex?.dispose();
    }
    this.slots.delete(k);
  }

  dispose() {
    for (const [k, s] of this.slots) this.drop(k, s);
    this.ktx.dispose();
    this.mask.dispose();
  }
}
