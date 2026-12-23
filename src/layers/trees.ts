import * as THREE from 'three';
import { BUDGET, NX, TIERS } from '../config';
import { U } from '../engine/env';
import { tileOfChunk } from '../engine/materials';
import { hash } from '../engine/rng';
import { makeTrees, SPECIES_COUNT, type TreeSet } from '../engine/treeModels';
import type { World } from '../engine/world';
import { treeCleared } from '../photos';
import type { Frame, Layer, Unit } from './types';

interface TileTrees { x: Float32Array; y: Float32Array; z: Float32Array; h: Float32Array; r: Float32Array; v: Uint8Array; rot: Float32Array; tint: Float32Array; n: number; cx: number; cz: number }

/** Pick one of the 5 Southeast Idaho species from lidar height, crown radius, and conifer flag. */
function speciesOf(conifFlag: number, h: number, r: number, k: number): number {
  const aspect = h / Math.max(1.2, r * 2);
  if (conifFlag === 1) return h < 5.2 || (h < 7.0 && k < 0.35) ? 3 : 2; // 3 juniper, 2 spruce
  if (h >= 9.5 && aspect >= 2.25) return 1; // 1 columnar poplar (true tall narrow windbreak)
  if (h < 8.8) return 4; // 4 small ornamental / maple / crabapple
  return 0; // 0 mature cottonwood / shade broadleaf
}

/** Sunlit Southeast Idaho foliage tints per species (linear RGB), gently modulated by aerial crown colour. */
const SPECIES_TINT: [number, number, number][] = [
  [0.145, 0.225, 0.068], // 0 cottonwood: airy warm yellow-green
  [0.135, 0.210, 0.064], // 1 columnar poplar: bright silvery-green
  [0.056, 0.118, 0.088], // 2 blue / Engelmann spruce: dusty blue-green
  [0.078, 0.132, 0.082], // 3 juniper: sage-blue-green
  [0.165, 0.242, 0.072], // 4 small ornamental: fresh sunlit meadow green
];

function tint(sp: number, r: number, g: number, b: number, k: number, out: Float32Array, o: number) {
  const base = SPECIES_TINT[sp] ?? SPECIES_TINT[0];
  const lum = (r + g + b) / 3 / 105, warm = THREE.MathUtils.clamp((r - g) / 90, -0.25, 0.25);
  const s = THREE.MathUtils.clamp(0.78 + 0.34 * lum, 0.72, 1.35) * (0.90 + 0.20 * k);
  out[o] = base[0] * s * (1.05 + warm * 0.45);
  out[o + 1] = base[1] * s;
  out[o + 2] = base[2] * s * (1.0 + THREE.MathUtils.clamp((b - r) / 140, -0.2, 0.25));
}

/** Trees measured from lidar. 5 species leaf-card models close by, lightweight mid LOD, lit points for the rest of the city. */
export class TreeLayer implements Layer {
  readonly name = 'trees';
  private tiles = new Map<string, TileTrees>();
  private sets: { full: TreeSet[]; mid: TreeSet[]; tex: THREE.Texture };
  private full: THREE.InstancedMesh[];
  private mid: THREE.InstancedMesh[];
  private points: THREE.Points[] = [];
  private pmat: THREE.ShaderMaterial;
  private dirty = true;
  private last = new THREE.Matrix4();
  private wait = 0;
  private drawn = 0;
  private rest = 0;
  private allow = Infinity;
  private spent = 0;
  private cut = false;

  constructor(private scene: THREE.Scene, private world: World, aniso: number) {
    this.sets = makeTrees(aniso);
    const cap = TIERS.high;
    const mk = (s: TreeSet, n: number, shadow: boolean) => {
      const g = s.geo.clone();
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(g, s.mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.count = 0; m.castShadow = shadow; m.receiveShadow = false;
      if (s.depth) m.customDepthMaterial = s.depth;
      let all = 0;
      m.userData.tri = (g.index ? g.index.count : g.attributes.position.count) / 3;
      m.onBeforeRender = () => { this.drawn += m.count * m.userData.tri; };
      m.onBeforeShadow = () => { all = m.count; m.count = Math.min(all, m.userData.sh ?? all); this.drawn += m.count * m.userData.tri; };
      m.onAfterShadow = () => { m.count = all; };
      scene.add(m);
      return m;
    };
    this.full = this.sets.full.map((s) => mk(s, cap.maxFull, true));
    this.mid = this.sets.mid.map((s) => mk(s, cap.maxMid, true));
    this.pmat = new THREE.ShaderMaterial({
      uniforms: { ...U, uScale: { value: 500 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 2 }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() } } as any,
      vertexShader: `
        attribute vec4 aCol; attribute vec3 aSz; uniform float uScale; uniform sampler2D uMask; varying vec3 vC; varying float vConif, vF, vAsp;
        void main(){
          vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vF = -mv.z;
          int i = int(aSz.z + 0.5);
          if (texelFetch(uMask, ivec2(i % ${NX}, i / ${NX}), 0).r > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          if (aSz.y == 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          float d = max(aSz.x * 0.92, aSz.y * 2.0);
          gl_PointSize = clamp(d * uScale / vF, 1.0, 200.0); vAsp = aSz.y * 2.0 / d; vC = aCol.rgb; vConif = aCol.a;
        }`,
      fragmentShader: `
        uniform sampler2D uNoise; uniform vec3 uSun, fogColor, uSunC, uAmb; uniform float fogNear, fogFar, uSnow; varying vec3 vC; varying float vConif, vF, vAsp;
        void main(){
          vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y;
          float w = vConif > 0.5 ? vAsp * (0.52 - 0.5 * p.y) : vAsp;
          vec2 q = vec2(p.x / max(w, 0.05), vConif > 0.5 ? p.y * 0.4 : p.y);
          float r2 = vConif > 0.5 ? abs(q.x) : dot(q, q);
          r2 += (texture2D(uNoise, gl_PointCoord * 0.13 + vC.rg * 9.0).b - 0.42) * 1.1 * min(1.0, r2 * 1.4);
          if (r2 > 1.0) discard;
          if (uSnow > 0.5 && vConif < 0.5 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > 0.45) discard;
          vec3 n = normalize(vec3(q.x, q.y * 0.8 + 0.35, sqrt(max(0.05, 1.0 - min(r2, 1.0)))));
          vec3 up = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
          float l = max(dot(n, up), 0.0);
          vec3 c = mix(vC, vConif > 0.5 ? mix(vC, vec3(0.6), 0.45) : vec3(0.20, 0.17, 0.14), uSnow);
          c *= (uSunC * l * 0.82 + uAmb * (0.64 + 0.36 * n.y)) * 0.3183;
          gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, vF)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }

  load(u: Unit) {
    if (u.kind === 'chunk') { this.loadChunk(u); return; }
    const t: Int16Array = u.buf.tree, n = t.length / 8;
    const T: TileTrees = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n), r: new Float32Array(n), v: new Uint8Array(n), rot: new Float32Array(n), tint: new Float32Array(n * 3), n, cx: u.ox + 125, cz: u.oz + 125 };
    for (let i = 0; i < n; i++) {
      const o = i * 8, k = (hash(`${t[o]},${t[o + 1]}`) % 1000) / 1000;
      T.x[i] = u.ox + t[o] / 100; T.z[i] = u.oz + t[o + 1] / 100; T.y[i] = this.world.ground(T.x[i], T.z[i]);
      if (treeCleared(T.x[i], T.z[i])) { T.h[i] = 0; continue; }
      T.h[i] = t[o + 2] / 10; T.r[i] = Math.max(0.5, t[o + 3] / 10);
      const sp = speciesOf(t[o + 4], T.h[i], T.r[i], k);
      T.v[i] = sp; T.rot[i] = k * 6.283;
      tint(sp, t[o + 5], t[o + 6], t[o + 7], k, T.tint, i * 3);
    }
    this.tiles.set(u.key, T);
    this.dirty = true;
  }

  private loadChunk(u: Unit) {
    const t: Int16Array = u.buf.tree, n = t.length / 9, P = new Float32Array(n * 3), C = new Float32Array(n * 4), S = new Float32Array(n * 3), c = new Float32Array(3);
    const order = [...Array(n).keys()].sort((a, b) => (hash('t' + a) - hash('t' + b)));
    order.forEach((q, i) => {
      const o = q * 9, x = u.ox + (t[o] + 16384) / 16, z = u.oz + (t[o + 1] + 16384) / 16, h = t[o + 2] / 10, r = treeCleared(x, z) ? 0 : t[o + 3] / 10;
      const k = (q % 97) / 97, sp = speciesOf(t[o + 4], h, Math.max(0.5, r), k);
      tint(sp, t[o + 5], t[o + 6], t[o + 7], k, c, 0);
      P.set([x, this.world.ground(x, z) + h * 0.56, z], i * 3);
      C.set([c[0], c[1], c[2], t[o + 4] === 1 ? 1 : 0], i * 4);
      S.set([h, r, tileOfChunk(u.ix, u.iz, t[o + 8])], i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4)); g.setAttribute('aSz', new THREE.BufferAttribute(S, 3));
    const m = new THREE.Points(g, this.pmat);
    m.userData.n = n;
    this.points.push(m);
    this.scene.add(m);
  }

  unload(u: Unit) { if (this.tiles.delete(u.key)) this.dirty = true; }

  setLight(sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, fog: THREE.Fog, viewportH: number, fov: number) {
    const q = this.pmat.uniforms;
    q.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity); q.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity);
    q.fogColor.value.copy(fog.color); q.fogNear.value = fog.near; q.fogFar.value = fog.far;
    q.uScale.value = viewportH / (2 * Math.tan((fov * Math.PI) / 360));
  }

  update(f: Frame) {
    for (const p of this.points) p.geometry.setDrawRange(0, Math.ceil(p.userData.n * f.spec.farTreeShare));
    this.wait -= f.dt;
    this.rest = Math.max(f.tris - this.drawn, this.rest * 0.98); this.drawn = 0;
    const allow = BUDGET.triangles * 0.82 - this.rest, over = allow < this.spent - 2000, stale = this.cut && allow > this.allow + 8000;
    const m = f.camera.matrixWorld;
    let d = 0;
    for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(m.elements[i] - this.last.elements[i]) * (i > 11 ? 0.12 : 1));
    if (!this.dirty && !over && ((d < 0.12 && !stale) || this.wait > 0)) return;
    const most = d > 6 ? Math.min(allow, 60000) : allow;
    this.allow = most; this.cut = false;
    this.wait = 0.12; this.dirty = false; this.last.copy(m);
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse));
    const c = f.camera.position, near: [number, TileTrees, number][] = [], sp = new THREE.Sphere();
    const R = f.spec.treeMid;
    for (const T of this.tiles.values()) {
      for (let i = 0; i < T.n; i++) {
        if (!T.h[i]) continue;
        const dx = T.x[i] - c.x, dz = T.z[i] - c.z, dy = T.y[i] + T.h[i] / 2 - c.y, q = dx * dx + dy * dy + dz * dz;
        const e = Math.sqrt(q);
        sp.center.set(T.x[i], T.y[i] + T.h[i] / 2, T.z[i]); sp.radius = T.h[i] * 0.6 + T.r[i] + 4 + e * 0.12;
        if (e > 45 && !fr.intersectsSphere(sp)) continue;
        near.push([e / (0.55 + T.h[i] / 14), T, i]);
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    const nf = new Array<number>(SPECIES_COUNT).fill(0), nm = new Array<number>(SPECIES_COUNT).fill(0);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), P = new THREE.Vector3();
    const maxF = f.spec.maxFull, maxM = f.spec.maxMid, SR = f.spec.shadowRange * 1.5;
    const sh = [new Array<number>(SPECIES_COUNT).fill(0), new Array<number>(SPECIES_COUNT).fill(0)];
    let tf = 0, tm = 0, spent = 0;
    for (const [e, T, i] of near) {
      const v = T.v[i];
      let set: THREE.InstancedMesh[], cnt: number[];
      if (e < f.spec.treeFull && tf < maxF) { set = this.full; cnt = nf; tf++; } else if (tm < maxM && (e < R * 3)) { set = this.mid; cnt = nm; tm++; } else break;
      const mesh = set[v], k = cnt[v]++;
      if (k >= mesh.instanceMatrix.count) { cnt[v]--; continue; }
      const cast = f.spec.shadow > 0 && Math.hypot(T.x[i] - f.focus.x, T.z[i] - f.focus.z) < SR;
      const row = sh[set === this.full ? 0 : 1], cost = mesh.userData.tri * (cast ? k + 2 - row[v] : 1);
      if (spent + cost > most) { cnt[v]--; this.cut = true; break; }
      spent += cost;
      if (cast) row[v] = k + 1;
      // Slightly trim crown spread factor (0.96 vs 1.08) so trees don't swallow adjacent house walls.
      const rScale = v === 1 ? T.r[i] * 0.82 : T.r[i] * 0.96;
      M.compose(P.set(T.x[i], T.y[i], T.z[i]), Q.setFromAxisAngle(Y, T.rot[i]), S.set(rScale, T.h[i], rScale));
      mesh.setMatrixAt(k, M);
      (mesh.geometry.attributes.aTint.array as Float32Array).set(T.tint.subarray(i * 3, i * 3 + 3), k * 3);
    }
    this.spent = spent;
    [this.full, this.mid].forEach((set, s) => set.forEach((mesh, v) => {
      const n = (s ? nm : nf)[v];
      mesh.count = n; mesh.userData.sh = sh[s][v]; mesh.visible = n > 0;
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true;
      const a = mesh.geometry.attributes.aTint as THREE.InstancedBufferAttribute;
      a.clearUpdateRanges(); a.addUpdateRange(0, n * 3); a.needsUpdate = true;
      mesh.castShadow = f.spec.shadow > 0;
    }));
  }

  dispose() {
    for (const m of [...this.full, ...this.mid]) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); }
    for (const p of this.points) { this.scene.remove(p); p.geometry.dispose(); }
    for (const s of [...this.sets.full, ...this.sets.mid]) { s.geo.dispose(); s.mat.dispose(); s.depth?.dispose(); }
    this.sets.tex.dispose(); this.pmat.dispose(); this.tiles.clear();
  }
}
