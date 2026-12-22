import * as THREE from 'three';
import { NX, REGION, TILE, X0, X1, Z0, Z1 } from '../config';
import { U } from './env';
import { UV_SCALE } from './mesher';
import { REPEAT } from './surfaces';

type Patch = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, any> }) => void;

/** MeshLambertMaterial plus GLSL edits. Lambert keeps phones fast and still gives shadows and fog. */
function lambert(key: string, params: THREE.MeshLambertMaterialParameters, patch: Patch): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial(params);
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); patch(s as any); };
  m.customProgramCacheKey = () => key;
  return m;
}
const V = (s: any, a: string, b: string) => { s.vertexShader = s.vertexShader.replace(a, b); };
const Fr = (s: any, a: string, b: string) => { s.fragmentShader = s.fragmentShader.replace(a, b); };

const WORLD_V = `#include <common>\nvarying vec3 vW;`;
const WORLD_P = `#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;`;
const NOISE = `
uniform sampler2D uNoise; uniform float uSnow; uniform float uNight; uniform vec3 uSky, uHorizon, uSun; varying vec3 vW;
vec4 nz(vec2 p){ return texture2D(uNoise, p); }`;

/** Snow cover for ground. Leaves bare patches and thins on roads. */
const SNOW = `
float snowAt(vec2 p, float amt){ float n = nz(p * 0.021).r * 0.55 + nz(p * 0.13).g * 0.45; return smoothstep(0.62 - amt * 0.45, 0.74 - amt * 0.3, n + 0.12) * uSnow; }`;

/** Aerial greens are cold and hazy, and cast shadows leave dark teal stains. Pull both towards sunlit grass. */
const LAWN = `
vec3 lawn(vec3 g, float near){
  float l = dot(g, vec3(0.3, 0.6, 0.1));
  float k = smoothstep(-0.004, 0.035, g.g - max(g.r, g.b));
  float stain = smoothstep(0.0, 0.02, max(g.g, g.b) - g.r) * (1.0 - smoothstep(0.05, 0.12, l));
  k = max(k, stain * near);
  float l2 = mix(l, max(l, 0.055 + l * 0.35), near);
  return mix(g, l2 * vec3(0.98, 1.2, 0.50) * 1.12, k * 0.75);
}`;

/** Photo ground colour with close-range detail: grass blades where it is green, grit where it is not. */
export function groundMaterial(map: THREE.Texture, ox: number, oz: number, sx: number, sz: number, far: boolean): THREE.MeshLambertMaterial {
  const m = lambert(far ? 'ground-far' : 'ground', { color: 0xffffff }, (s) => {
    s.uniforms.uG = { value: map };
    s.uniforms.uB = { value: new THREE.Vector4(ox, oz, 1 / sx, 1 / sz) };
    V(s, '#include <common>', WORLD_V + (far ? `
      attribute float aTile; uniform sampler2D uMask;
      bool hid(){ int i = int(aTile + 0.5); return texelFetch(uMask, ivec2(i % ${NX}, i / ${NX}), 0).r > 0.5; }` : ''));
    V(s, '#include <begin_vertex>', WORLD_P);
    if (far) V(s, '#include <project_vertex>', '#include <project_vertex>\nif (hid()) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
    Fr(s, '#include <common>', `#include <common>\nuniform sampler2D uG; uniform vec4 uB;` + NOISE + SNOW + LAWN);
    Fr(s, '#include <map_fragment>', `
      vec2 guv = (vW.xz - uB.xy) * uB.zw;
      vec3 g = texture2D(uG, guv).rgb;
      float dist = length(vW - cameraPosition);
      float green = smoothstep(-0.004, 0.035, g.g - max(g.r, g.b));
      g = lawn(g, ${far ? '0.0' : '1.0'});
      ${far ? '' : `
      vec4 n1 = nz(vW.xz * 0.9), n2 = nz(vW.xz * 0.17), n3 = nz(vW.xz * 0.043);
      float nearK = 1.0 - smoothstep(12.0, 70.0, dist);
      float blade = mix(1.0, 0.62 + n1.a * 0.85, nearK);
      float grit = mix(1.0, 0.8 + n1.b * 0.4, nearK);
      float broad = 0.86 + 0.28 * (n2.g * 0.6 + n3.r * 0.4);
      g *= mix(grit, blade, green) * broad;
      g = mix(g, g * vec3(1.12, 1.05, 0.72), green * 0.3 * smoothstep(0.45, 0.7, n3.g));`}
      float sn = snowAt(vW.xz, 1.0);
      g = mix(g, g * vec3(1.05, 0.92, 0.72) * 0.9, uSnow * 0.6);
      g = mix(g, vec3(0.80, 0.83, 0.88) * (0.93 + 0.1 * nz(vW.xz * 0.31).g), sn);
      diffuseColor.rgb = g;`);
  });
  return m;
}

/** Roads, walks, driveways, markings. Colour comes from vertices; class id is in alpha. */
export function decalMaterial(): THREE.MeshLambertMaterial {
  const m = lambert('decal', { color: 0xffffff }, (s) => {
    // three.js falls back to flat shading when a mesh has no normals, which blackens kerb faces.
    s.vertexShader = '#undef FLAT_SHADED\n' + s.vertexShader; s.fragmentShader = '#undef FLAT_SHADED\n' + s.fragmentShader;
    V(s, '#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    V(s, '#include <common>', WORLD_V + `attribute vec4 aCol; varying vec3 vCol; flat varying float vCls;`);
    V(s, '#include <begin_vertex>', WORLD_P + `\nvCol = pow(aCol.rgb, vec3(2.2)); vCls = floor(aCol.a * 255.0 + 0.5);`);
    Fr(s, '#include <common>', `#include <common>\nvarying vec3 vCol; flat varying float vCls;` + NOISE + SNOW);
    Fr(s, '#include <map_fragment>', `
      vec3 g = vCol; float dist = length(vW - cameraPosition);
      float nearK = 1.0 - smoothstep(10.0, 60.0, dist);
      vec4 n1 = nz(vW.xz * 1.3), n2 = nz(vW.xz * 0.11), n3 = nz(vW.xz * 0.031);
      float sn = 0.55;
      if (vCls == 4.0 || vCls == 3.0 || vCls == 1.0 || vCls == 11.0) {
        g *= mix(1.0, 0.8 + 0.4 * n1.b, nearK) * (0.86 + 0.28 * n2.g);
        g = mix(vec3(dot(g, vec3(0.3, 0.55, 0.15))), g, 0.3) * 0.70;   // aerial photos show asphalt too bright and pink
        float cr = abs(nz(vW.xz * 0.013 + 0.37).g - 0.5 + (nz(vW.xz * 0.21).g - 0.5) * 0.035);   // sealed cracks
        g *= mix(1.0, 0.76, (1.0 - smoothstep(0.002, 0.006, cr)) * smoothstep(0.48, 0.54, nz(vW.zx * 0.029).g) * (1.0 - smoothstep(14.0, 60.0, dist)));
        sn = vCls == 4.0 ? 0.18 : 0.4;
      } else if (vCls == 5.0 || vCls == 2.0 || vCls == 12.0) {
        g *= mix(1.0, 0.88 + 0.24 * n1.b, nearK) * (0.92 + 0.16 * n2.g);
        if (vCls == 12.0) g = mix(g * 0.9, vec3(0.20), smoothstep(60.0, 260.0, dist) * 0.7);
        sn = 0.5;
      } else if (vCls == 7.0) { g *= mix(0.95, 0.55 + 0.9 * n1.b, nearK); sn = 0.6; }
      else if (vCls == 9.0) { g = mix(g, uSky * 0.35, 0.35) * (0.8 + 0.4 * nz(vW.xz * 0.2 + vec2(0.0)).g); sn = 0.0; }
      else if (vCls == 6.0) { g *= 0.82 + 0.3 * n2.g - 0.35 * nearK * smoothstep(0.5, 0.75, n1.g); sn = 0.12; }
      else { g *= mix(1.0, 0.75 + 0.5 * n1.b, nearK) * (0.85 + 0.3 * n2.g); sn = 0.8; }
      g = mix(g, vec3(0.78, 0.81, 0.86), snowAt(vW.xz, sn) * (0.35 + sn * 0.65));
      diffuseColor.rgb = g;`);
  });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -6;
  return m;
}

/** Buildings: int16 positions, vertex colour, texture-array layer in colour alpha. */
export function buildingMaterial(alphaTest = 0): THREE.MeshLambertMaterial {
  const m = lambert(alphaTest ? 'fence' : 'bld', { color: 0xffffff, side: alphaTest ? THREE.DoubleSide : THREE.FrontSide }, (s) => {
    V(s, '#include <common>', WORLD_V + `
      attribute vec4 aCol; attribute vec2 aUv; attribute float aB; uniform float uPick;
      varying vec3 vCol; varying vec2 vT; flat varying int vL; flat varying float vLit; varying float vNy; flat varying float vSel;
      const float REP[${REPEAT.length}] = float[${REPEAT.length}](${REPEAT.map((r) => (r ? (1 / r).toFixed(5) : '1.0')).join(',')});`);
    V(s, '#include <begin_vertex>', WORLD_P + `
      vCol = pow(aCol.rgb, vec3(2.2)); vL = int(aCol.a * 255.0 + 0.5); vT = aUv / ${UV_SCALE}.0 * REP[vL]; vLit = mod(floor(aCol.b * 255.0 + 0.5), 2.0); vNy = normal.y;
      vSel = uPick >= 0.0 && abs(aB - uPick) < 0.5 ? 1.0 : 0.0;`);
    Fr(s, '#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uArray;
      varying vec3 vCol; varying vec2 vT; flat varying int vL; flat varying float vLit; varying float vNy; flat varying float vSel;` + NOISE);
    Fr(s, '#include <map_fragment>', `
      vec4 t = texture(uArray, vec3(vT, float(vL)));
      ${alphaTest ? `if (vL == 15 && t.a < 0.35) discard; if (vL == 15) t.rgb /= max(t.a, 0.3);` : ''}
      vec3 g = t.rgb * vCol;
      bool pane = vL == 6 || vL == 7 || vL == 11 || vL == 14;
      float glassK = pane ? 1.0 - t.a : 0.0;
      if (vNy > 0.3) {
        g *= 0.84 + 0.32 * nz(vW.xz * 0.12).g;
        float sn = smoothstep(0.30, 0.42, nz(vW.xz * 0.06).r + 0.05) * uSnow * smoothstep(0.3, 0.6, vNy);
        g = mix(g, vec3(0.82, 0.85, 0.90), sn);
      }
      if (glassK > 0.0) {
        vec3 vd = normalize(vW - cameraPosition);
        vec3 wn = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 rf = reflect(vd, wn);
        float fr = 0.18 + 0.55 * pow(1.0 - abs(dot(vd, wn)), 3.0);
        g = mix(g, g * 0.6 + mix(uHorizon, uSky, clamp(rf.y * 1.4, 0.0, 1.0)) * fr, glassK);
      }
      diffuseColor.rgb = mix(g, vec3(0.20, 0.054, 0.069), vSel * 0.55);`);
    Fr(s, '#include <emissivemap_fragment>', `
      if (glassK > 0.0 && uNight > 0.02) {
        totalEmissiveRadiance += vec3(1.0, 0.68, 0.34) * vLit * glassK * uNight * 0.85;
      }`);
  });
  return m;
}

/** Simplified far buildings; hides itself wherever the near tile is loaded. */
export function farBuildingMaterial(): THREE.MeshLambertMaterial {
  return lambert('far-bld', { color: 0xffffff }, (s) => {
    V(s, '#include <common>', WORLD_V + `
      attribute vec4 aCol; attribute float aTile; uniform sampler2D uMask; varying vec3 vCol; varying float vNy;`);
    V(s, '#include <begin_vertex>', WORLD_P + `\nvCol = pow(aCol.rgb, vec3(2.2)); vNy = normal.y;`);
    V(s, '#include <project_vertex>', `#include <project_vertex>
      { int i = int(aTile + 0.5); if (texelFetch(uMask, ivec2(i % ${NX}, i / ${NX}), 0).r > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
    Fr(s, '#include <common>', `#include <common>\nvarying vec3 vCol; varying float vNy;` + NOISE);
    Fr(s, '#include <map_fragment>', `
      vec3 g = vCol;
      g = mix(g, vec3(0.80, 0.83, 0.88), uSnow * smoothstep(0.3, 0.6, vNy) * 0.92);
      diffuseColor.rgb = g;`);
    Fr(s, '#include <emissivemap_fragment>', `
      if (uNight > 0.05 && vNy < 0.2) {
        vec3 c = floor(vec3(vW.x * 0.35, vW.y * 0.42, vW.z * 0.35));
        float on = step(0.8, fract(sin(dot(c, vec3(12.99, 39.3, 78.23))) * 43758.5));
        totalEmissiveRadiance += vec3(1.0, 0.68, 0.34) * on * uNight * 0.55;
      }`);
  });
}

export function waterMaterial(): THREE.MeshLambertMaterial {
  return lambert('water', { color: 0xffffff }, (s) => {
    V(s, '#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    V(s, '#include <common>', WORLD_V);
    V(s, '#include <begin_vertex>', WORLD_P);
    Fr(s, '#include <common>', `#include <common>\nuniform float uTime;` + NOISE);
    Fr(s, '#include <map_fragment>', `
      vec2 p = vW.xz; float d = length(vW - cameraPosition);
      vec2 a = nz(p * 0.021 + uTime * vec2(0.006, 0.004)).rg, b = nz(p * 0.083 - uTime * vec2(0.011, 0.007)).gb;
      float k = 1.0 / (1.0 + d * 0.006);
      vec3 n = normalize(vec3((a.x + b.x - 1.0) * 0.5 * k, 1.0, (a.y + b.y - 1.0) * 0.5 * k));
      vec3 vd = normalize(vW - cameraPosition), r = reflect(vd, n);
      float fr = 0.05 + 0.95 * pow(1.0 - max(dot(-vd, n), 0.0), 5.0);
      vec3 deep = vec3(0.028, 0.062, 0.064) * (0.8 + 0.5 * a.x);
      vec3 sky = mix(uHorizon, uSky, clamp(pow(max(r.y, 0.0), 0.5), 0.0, 1.0)) * 0.85;
      vec3 c = mix(deep, sky, clamp(fr + 0.06, 0.0, 1.0));
      c += (1.0 - uNight) * vec3(1.0, 0.9, 0.7) * pow(max(dot(r, uSun), 0.0), 240.0) * 1.6;
      float ice = uSnow * smoothstep(0.40, 0.62, nz(p * 0.009).r + 0.05);
      c = mix(c, vec3(0.62, 0.68, 0.74), ice * 0.8);
      diffuseColor.rgb = vec3(0.0); totalWater = c;`);
    Fr(s, 'void main() {', 'vec3 totalWater;\nvoid main() {');
    Fr(s, '#include <opaque_fragment>', 'outgoingLight = totalWater;\n#include <opaque_fragment>');
  });
}

/** Land outside the detailed area. */
export function apronMaterial(map: THREE.Texture): THREE.MeshLambertMaterial {
  const r = REGION.apron;
  return lambert('apron', { color: 0xffffff }, (s) => {
    s.uniforms.uG = { value: map };
    V(s, '#include <common>', WORLD_V);
    V(s, '#include <begin_vertex>', WORLD_P);
    Fr(s, '#include <common>', `#include <common>\nuniform sampler2D uG;` + NOISE + LAWN);
    Fr(s, '#include <map_fragment>', `
      if (vW.x > ${X0 + 5}.0 && vW.x < ${X1 - 5}.0 && vW.z > ${Z0 + 5}.0 && vW.z < ${Z1 - 5}.0) discard;
      vec3 g = lawn(texture2D(uG, (vW.xz + ${r}.0) / ${2 * r}.0).rgb, 0.0);
      diffuseColor.rgb = mix(g, vec3(0.78, 0.81, 0.86), uSnow * 0.8);`);
  });
}

export const tileIndex = (ix: number, iz: number) => (iz - REGION.tileMin[1]) * NX + ix - REGION.tileMin[0];
export const tileOfChunk = (cx: number, cz: number, ti: number) => {
  const n = REGION.chunkTiles;
  return (cz * n + Math.floor(ti / n)) * NX + cx * n + (ti % n);
};
export { TILE };
