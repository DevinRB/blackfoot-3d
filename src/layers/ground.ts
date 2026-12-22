import * as THREE from 'three';
import { REGION, STEP, TILE } from '../config';
import { apronMaterial, decalMaterial, groundMaterial, tileOfChunk } from '../engine/materials';
import type { World } from '../engine/world';
import type { Frame, Layer, Unit } from './types';

const N = TILE / STEP;

/** Terrain: 10 m grid near, 62.5 m grid far, coarse land to the horizon. */
export class GroundLayer implements Layer {
  readonly name = 'ground';
  private near = new Map<string, THREE.Mesh>();
  private far: THREE.Mesh[] = [];
  private apron?: THREE.Mesh;
  private index: THREE.BufferAttribute;

  constructor(private scene: THREE.Scene, private world: World) {
    const I: number[] = [], w = N + 1;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * w + i;
      I.push(a, a + w + 1, a + 1, a, a + w, a + w + 1);
    }
    // Skirt: a wall below each edge hides hairline gaps against the far terrain.
    const edge = [...Array(w).keys()];
    const rims = [edge.map((i) => i), edge.map((i) => i * w + N), edge.map((i) => N * w + N - i), edge.map((i) => (N - i) * w)];
    rims.forEach((r, s) => { for (let i = 0; i < N; i++) { const k = w * w + s * w + i; I.push(r[i], r[i + 1], k, r[i + 1], k + 1, k); } });
    this.index = new THREE.BufferAttribute(Uint16Array.from(I), 1);
  }

  load(u: Unit) { if (u.kind === 'tile') this.loadTile(u); else this.loadChunk(u); }

  private loadTile(u: Unit) {
    this.world.addTile(u);
    const h: Int16Array = u.buf.ter, base = u.js.base, w = N + 1, P = new Float32Array((w * w + 4 * w) * 3), Q = new Float32Array(P.length);
    const H = (i: number, j: number) => base + h[Math.min(N, Math.max(0, j)) * w + Math.min(N, Math.max(0, i))] / 100;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 3;
      P[k] = i * STEP; P[k + 1] = H(i, j); P[k + 2] = j * STEP;
      const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), l = Math.hypot(nx, 2 * STEP, nz);
      Q[k] = nx / l; Q[k + 1] = (2 * STEP) / l; Q[k + 2] = nz / l;
    }
    const rim = [(i: number) => i, (i: number) => i * w + N, (i: number) => N * w + N - i, (i: number) => (N - i) * w];
    rim.forEach((f, s) => { for (let i = 0; i < w; i++) {
      const a = f(i) * 3, k = (w * w + s * w + i) * 3;
      P[k] = P[a]; P[k + 1] = P[a + 1] - 4; P[k + 2] = P[a + 2]; Q[k + 1] = 1;
    } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, groundMaterial(u.tex!, u.ox, u.oz, TILE, TILE, false));
    m.position.set(u.ox, 0, u.oz);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false; m.updateMatrix();
    this.near.set(u.key, m);
    this.scene.add(m);
  }

  private loadChunk(u: Unit) {
    this.world.addChunk(u);
    const { nx, nz } = u.js, h: Float32Array = u.buf.ter, n = nx * nz;
    const P = new Float32Array(n * 25 * 3), Q = new Float32Array(n * 25 * 3), T = new Float32Array(n * 25), I: number[] = [];
    const S = TILE / 4;
    for (let t = 0; t < n; t++) {
      const tx = t % nx, tz = (t / nx) | 0, ti = tileOfChunk(u.ix, u.iz, tz * REGION.chunkTiles + tx);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
        const q = t * 25 + j * 5 + i, k = q * 3;
        P[k] = tx * TILE + i * S; P[k + 1] = h[q]; P[k + 2] = tz * TILE + j * S; T[q] = ti;
        const a = h[t * 25 + j * 5 + Math.max(0, i - 1)], b = h[t * 25 + j * 5 + Math.min(4, i + 1)], c = h[t * 25 + Math.max(0, j - 1) * 5 + i], d = h[t * 25 + Math.min(4, j + 1) * 5 + i];
        const l = Math.hypot(a - b, 2 * S, c - d);
        Q[k] = (a - b) / l; Q[k + 1] = (2 * S) / l; Q[k + 2] = (c - d) / l;
        if (i < 4 && j < 4) I.push(q, q + 6, q + 1, q, q + 5, q + 6);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    g.setAttribute('aTile', new THREE.BufferAttribute(T, 1));
    g.setIndex(I);
    const m = new THREE.Mesh(g, groundMaterial(u.tex!, u.ox, u.oz, nx * TILE, nz * TILE, true));
    m.position.set(u.ox, 0, u.oz);
    m.userData.tex = u.tex;
    this.far.push(m);
    this.scene.add(m);
  }

  setApron(p: { js: any; buf: any }, tex: THREE.Texture) {
    const n: number = p.js.n, g0: Float32Array = p.buf.g, h: Float32Array = p.buf.h, P = new Float32Array(n * n * 3), I: number[] = [];
    const { tileMin: a, tileMax: b } = REGION;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3, x = g0[i], z = g0[j];
      const inX = x > a[0] * TILE - 40 && x < (b[0] + 1) * TILE + 40, inZ = z > a[1] * TILE - 40 && z < (b[1] + 1) * TILE + 40;
      P[k] = x; P[k + 1] = h[j * n + i] - (inX && inZ ? 3 : 1.2); P[k + 2] = z;
      if (i < n - 1 && j < n - 1) { const q = j * n + i; I.push(q, q + n + 1, q + 1, q, q + n, q + n + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    this.apron = new THREE.Mesh(g, apronMaterial(tex));
    this.apron.userData.tex = tex;
    this.scene.add(this.apron);
  }

  unload(u: Unit) {
    const m = this.near.get(u.key);
    if (!m) return;
    this.world.dropTile(u);
    this.scene.remove(m);
    m.geometry.setIndex(null); // shared index must survive
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
    this.near.delete(u.key);
  }
  update(_: Frame) {}
  dispose() {
    for (const m of [...this.near.values(), ...this.far, ...(this.apron ? [this.apron] : [])]) {
      this.scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose();
    }
    this.near.clear(); this.far = [];
  }
}

/** Roads, driveways, walks, kerbs, markings, rail bed. Already cut to the terrain triangles by the pipeline. */
export class DecalLayer implements Layer {
  readonly name = 'roads';
  private mat = decalMaterial();
  private m = new Map<string, THREE.Mesh>();
  constructor(private scene: THREE.Scene) {}

  load(u: Unit) {
    if (u.kind !== 'tile' || !u.buf.idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(u.buf.pos, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(u.buf.col, 4, true));
    g.setIndex(new THREE.BufferAttribute(u.buf.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(TILE * 64, 1000, TILE * 64), TILE * 128);
    const m = new THREE.Mesh(g, this.mat);
    m.position.set(u.ox, u.js.base, u.oz);
    m.scale.set(1 / 128, 1 / 200, 1 / 128);
    m.receiveShadow = true;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false; m.updateMatrix();
    this.m.set(u.key, m);
    this.scene.add(m);
  }
  unload(u: Unit) {
    const m = this.m.get(u.key);
    if (m) { this.scene.remove(m); m.geometry.dispose(); this.m.delete(u.key); }
  }
  update(_: Frame) {}
  dispose() { for (const m of this.m.values()) { this.scene.remove(m); m.geometry.dispose(); } this.m.clear(); this.mat.dispose(); }
}
