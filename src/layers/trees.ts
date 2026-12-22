import * as THREE from 'three';
import { BUDGET, NX, TIERS } from '../config';
import { U } from '../engine/env';
import { tileOfChunk } from '../engine/materials';
import { hash } from '../engine/rng';
import { makeTrees, type TreeSet } from '../engine/treeModels';
import type { World } from '../engine/world';
import { treeCleared } from '../photos';
import type { Frame, Layer, Unit } from './types';

interface TileTrees { x: Float32Array; y: Float32Array; z: Float32Array; h: Float32Array; r: Float32Array; v: Uint8Array; rot: Float32Array; tint: Float32Array; n: number; cx: number; cz: number }

/** Foliage tint: the photo colour of this very crown, pulled towards plausible leaf green. */
function tint(type: number, r: number, g: number, b: number, k: number, out: Float32Array, o: number) {
  const base = type === 1 ? [0.034, 0.056, 0.036] : type === 2 ? [0.082, 0.112, 0.038] : [0.074, 0.108, 0.034];
  const lum = (r + g + b) / 3 / 95, warm = (r - g) / 60;
  const s = THREE.MathUtils.clamp(0.65 + 0.42 * lum, 0.6, 1.5) * (0.88 + 0.24 * k);
  out[o] = base[0] * s * (1.12 + warm * 0.7); out[o + 1] = base[1] * s; out[o + 2] = base[2] * s * (1 + (b - r) / 120);
}

/** Trees measured from lidar. Leaf-card models close by, a few large cards at mid range, lit points for the rest of the city. */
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
  /** Triangles: drawn for trees since the last frame, everything else (slowly decaying peak), and what trees may use. */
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
      // Instances are sorted near to far, so the shadow pass can stop at the last tree inside the shadow box.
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
          vec3 up = normalize((vec4(uSun, 0.0) * viewMatrix).xyz * 0.0 + (viewMatrix * vec4(uSun, 0.0)).xyz);
          float l = max(dot(n, up), 0.0);
          vec3 c = mix(vC, vConif > 0.5 ? mix(vC, vec3(0.6), 0.45) : vec3(0.13, 0.108, 0.09), uSnow);
          c *= (uSunC * l * 0.8 + uAmb * (0.62 + 0.38 * n.y)) * 0.3183;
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
      T.h[i] = t[o + 2] / 10; T.r[i] = Math.max(0.5, t[o + 3] / 10); T.v[i] = t[o + 4] === 1 ? 2 : k > 0.5 ? 1 : 0; T.rot[i] = k * 6.283;
      tint(t[o + 4], t[o + 5], t[o + 6], t[o + 7], k, T.tint, i * 3);
    }
    this.tiles.set(u.key, T);
    this.dirty = true;
  }

  private loadChunk(u: Unit) {
    const t: Int16Array = u.buf.tree, n = t.length / 9, P = new Float32Array(n * 3), C = new Float32Array(n * 4), S = new Float32Array(n * 3), c = new Float32Array(3);
    // Shuffle deterministically so drawing a prefix thins the forest evenly on the low tier.
    const order = [...Array(n).keys()].sort((a, b) => (hash('t' + a) - hash('t' + b)));
    order.forEach((q, i) => {
      const o = q * 9, x = u.ox + (t[o] + 16384) / 16, z = u.oz + (t[o + 1] + 16384) / 16, h = t[o + 2] / 10, r = treeCleared(x, z) ? 0 : t[o + 3] / 10;
      tint(t[o + 4], t[o + 5], t[o + 6], t[o + 7], (q % 97) / 97, c, 0);
      P.set([x, this.world.ground(x, z) + h * 0.54, z], i * 3); C.set([c[0], c[1], c[2], t[o + 4] === 1 ? 1 : 0], i * 4); S.set([h, r, tileOfChunk(u.ix, u.iz, t[o + 8])], i * 3);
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
    // Buildings and ground come first. The farthest trees go when the whole scene nears the triangle budget.
    this.rest = Math.max(f.tris - this.drawn, this.rest * 0.98); this.drawn = 0;
    const allow = BUDGET.triangles * 0.96 - this.rest, over = allow < this.spent - 2000, stale = this.cut && allow > this.allow + 8000;
    const m = f.camera.matrixWorld;
    let d = 0;
    for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(m.elements[i] - this.last.elements[i]) * (i > 11 ? 0.12 : 1));
    if (!this.dirty && !over && ((d < 0.12 && !stale) || this.wait > 0)) return;
    // After a jump of 50 m or more the load of the new view is not known yet: nearest trees first, the rest 0.12 s later.
    const most = d > 6 ? Math.min(allow, 60000) : allow;
    this.allow = most; this.cut = false;
    this.wait = 0.12; this.dirty = false; this.last.copy(m);
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse));
    const c = f.camera.position, near: [number, TileTrees, number][] = [], sp = new THREE.Sphere();
    const R = f.spec.treeMid;
    for (const T of this.tiles.values()) {
      for (let i = 0; i < T.n; i++) {
        if (!T.h[i]) continue; // cleared by a photo
        const dx = T.x[i] - c.x, dz = T.z[i] - c.z, dy = T.y[i] + T.h[i] / 2 - c.y, q = dx * dx + dy * dy + dz * dz;
        const e = Math.sqrt(q);
        sp.center.set(T.x[i], T.y[i] + T.h[i] / 2, T.z[i]); sp.radius = T.h[i] * 0.6 + T.r[i] + 4 + e * 0.12;
        if (e > 45 && !fr.intersectsSphere(sp)) continue;
        near.push([e / (0.55 + T.h[i] / 14), T, i]);
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    const nf = [0, 0, 0], nm = [0, 0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), P = new THREE.Vector3();
    const maxF = f.spec.maxFull, maxM = f.spec.maxMid, SR = f.spec.shadowRange * 1.5, sh = [[0, 0, 0], [0, 0, 0]];
    let tf = 0, tm = 0, spent = 0;
    for (const [e, T, i] of near) {
      const v = T.v[i];
      let set: THREE.InstancedMesh[], cnt: number[];
      if (e < f.spec.treeFull && tf < maxF) { set = this.full; cnt = nf; tf++; } else if (tm < maxM && (e < R * 3)) { set = this.mid; cnt = nm; tm++; } else break;
      const mesh = set[v], k = cnt[v]++;
      if (k >= mesh.instanceMatrix.count) { cnt[v]--; continue; }
      const cast = f.spec.shadow > 0 && Math.hypot(T.x[i] - f.focus.x, T.z[i] - f.focus.z) < SR;
      // The shadow pass draws every instance up to the last one that casts.
      const row = sh[set === this.full ? 0 : 1], cost = mesh.userData.tri * (cast ? k + 2 - row[v] : 1);
      if (spent + cost > most) { cnt[v]--; this.cut = true; break; }
      spent += cost;
      if (cast) row[v] = k + 1;
      M.compose(P.set(T.x[i], T.y[i], T.z[i]), Q.setFromAxisAngle(Y, T.rot[i]), S.set(T.r[i] * 1.08, T.h[i], T.r[i] * 1.08));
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
