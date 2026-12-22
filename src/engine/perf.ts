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

/** Frame timing and the automatic tier. Drops quickly when slow, climbs slowly, and stops oscillating. */
export class Perf {
  choice: Tier | 'auto' = 'auto';
  tier: Tier;
  scale = 1; // extra resolution factor used before dropping a tier
  fps = 0;
  p95 = 0;
  private times: number[] = [];
  private win = 0; private winT = 0; private good = 0; private ups = 0;
  constructor(first: Tier) { this.tier = first; }
  set(c: Tier | 'auto', guess: Tier) { this.choice = c; this.tier = c === 'auto' ? guess : c; this.scale = 1; this.good = 0; this.ups = 0; }

  /** Returns true when tier or scale changed. Pass busy while tiles stream so loading hitches are not blamed on the GPU. */
  frame(ms: number, busy: boolean): boolean {
    if (ms > 400) return false; // tab was hidden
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
      if (this.scale > 0.85) { this.scale = 0.8; return true; }
      const i = ORDER.indexOf(this.tier);
      if (i > 0) { this.tier = ORDER[i - 1]; this.scale = 1; return true; }
      if (this.scale > 0.7) { this.scale = 0.66; return true; }
    } else if (avg < ADAPT.fastMs) {
      this.good += ADAPT.windowS;
      if (this.good >= ADAPT.upAfterS && this.ups < ADAPT.maxUps) {
        this.good = 0;
        if (this.scale < 1) { this.scale = 1; this.ups++; return true; }
        const i = ORDER.indexOf(this.tier);
        if (i < 2) { this.tier = ORDER[i + 1]; this.ups++; return true; }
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
