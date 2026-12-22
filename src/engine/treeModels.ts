import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U } from './env';
import { rng } from './rng';

/**
 * Unit trees: height 1, crown radius 1 (scaled per tree from lidar height and crown width).
 * aK: x = part (0 wood, 1 foliage card, 2 solid foliage), y = sway, z = shade.
 */
function wood(pts: THREE.Vector3[], r0: number, r1: number, seg: number): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], UV: number[] = [], K: number[] = [], I: number[] = [];
  pts.forEach((p, i) => {
    const t = i / (pts.length - 1), r = r0 + (r1 - r0) * t;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      P.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r); N.push(Math.cos(a), 0.1, Math.sin(a)); UV.push(0, 0); K.push(0, 0, 0.7 + 0.3 * t);
      if (i) { const c = i * seg + s, d = i * seg + ((s + 1) % seg); I.push(c, d - seg, c - seg, c, d, d - seg); }
    }
  });
  return geo(P, N, UV, K, I);
}
function geo(P: number[], N: number[], UV: number[], K: number[], I: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3));
  g.setIndex(I);
  return g;
}
class Cards {
  P: number[] = []; N: number[] = []; T: number[] = []; K: number[] = []; I: number[] = [];
  /** Quad at c spanning a and b, with normals bent outward from o so the crown shades as a volume. */
  add(c: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, o: THREE.Vector3, shade: number, cell: number) {
    const n = c.clone().sub(o).normalize(), s = this.P.length / 3, u0 = cell % 2 ? 0.5 : 0;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = c.clone().addScaledVector(a, x).addScaledVector(b, y);
      this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y * 0.8 + 0.25, n.z); this.T.push(u0 + (x + 1) / 4, (y + 1) / 2); this.K.push(1, 1, shade);
    }
    this.I.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  geometry() { return geo(this.P, this.N, this.T, this.K, this.I); }
}

/** With lod the crown is a dark core and a few large cards, for trees a street or more away. */
function broadleaf(seed: number, cards: number, lod = false): THREE.BufferGeometry {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const lean = (r() - 0.5) * 0.1;
  parts.push(wood([V(0, -0.03, 0), V(lean * 0.4, 0.2, 0), V(lean, 0.5, lean), V(lean * 1.3, 0.78, 0)].slice(0, lod ? 2 : 4), 0.075, lod ? 0.05 : 0.02, lod ? 3 : 6));
  for (let i = 0; i < (lod ? 0 : 9); i++) {
    const a = i * 2.4 + r(), y0 = 0.22 + 0.05 * i, ln = 0.5 + r() * 0.35, up = 0.16 + r() * 0.2;
    const s = V(lean * y0, y0, 0), e = V(Math.cos(a) * ln, y0 + up, Math.sin(a) * ln), mid = s.clone().lerp(e, 0.5).add(V(0, 0.04, 0));
    parts.push(wood([s, mid, e], 0.03, 0.007, 3));
  }
  const c = new Cards(), o = V(0, 0.52, 0);
  for (let i = 0; i < cards; i++) {
    const t = (i + 0.5) / cards, ph = Math.acos(1 - 1.86 * t), th = i * 2.39996 + r() * 0.5;
    const lob = 0.74 + 0.2 * Math.sin(th * 3 + seed) * Math.sin(ph) + r() * 0.12;
    const p = V(Math.sin(ph) * Math.cos(th) * lob, 0.58 + Math.cos(ph) * 0.36 * (0.9 + r() * 0.1), Math.sin(ph) * Math.sin(th) * lob);
    const s = (0.34 + r() * 0.16) * (lod ? 1.55 : 1), a = V(r() - 0.5, (r() - 0.5) * 0.35, r() - 0.5).normalize(), b = a.clone().cross(p.clone().sub(o)).normalize();
    a.multiplyScalar(s); b.multiplyScalar(s); a.y *= 0.45; b.y *= 0.45;
    c.add(p, a, b, o, 0.62 + 0.42 * THREE.MathUtils.clamp((p.y - 0.25) / 0.65, 0, 1), i);
  }
  if (lod) parts.push(core(seed));
  parts.push(c.geometry());
  return mergeGeometries(parts)!;
}

/** Low solid inside a crown so gaps between cards read as deep shade, not sky. */
function core(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.72, 0), p = g.attributes.position, P: number[] = [], N: number[] = [], K: number[] = [], T: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    P.push(x, 0.57 + y * 0.44, z); N.push(x, y * 0.8 + 0.2, z); T.push(x * 0.5 + seed * 0.1, y * 0.5); K.push(2, 1, 0.5 + 0.2 * (y + 0.7));
  }
  return geo(P, N, T, K, [...Array(p.count).keys()]);
}

function conifer(seed: number, layers: number, per: number): THREE.BufferGeometry {
  const r = rng(seed), c = new Cards(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let l = 0; l < layers; l++) {
    const t = l / layers, y = 0.09 + t * 0.86, R = (1 - t) ** 0.85 * 0.98 + 0.05, n = Math.max(3, Math.round(per * (1 - t * 0.55)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + l * 1.1 + r() * 0.3, d = V(Math.cos(a), 0, Math.sin(a)), rr = R * (0.85 + r() * 0.25);
      const droop = -0.055 * (1 - t) - 0.012;
      const p = d.clone().multiplyScalar(rr * 0.52).add(V(0, y + droop * 0.5, 0));
      const out = d.clone().multiplyScalar(rr * 0.52).add(V(0, droop, 0)), side = V(-d.z, 0, d.x).multiplyScalar(rr * 0.5 + 0.06).add(V(0, (r() - 0.5) * 0.03, 0));
      c.add(p, side, out, V(0, y - 0.25, 0), 0.6 + 0.4 * t + r() * 0.08, 2);
      const up = V(0, 0.075 * (1.15 - t), 0);
      if (i % 2 === 0) c.add(d.clone().multiplyScalar(rr * 0.6).add(V(0, y, 0)), side.clone().multiplyScalar(0.9), up, V(0, y - 0.2, 0), 0.62 + 0.38 * t, 2);
    }
  }
  return mergeGeometries([wood([V(0, -0.03, 0), V(0, 0.9, 0)], 0.055, 0.008, 5), c.geometry()])!;
}

/** Left half: leaf cluster / right half: another. G channel holds bare twigs for winter; B holds needles. */
function foliageTexture(aniso: number): THREE.Texture {
  const N = 256, r = rng(5), mk = () => { const c = document.createElement('canvas'); c.width = N; c.height = N / 2; return c; };
  const ch = [mk(), mk(), mk()].map((c) => ({ c, x: c.getContext('2d', { willReadFrequently: true })! }));
  for (const half of [0, 128]) {
    const L = ch[0].x;
    for (let i = 0; i < 210; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 52, x = half + 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, v = 120 + r() * 135;
      L.save(); L.translate(x, y); L.rotate(r() * 6.283); L.fillStyle = `rgb(${v},${v},${v})`; L.beginPath(); L.ellipse(0, 0, 7.5, 3.8, 0, 0, 6.3); L.fill(); L.restore();
    }
    const W = ch[1].x; W.strokeStyle = '#fff'; W.lineCap = 'round';
    const br = (x: number, y: number, a: number, l: number, w: number) => {
      if (l < 6) return;
      const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; W.lineWidth = w; W.beginPath(); W.moveTo(x, y); W.lineTo(x2, y2); W.stroke();
      br(x2, y2, a + 0.35 + r() * 0.3, l * 0.72, w * 0.72); br(x2, y2, a - 0.35 - r() * 0.3, l * 0.72, w * 0.72);
    };
    W.save(); W.beginPath(); W.rect(half, 0, 128, 128); W.clip(); br(half + 64, 126, -1.57, 36, 3.4); W.restore();
    const S = ch[2].x; S.save(); S.beginPath(); S.rect(half, 0, 128, 128); S.clip();
    for (let i = 0; i < 520; i++) {
      const t = r(), y = 6 + t * 118, wv = 6 + t * 54, s = r() > 0.5 ? 1 : -1, x = half + 64 + s * r() * wv, v = 90 + r() * 165;
      S.strokeStyle = `rgb(${v},${v},${v})`; S.lineWidth = 2.6; S.beginPath(); S.moveTo(x, y); S.lineTo(x + s * 9, y - 9 - r() * 6); S.stroke();
    }
    S.restore();
  }
  const d = ch.map((k) => k.x.getImageData(0, 0, N, N / 2).data), out = new Uint8Array(N * (N / 2) * 4);
  for (let y = 0; y < N / 2; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, o = ((N / 2 - 1 - y) * N + x) * 4;
    for (let k = 0; k < 3; k++) out[o + k] = d[k][i + 3] > 100 ? Math.max(40, d[k][i]) : 0;
    out[o + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, N / 2, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

function treeMaterial(tex: THREE.Texture, conif: boolean): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uF: { value: tex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aK; attribute vec3 aTint; uniform float uTime; varying vec3 vK, vTint, vW; varying vec2 vF;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vK = aK; vF = uv; vTint = aTint;
        vec4 ip = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vW = ip.xyz;
        float sw = aK.y * max(position.y, 0.0) * 0.012;
        transformed.x += sin(uTime * 1.3 + ip.x * 0.3 + position.y * 4.0) * sw; transformed.z += cos(uTime * 1.1 + ip.z * 0.3) * sw;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef FLIP_SIDED\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uF, uNoise; uniform float uSnow, uNight; varying vec3 vK, vTint, vW; varying vec2 vF;`)
      .replace('#include <map_fragment>', `
        vec3 g; float wood = step(vK.x, 0.5);
        if (vK.x < 0.5) g = vec3(0.105, 0.082, 0.062) * vK.z;
        else {
          vec3 f = texture2D(uF, vF).rgb;
          float a = ${conif ? 'f.b' : 'mix(f.r, f.g, uSnow)'};
          if (vK.x > 1.5) { if (uSnow > 0.5) discard; a = 0.3 + 0.4 * texture2D(uNoise, vF + vW.xz * 0.05).b; }
          else if (a < mix(0.2, ${conif ? '0.14' : 'mix(0.16, 0.07, uSnow)'}, smoothstep(30.0, 140.0, length(vW - cameraPosition)))) discard;
          vec3 leaf = vTint * (0.5 + 0.75 * a) * vK.z;
          ${conif ? `g = mix(leaf, vec3(0.78, 0.81, 0.86), uSnow * smoothstep(0.45, 0.75, texture2D(uNoise, vW.xz * 0.3 + vW.y * 0.21).g + vK.z * 0.12) * 0.8);` : `g = mix(leaf, vec3(0.13, 0.108, 0.09), uSnow);`}
        }
        diffuseColor.rgb = g;
        lit = g * (1.0 - wood) * (1.0 - uNight)${conif ? '' : ' * (1.0 - uSnow)'};`)
      // Sunlight scattered through leaves, so shaded sides stay green instead of black.
      .replace('void main() {', 'vec3 lit;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit * vec3(0.62, 0.66, 0.42);')
      // Two-sided cards keep their outward normal; flipping would blacken half the crown.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `tree-${conif}`;
  return m;
}

export interface TreeSet { geo: THREE.BufferGeometry; mat: THREE.Material; depth?: THREE.Material }
export function makeTrees(aniso: number): { full: TreeSet[]; mid: TreeSet[]; tex: THREE.Texture } {
  const tex = foliageTexture(aniso);
  const lb = treeMaterial(tex, false), lc = treeMaterial(tex, true);
  const depth = (channel: string) => {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    d.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uF: { value: tex } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aK; varying vec3 vK; varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vF = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uF; uniform float uSnow; varying vec3 vK; varying vec2 vF;')
        .replace('#include <map_fragment>', `if (vK.x > 1.5) { if (uSnow > 0.5) discard; } else if (vK.x > 0.5) { vec3 f = texture2D(uF, vF).rgb; if (${channel} < 0.2) discard; }`);
    };
    d.customProgramCacheKey = () => 'tree-depth-' + channel;
    return d;
  };
  const db = depth('mix(f.r, f.g, uSnow)'), dc = depth('f.b');
  return {
    tex,
    full: [
      { geo: broadleaf(3, 92), mat: lb, depth: db }, { geo: broadleaf(11, 92), mat: lb, depth: db }, { geo: conifer(7, 12, 9), mat: lc, depth: dc },
    ],
    mid: [{ geo: broadleaf(21, 20, true), mat: lb, depth: db }, { geo: broadleaf(33, 20, true), mat: lb, depth: db }, { geo: conifer(9, 6, 5), mat: lc, depth: dc }],
  };
}
