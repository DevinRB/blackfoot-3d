import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U } from './env';
import { rng } from './rng';

/**
 * Unit trees: height 1, crown radius 1 (scaled per tree from lidar height and crown width).
 * 5 Southeast Idaho species:
 *   0: Cottonwood / mature shade broadleaf (high canopy clearance, pale furrowed bark, airy crown)
 *   1: Columnar / Lombardy poplar (tall narrow upright windbreak)
 *   2: Blue / Engelmann spruce (tiered pyramidal evergreen)
 *   3: Rocky Mountain juniper (compact irregular evergreen)
 *   4: Small ornamental / crabapple / maple (open vase branching, slender trunk)
 * aK: x = part (0 wood, 1 foliage card, 2 solid core), y = sway, z = shade.
 */
function wood(pts: THREE.Vector3[], r0: number, r1: number, seg: number): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], UV: number[] = [], K: number[] = [], I: number[] = [];
  pts.forEach((p, i) => {
    const t = i / (pts.length - 1), r = r0 + (r1 - r0) * t;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      P.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
      N.push(Math.cos(a), 0.12, Math.sin(a));
      UV.push(0, 0);
      K.push(0, 0, 0.78 + 0.24 * t);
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
      this.P.push(p.x, p.y, p.z);
      this.N.push(n.x, n.y * 0.78 + 0.30, n.z);
      this.T.push(u0 + (x + 1) / 4, (y + 1) / 2);
      this.K.push(1, 1, shade);
    }
    this.I.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  geometry() { return geo(this.P, this.N, this.T, this.K, this.I); }
}

/** 0: Mature Cottonwood / Shade Tree — high open trunk + spreading limbs so houses stay visible underneath. */
function cottonwood(seed: number, cards: number, lod = false): THREE.BufferGeometry {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const lean = (r() - 0.5) * 0.08;
  parts.push(wood(
    [V(0, -0.03, 0), V(lean * 0.5, 0.24, 0), V(lean, 0.46, lean * 0.5), V(lean * 1.1, 0.68, 0)].slice(0, lod ? 2 : 4),
    0.072, lod ? 0.042 : 0.018, lod ? 3 : 5,
  ));
  if (!lod) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + r() * 0.55, y0 = 0.36 + 0.05 * i, ln = 0.46 + r() * 0.32, up = 0.20 + r() * 0.16;
      const s = V(lean * y0, y0, 0), e = V(Math.cos(a) * ln, y0 + up, Math.sin(a) * ln);
      parts.push(wood([s, s.clone().lerp(e, 0.5).add(V(0, 0.05, 0)), e], 0.028, 0.008, 3));
    }
  }
  const c = new Cards(), o = V(0, 0.62, 0);
  for (let i = 0; i < cards; i++) {
    const t = (i + 0.5) / cards, ph = Math.acos(1 - 1.68 * t), th = i * 2.39996 + r() * 0.55;
    const lob = 0.72 + 0.22 * Math.sin(th * 3 + seed) * Math.sin(ph) + r() * 0.12;
    // Higher crown center (0.68) and shallower lower skirt so trunks & houses show clearly beneath.
    const y = 0.68 + Math.cos(ph) * 0.30 * (0.9 + r() * 0.1);
    const p = V(Math.sin(ph) * Math.cos(th) * lob, Math.max(0.38, y), Math.sin(ph) * Math.sin(th) * lob);
    const s = (0.28 + r() * 0.12) * (lod ? 1.55 : 1);
    const a = V(r() - 0.5, (r() - 0.5) * 0.35, r() - 0.5).normalize(), b = a.clone().cross(p.clone().sub(o)).normalize();
    a.multiplyScalar(s); b.multiplyScalar(s); a.y *= 0.52; b.y *= 0.52;
    c.add(p, a, b, o, 0.66 + 0.38 * THREE.MathUtils.clamp((p.y - 0.38) / 0.58, 0, 1), i);
  }
  parts.push(c.geometry());
  return mergeGeometries(parts)!;
}

/** 1: Columnar / Lombardy Poplar — tall narrow vertical silhouette common in Southeast Idaho windbreaks. */
function poplar(seed: number, cards: number, lod = false): THREE.BufferGeometry {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  parts.push(wood([V(0, -0.03, 0), V(0, 0.85, 0)], 0.052, 0.012, lod ? 3 : 5));
  const c = new Cards(), o = V(0, 0.54, 0);
  for (let i = 0; i < cards; i++) {
    const t = (i + 0.5) / cards, y = 0.18 + t * 0.80, th = i * 2.39996 + r() * 0.4;
    const env = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const rr = (0.35 + 0.52 * env) * (0.82 + r() * 0.25);
    const p = V(Math.cos(th) * rr, y, Math.sin(th) * rr);
    const s = (0.22 + 0.12 * env) * (lod ? 1.5 : 1);
    const up = V((r() - 0.5) * 0.35, 0.42, (r() - 0.5) * 0.35).multiplyScalar(s * 1.15);
    const side = V(-Math.sin(th), (r() - 0.5) * 0.15, Math.cos(th)).multiplyScalar(s * 1.1);
    c.add(p, side, up, o, 0.64 + 0.40 * t, i);
  }
  parts.push(c.geometry());
  return mergeGeometries(parts)!;
}

/** 2: Blue / Engelmann Spruce — crisp tiered pyramidal boughs, lighter triangle count than baseline. */
function spruce(seed: number, layers: number, per: number, lod = false): THREE.BufferGeometry {
  const r = rng(seed), c = new Cards(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let l = 0; l < layers; l++) {
    const t = l / layers, y = 0.11 + t * 0.85, R = Math.pow(1 - t, 0.88) * 0.96 + 0.06;
    const n = Math.max(3, Math.round(per * (1 - t * 0.52)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + l * 1.15 + r() * 0.28, d = V(Math.cos(a), 0, Math.sin(a));
      const rr = R * (0.85 + r() * 0.24), droop = -0.05 * (1 - t) - 0.012;
      const p = d.clone().multiplyScalar(rr * 0.52).add(V(0, y + droop * 0.5, 0));
      const out = d.clone().multiplyScalar(rr * 0.54).add(V(0, droop, 0));
      const side = V(-d.z, 0, d.x).multiplyScalar(rr * (lod ? 0.62 : 0.52) + 0.06).add(V(0, (r() - 0.5) * 0.025, 0));
      c.add(p, side, out, V(0, y - 0.22, 0), 0.64 + 0.38 * t + r() * 0.06, 0);
    }
  }
  return mergeGeometries([wood([V(0, -0.03, 0), V(0, 0.9, 0)], 0.052, 0.008, lod ? 3 : 4), c.geometry()])!;
}

/** 3: Rocky Mountain Juniper / Evergreen Shrub-Tree — compact dusty upright/teardrop evergreen. */
function juniper(seed: number, cards: number, lod = false): THREE.BufferGeometry {
  const r = rng(seed), c = new Cards(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const o = V(0, 0.45, 0);
  for (let i = 0; i < cards; i++) {
    const t = (i + 0.5) / cards, y = 0.08 + t * 0.86, th = i * 2.39996 + r() * 0.45;
    const env = Math.pow(1 - t, 0.65) * (0.65 + 0.35 * Math.sin(t * Math.PI));
    const rr = (0.20 + 0.68 * env) * (0.8 + r() * 0.3);
    const p = V(Math.cos(th) * rr, y, Math.sin(th) * rr);
    const s = (0.24 + 0.14 * env) * (lod ? 1.45 : 1);
    const up = V((r() - 0.5) * 0.35, 0.48, (r() - 0.5) * 0.35).multiplyScalar(s * 1.05);
    const side = V(-Math.sin(th), (r() - 0.5) * 0.15, Math.cos(th)).multiplyScalar(s * 1.05);
    c.add(p, side, up, o, 0.62 + 0.40 * t, 1);
  }
  return mergeGeometries([wood([V(0, -0.03, 0), V(0, 0.72, 0)], 0.048, 0.012, 3), c.geometry()])!;
}

/** 4: Small Ornamental / Crabapple / Maple — slender open vase trunk & fresh compact rounded crown. */
function ornamental(seed: number, cards: number, lod = false): THREE.BufferGeometry {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  parts.push(wood([V(0, -0.03, 0), V(0.01, 0.30, 0), V(0.02, 0.52, 0)].slice(0, lod ? 2 : 3), 0.056, 0.022, lod ? 3 : 5));
  if (!lod) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + r() * 0.5, s = V(0, 0.30, 0);
      const e = V(Math.cos(a) * 0.44, 0.62 + r() * 0.1, Math.sin(a) * 0.44);
      parts.push(wood([s, e], 0.022, 0.008, 3));
    }
  }
  const c = new Cards(), o = V(0, 0.58, 0);
  for (let i = 0; i < cards; i++) {
    const t = (i + 0.5) / cards, ph = Math.acos(1 - 1.62 * t), th = i * 2.39996 + r() * 0.5;
    const lob = 0.76 + 0.16 * Math.sin(th * 2 + seed) + r() * 0.1;
    const p = V(Math.sin(ph) * Math.cos(th) * lob, Math.max(0.32, 0.64 + Math.cos(ph) * 0.30), Math.sin(ph) * Math.sin(th) * lob);
    const s = (0.26 + r() * 0.10) * (lod ? 1.5 : 1);
    const a = V(r() - 0.5, (r() - 0.5) * 0.35, r() - 0.5).normalize(), b = a.clone().cross(p.clone().sub(o)).normalize();
    a.multiplyScalar(s); b.multiplyScalar(s); a.y *= 0.55; b.y *= 0.55;
    c.add(p, a, b, o, 0.68 + 0.36 * THREE.MathUtils.clamp((p.y - 0.32) / 0.62, 0, 1), i);
  }
  parts.push(c.geometry());
  return mergeGeometries(parts)!;
}

/** 512x256 foliage atlas: R = crisp airy leaf cluster (finer small leaves), G = winter twigs, B = evergreen needle sprays. */
function foliageTexture(aniso: number): THREE.Texture {
  const N = 512, H = 256, r = rng(19);
  const mk = () => { const c = document.createElement('canvas'); c.width = N; c.height = H; return c; };
  const ch = [mk(), mk(), mk()].map((c) => ({ c, x: c.getContext('2d', { willReadFrequently: true })! }));
  for (const half of [0, 256]) {
    // R: airy clusters of small crisp stylized leaves with natural interior sky gaps
    const L = ch[0].x;
    for (let cl = 0; cl < 9; cl++) {
      const ca = (cl / 9) * Math.PI * 2 + r() * 0.5, cd = cl === 0 ? 0 : 28 + r() * 58;
      const cx = half + 128 + Math.cos(ca) * cd, cy = 128 + Math.sin(ca) * cd;
      for (let i = 0; i < 42; i++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * 34;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        if (Math.hypot(x - (half + 128), y - 128) > 112) continue;
        const v = 135 + r() * 120;
        L.save(); L.translate(x, y); L.rotate(r() * 6.283);
        L.fillStyle = `rgb(${v},${v},${v})`;
        L.beginPath(); L.ellipse(0, 0, 6.2 + r() * 2.5, 3.2 + r() * 1.4, 0, 0, 6.3); L.fill();
        L.restore();
      }
    }
    // G: fine winter twigs
    const W = ch[1].x; W.strokeStyle = '#fff'; W.lineCap = 'round';
    const br = (x: number, y: number, a: number, l: number, w: number) => {
      if (l < 10) return;
      const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
      W.lineWidth = w; W.beginPath(); W.moveTo(x, y); W.lineTo(x2, y2); W.stroke();
      br(x2, y2, a + 0.34 + r() * 0.28, l * 0.72, w * 0.72);
      br(x2, y2, a - 0.34 - r() * 0.28, l * 0.72, w * 0.72);
    };
    W.save(); W.beginPath(); W.rect(half, 0, 256, 256); W.clip(); br(half + 128, 250, -1.57, 72, 5.5); W.restore();
    // B: feathery spruce / juniper needle sprays
    const S = ch[2].x; S.save(); S.beginPath(); S.rect(half, 0, 256, 256); S.clip();
    for (let i = 0; i < 820; i++) {
      const t = r(), y = 12 + t * 234, wv = 12 + t * 108, s = r() > 0.5 ? 1 : -1;
      const x = half + 128 + s * r() * wv, v = 110 + r() * 145;
      S.strokeStyle = `rgb(${v},${v},${v})`; S.lineWidth = 3.2;
      S.beginPath(); S.moveTo(x, y); S.lineTo(x + s * (12 + r() * 6), y - 14 - r() * 10); S.stroke();
    }
    S.restore();
  }
  const d = ch.map((k) => k.x.getImageData(0, 0, N, H).data), out = new Uint8Array(N * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, o = ((H - 1 - y) * N + x) * 4;
    for (let k = 0; k < 3; k++) out[o + k] = d[k][i + 3] > 95 ? Math.max(45, d[k][i]) : 0;
    out[o + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, H, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

function treeMaterial(tex: THREE.Texture, conif: boolean, barkHex: string): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const bark = new THREE.Color(barkHex);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uF: { value: tex }, uBark: { value: bark } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aK; attribute vec3 aTint; uniform float uTime; varying vec3 vK, vTint, vW; varying vec2 vF;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vK = aK; vF = uv; vTint = aTint;
        vec4 ip = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vW = ip.xyz;
        float sw = aK.y * max(position.y, 0.0) * 0.011;
        transformed.x += sin(uTime * 1.2 + ip.x * 0.3 + position.y * 4.0) * sw; transformed.z += cos(uTime * 1.0 + ip.z * 0.3) * sw;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef FLIP_SIDED\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uF, uNoise; uniform vec3 uBark; uniform float uSnow, uNight; varying vec3 vK, vTint, vW; varying vec2 vF;`)
      .replace('#include <map_fragment>', `
        vec3 g; float wood = step(vK.x, 0.5);
        if (vK.x < 0.5) {
          float furrow = 0.84 + 0.32 * texture2D(uNoise, vec2(vW.x + vW.z, vW.y * 0.35) * 1.4).g;
          g = uBark * vK.z * furrow;
        } else {
          vec3 f = texture2D(uF, vF).rgb;
          float a = ${conif ? 'f.b' : 'mix(f.r, f.g, uSnow)'};
          if (a < mix(0.24, ${conif ? '0.15' : 'mix(0.18, 0.08, uSnow)'}, smoothstep(32.0, 150.0, length(vW - cameraPosition)))) discard;
          vec3 leaf = vTint * (0.58 + 0.65 * a) * vK.z;
          ${conif
            ? `g = mix(leaf, vec3(0.80, 0.84, 0.88), uSnow * smoothstep(0.45, 0.75, texture2D(uNoise, vW.xz * 0.3 + vW.y * 0.21).g + vK.z * 0.12) * 0.8);`
            : `g = mix(leaf, uBark * 0.68, uSnow);`}
        }
        diffuseColor.rgb = g;
        lit = g * (1.0 - wood) * (1.0 - uNight * 0.82)${conif ? '' : ' * (1.0 - uSnow)'};`)
      .replace('void main() {', 'vec3 lit;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit * vec3(0.46, 0.52, 0.34);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `tree-${conif}-${barkHex}`;
  return m;
}

export interface TreeSet { geo: THREE.BufferGeometry; mat: THREE.Material; depth?: THREE.Material }
export const SPECIES_COUNT = 5;

export function makeTrees(aniso: number): { full: TreeSet[]; mid: TreeSet[]; tex: THREE.Texture } {
  const tex = foliageTexture(aniso);
  const matCottonwood = treeMaterial(tex, false, '#8e867c');
  const matPoplar = treeMaterial(tex, false, '#857d72');
  const matSpruce = treeMaterial(tex, true, '#5c4c40');
  const matJuniper = treeMaterial(tex, true, '#69594b');
  const matOrnamental = treeMaterial(tex, false, '#6d5c4d');

  const depth = (channel: string) => {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    d.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uF: { value: tex } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aK; varying vec3 vK; varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vF = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uF; uniform float uSnow; varying vec3 vK; varying vec2 vF;')
        .replace('#include <map_fragment>', `if (vK.x > 0.5) { vec3 f = texture2D(uF, vF).rgb; if (${channel} < 0.24) discard; }`);
    };
    d.customProgramCacheKey = () => 'tree-depth-' + channel;
    return d;
  };
  const db = depth('mix(f.r, f.g, uSnow)'), dc = depth('f.b');

  // 5 species: [0 cottonwood, 1 poplar, 2 spruce, 3 juniper, 4 ornamental]
  // Much lighter triangle counts (~45-55% cheaper than baseline) so trees never starve the 500k budget.
  return {
    tex,
    full: [
      { geo: cottonwood(3, 44), mat: matCottonwood, depth: db },
      { geo: poplar(11, 30), mat: matPoplar, depth: db },
      { geo: spruce(7, 8, 6), mat: matSpruce, depth: dc },
      { geo: juniper(17, 26), mat: matJuniper, depth: dc },
      { geo: ornamental(29, 28), mat: matOrnamental, depth: db },
    ],
    mid: [
      { geo: cottonwood(21, 12, true), mat: matCottonwood, depth: db },
      { geo: poplar(33, 12, true), mat: matPoplar, depth: db },
      { geo: spruce(9, 5, 4, true), mat: matSpruce, depth: dc },
      { geo: juniper(41, 10, true), mat: matJuniper, depth: dc },
      { geo: ornamental(53, 12, true), mat: matOrnamental, depth: db },
    ],
  };
}
