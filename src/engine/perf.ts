import * as THREE from 'three';
import { ADAPT, TIERS, type Tier } from '../config';

const ORDER: Tier[] = ['low', 'medium', 'high'];

/** First guess before any frame has been timed. */
export function guessTier(gl: WebGL2RenderingContext): Tier {
  const n = navigator as any, mem = n.deviceMemory ?? 4, cores = n.hardwareConcurrency ?? 4, touch = matchMedia('(pointer: coarse)').matches;
  const r = gpuName(gl).toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(r)) return 'low';
  if (/mali-(g5[0-7]|g3|4|t)|adreno \(tm\) [3-5]\d\d|adreno \(tm\) 6[01]\d|powervr/.test(r) || mem <= 3) return 'low';
  if (touch) return 'medium';
  return cores >= 8 && mem >= 8 ? 'high' : 'medium';
}
export function gpuName(gl: WebGL2RenderingContext): string {
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER));
}

/** Frame times in 2 ms steps, so a long session costs no memory. */
export class Histogram {
  private h = new Uint32Array(101); n = 0; sum = 0;
  add(ms: number) { this.h[Math.min(100, ms >> 1)]++; this.n++; this.sum += ms; }
  get avg() { return this.n ? this.sum / this.n : 0; }
  p(q: number) { let c = 0; for (let i = 0; i <= 100; i++) { c += this.h[i]; if (c >= this.n * q) return i * 2 + 1; } return 200; }
  get text() { return `${(1000 / Math.max(this.avg, 0.1)).toFixed(0)} fps, p95 ${this.p(0.95)} ms`; }
}

const KEY = 'bf3d.tier';
/** The tier automatic mode ended on last time. Starting there avoids a slow first half minute on every visit. */
export function rememberedTier(gpu: string): Tier | null {
  try { const [t, g] = (localStorage.getItem(KEY) ?? '').split('|'); return ORDER.includes(t as Tier) && g === gpu ? (t as Tier) : null; } catch { return null; }
}
const remember = (t: Tier, gpu: string) => { try { localStorage.setItem(KEY, `${t}|${gpu}`); } catch { /* private mode */ } };

/** Frame timing and the automatic tier. Drops quickly when slow, climbs slowly, and stops oscillating. */
export class Perf {
  choice: Tier | 'auto' = 'auto';
  tier: Tier;
  scale = 1; // extra resolution factor used before dropping a tier
  fps = 0;
  p95 = 0;
  private times: number[] = [];
  private win = 0; private winT = 0; private good = 0; private ups = 0;
  /** Frame times by tier and mode, tiles at rest only. Goes into the Report. */
  readonly log = new Map<string, Histogram>();
  /** Tier changes with the second they happened. */
  readonly changes: string[] = [];
  mode = 'orbit';
  constructor(first: Tier, private gpu = '') { this.tier = first; }
  private changed(why: string): true {
    if (this.changes.length < 20) this.changes.push(`${(performance.now() / 1000).toFixed(0)}s ${why} ${this.tier} x${this.scale}`);
    remember(this.tier, this.gpu);
    return true;
  }
  set(c: Tier | 'auto', guess: Tier) { this.choice = c; this.tier = c === 'auto' ? guess : c; this.scale = 1; this.good = 0; this.ups = 0; }

  /** Returns true when tier or scale changed. Pass busy while tiles stream so loading hitches are not blamed on the GPU. */
  frame(ms: number, busy: boolean): boolean {
    if (ms > 400) return false; // tab was hidden
    if (!busy) {
      const k = `${this.tier} x${this.scale} ${this.mode}`;
      let h = this.log.get(k);
      if (!h) this.log.set(k, h = new Histogram());
      h.add(ms);
    }
    this.times.push(ms);
    if (this.times.length > 180) this.times.shift();
    this.win++; this.winT += ms;
    if (this.winT < ADAPT.windowS * 1000) return false;
    const avg = this.winT / this.win;
    this.win = 0; this.winT = 0;
    this.fps = 1000 / avg;
    this.p95 = [...this.times].sort((a, b) => a - b)[Math.floor(this.times.length * 0.95)] ?? 0;
    if (this.choice !== 'auto' || busy) return false;
    if (avg > ADAPT.slowMs) {
      this.good = 0;
      if (this.scale > 0.85) { this.scale = 0.8; return this.changed('slow'); }
      const i = ORDER.indexOf(this.tier);
      if (i > 0) { this.tier = ORDER[i - 1]; this.scale = 1; return this.changed('slow'); }
      if (this.scale > 0.7) { this.scale = 0.66; return this.changed('slow'); }
    } else if (avg < ADAPT.fastMs) {
      this.good += ADAPT.windowS;
      if (this.good >= ADAPT.upAfterS && this.ups < ADAPT.maxUps) {
        this.good = 0;
        if (this.scale < 1) { this.scale = 1; this.ups++; return this.changed('fast'); }
        const i = ORDER.indexOf(this.tier);
        if (i < 2) { this.tier = ORDER[i + 1]; this.ups++; return this.changed('fast'); }
      }
    } else this.good = 0;
    return false;
  }
}

/** Bytes held by geometry, textures, frame buffers and shadow map. An estimate: drivers add overhead. */
export function gpuBytes(scene: THREE.Scene, renderer: THREE.WebGLRenderer, extra: THREE.Texture[], shadow: number): { geo: number; tex: number; fb: number; total: number } {
  const seen = new Set<any>();
  let geo = 0, tex = 0;
  const addTex = (t: any) => {
    if (!t?.isTexture || seen.has(t)) return;
    seen.add(t);
    if (t.mipmaps?.length) { for (const m of t.mipmaps) tex += m.data?.byteLength ?? m.width * m.height * 4; return; }
    const i = t.image;
    if (i) tex += (i.width ?? 0) * (i.height ?? 0) * (i.depth ?? 1) * (t.format === THREE.RedFormat ? 1 : 4) * (t.generateMipmaps ? 1.333 : 1);
  };
  scene.traverse((o: any) => {
    const g = o.geometry as THREE.BufferGeometry | undefined;
    if (g && !seen.has(g)) {
      seen.add(g);
      for (const a of [...Object.values(g.attributes), g.index, o.instanceMatrix] as any[]) if (a && !seen.has(a.array)) { seen.add(a.array); geo += a.array.byteLength; }
    }
    if (o.userData?.tex) addTex(o.userData.tex);
    if (o.material?.map) addTex(o.material.map);
  });
  extra.forEach(addTex);
  const s = renderer.getDrawingBufferSize(new THREE.Vector2()), aa = renderer.getContext().getContextAttributes()?.antialias ? 4 : 1;
  const fb = s.x * s.y * (4 * 2 + 8 * aa) + shadow * shadow * 8;
  return { geo, tex, fb, total: geo + tex + fb };
}
export { TIERS };
