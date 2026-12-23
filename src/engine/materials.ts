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

/** Aerial greens are cold and hazy, and cast shadows leave dark teal stains. Pull both towards sunlit Idaho grass. */
const LAWN = `
vec3 lawn(vec3 g, float near){
  float l = dot(g, vec3(0.3, 0.6, 0.1));
  float k = smoothstep(-0.004, 0.032, g.g - max(g.r, g.b));
  float stain = smoothstep(0.0, 0.022, max(g.g, g.b) - g.r) * (1.0 - smoothstep(0.05, 0.13, l));
  k = max(k, stain * near);
  float l2 = mix(l, max(l, 0.075 + l * 0.42), near);
  return mix(g, l2 * vec3(0.96, 1.24, 0.44) * 1.18, k * 0.78);
}`;

/**
 * Ground material:
 * Near the camera (0..45 m), classifies the NAIP pixel into clean stylized Southeast Idaho surfaces
 * (irrigated lawn, dry high-desert grass, gravel/soil, pale concrete) to remove blurred smears and
 * purple/magenta aerial artifacts. Smoothly blends back to enhanced aerial photo at 45..110 m.
 */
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
      vec3 raw = texture2D(uG, guv).rgb;
      float dist = length(vW - cameraPosition);
      vec3 aerial = lawn(raw, ${far ? '0.0' : '0.85'});
      vec3 g = aerial;
      ${far ? '' : `
      vec4 n1 = nz(vW.xz * 0.95), n2 = nz(vW.xz * 0.19), n3 = nz(vW.xz * 0.045);
      // Extend clean stylized ground out to 95-225 m so Courthouse lots, Fairgrounds infield & yards stay crisp in orbit too.
      float nearStyl = 1.0 - smoothstep(95.0, 225.0, dist);
      float microK = 1.0 - smoothstep(14.0, 78.0, dist);

      // Organic 2-tap domain-warped NAIP lookup breaks up rectangular 4x4 aerial texture blocks on close-up lawns.
      vec2 warpW = ((n2.rg - 0.5) * 2.9 + (n1.ba - 0.5) * 0.95) * (0.45 + 0.55 * microK);
      vec3 rawA = texture2D(uG, clamp(guv + warpW * uB.zw, vec2(0.002), vec2(0.998))).rgb;
      vec3 rawB = texture2D(uG, clamp(guv - warpW * 0.68 * uB.zw, vec2(0.002), vec2(0.998))).rgb;
      vec3 rawC = mix(raw, mix(rawA, rawB, 0.48), nearStyl * 0.92);

      // Surface classification from softened NAIP hue/luminance (linear space) with organic edge feathering.
      float lum = dot(rawC, vec3(0.3, 0.6, 0.1));
      float dither = (n2.b - 0.5) * 0.012 + (n1.r - 0.5) * 0.006 * microK;
      float greenness = rawC.g - max(rawC.r, rawC.b) + dither;
      float isLawn = smoothstep(-0.008, 0.032, greenness);
      // Dark teal tree-shadow stains in aerial photos should read as lawn near the camera.
      float darkShadow = (1.0 - smoothstep(0.04, 0.12, lum)) * smoothstep(-0.018, 0.018, max(rawC.g, rawC.b) - rawC.r);
      isLawn = clamp(max(isLawn, darkShadow * 0.92), 0.0, 1.0);
      float isDry = (1.0 - isLawn) * smoothstep(0.006, 0.048, rawC.r - rawC.b + dither * 0.8) * smoothstep(0.055, 0.22, lum);
      float isConcrete = (1.0 - isLawn) * (1.0 - isDry) * smoothstep(0.24, 0.42, lum);

      float sat = max(rawC.r, max(rawC.g, rawC.b)) - min(rawC.r, min(rawC.g, rawC.b));
      float isPavedLot = (1.0 - isLawn) * (1.0 - isDry) * (1.0 - smoothstep(0.02, 0.065, sat)) * smoothstep(0.08, 0.24, lum) * (1.0 - smoothstep(0.26, 0.40, lum));
      float isSand = (1.0 - isLawn) * smoothstep(0.34, 0.52, lum) * smoothstep(0.005, 0.042, rawC.r - rawC.b);

      // Clean stylized palette (linear RGB matching docs/STYLE.md).
      vec3 cLawn = mix(vec3(0.115, 0.215, 0.042), vec3(0.175, 0.290, 0.062), n2.g * 0.65 + n3.r * 0.35);
      float mow = 0.95 + 0.08 * sin(vW.x * 1.15 + n3.r * 2.0);
      cLawn *= mow * mix(1.0, 0.74 + 0.54 * n1.a, microK);

      vec3 cDry = mix(vec3(0.33, 0.275, 0.155), vec3(0.43, 0.355, 0.205), n2.r) * mix(1.0, 0.80 + 0.40 * n1.a, microK);
      vec3 cGravel = mix(vec3(0.29, 0.26, 0.215), vec3(0.37, 0.335, 0.275), n2.g) * mix(1.0, 0.82 + 0.36 * n1.b, microK);
      vec3 cLot = mix(vec3(0.21, 0.215, 0.225), vec3(0.26, 0.265, 0.275), n2.g) * mix(1.0, 0.88 + 0.24 * n1.b, microK);
      vec3 cConc = vec3(0.50, 0.48, 0.44) * mix(1.0, 0.91 + 0.18 * n1.b, microK);
      vec3 cSand = mix(vec3(0.54, 0.49, 0.40), vec3(0.60, 0.55, 0.46), n2.r) * mix(1.0, 0.86 + 0.28 * n1.b, microK);

      vec3 styl = cGravel;
      styl = mix(styl, cLot, isPavedLot);
      styl = mix(styl, cDry, isDry);
      styl = mix(styl, cConc, isConcrete);
      styl = mix(styl, cSand, isSand);
      styl = mix(styl, cLawn, isLawn);
      float macroLight = clamp(0.86 + 0.26 * smoothstep(0.06, 0.40, lum), 0.86, 1.12);
      styl *= macroLight;

      g = mix(aerial, styl, nearStyl * 0.94);`}
      float sn = snowAt(vW.xz, 1.0);
      g = mix(g, g * vec3(1.04, 0.92, 0.74) * 0.92, uSnow * 0.55);
      g = mix(g, vec3(0.82, 0.85, 0.90) * (0.94 + 0.08 * nz(vW.xz * 0.31).g), sn);
      diffuseColor.rgb = g;`);
  });
  return m;
}

/** Roads, walks, driveways, markings. Clean weathered Idaho asphalt, pale concrete curbs/walks, subtle expansion joints. */
export function decalMaterial(): THREE.MeshLambertMaterial {
  const m = lambert('decal', { color: 0xffffff }, (s) => {
    s.vertexShader = '#undef FLAT_SHADED\n' + s.vertexShader; s.fragmentShader = '#undef FLAT_SHADED\n' + s.fragmentShader;
    V(s, '#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    V(s, '#include <common>', WORLD_V + `attribute vec4 aCol; varying vec3 vCol; flat varying float vCls;`);
    V(s, '#include <begin_vertex>', WORLD_P + `\nvCol = pow(aCol.rgb, vec3(2.2)); vCls = floor(aCol.a * 255.0 + 0.5);`);
    Fr(s, '#include <common>', `#include <common>\nvarying vec3 vCol; flat varying float vCls;` + NOISE + SNOW);
    Fr(s, '#include <map_fragment>', `
      vec3 g = vCol; float dist = length(vW - cameraPosition);
      float nearK = 1.0 - smoothstep(10.0, 62.0, dist);
      vec4 n1 = nz(vW.xz * 1.6), n2 = nz(vW.xz * 0.14), n3 = nz(vW.xz * 0.035);
      float sn = 0.55;
      if (vCls == 4.0 || vCls == 3.0 || vCls == 1.0 || vCls == 11.0) {
        // Clean weathered Southeast Idaho asphalt: medium neutral-warm gray, fine aggregate, no giant looping cracks.
        float lum = dot(g, vec3(0.3, 0.55, 0.15));
        vec3 baseAsph = vec3(0.195, 0.200, 0.210) * clamp(0.88 + 0.32 * lum, 0.85, 1.12);
        baseAsph *= (0.92 + 0.16 * n2.g) * mix(1.0, 0.86 + 0.28 * n1.b, nearK);
        // Very subtle fine hairline wear only up close.
        float hair = smoothstep(0.0018, 0.0, abs(n2.r - 0.5)) * smoothstep(0.55, 0.72, n3.g) * nearK;
        g = baseAsph * (1.0 - hair * 0.10);
        sn = vCls == 4.0 ? 0.18 : 0.38;
      } else if (vCls == 5.0 || vCls == 2.0 || vCls == 12.0) {
        // Pale warm concrete sidewalks, curbs, and driveways with crisp subtle expansion joints.
        vec3 baseConc = mix(vec3(0.56, 0.54, 0.495), g, 0.22);
        baseConc *= mix(1.0, 0.92 + 0.16 * n1.b, nearK) * (0.95 + 0.10 * n2.g);
        // Subtle 1.6 m sidewalk expansion joint seams up close.
        float jx = abs(fract(vW.x / 1.6) - 0.5);
        float jz = abs(fract(vW.z / 1.6) - 0.5);
        float seam = (1.0 - smoothstep(0.0, 0.018, min(jx, jz))) * nearK * (vCls == 5.0 ? 0.14 : 0.07);
        g = baseConc * (1.0 - seam);
        if (vCls == 12.0) g = mix(g * 0.86, vec3(0.24, 0.235, 0.225), smoothstep(55.0, 240.0, dist) * 0.65);
        sn = 0.48;
      } else if (vCls == 7.0) { g *= mix(0.95, 0.65 + 0.7 * n1.b, nearK); sn = 0.6; }
      else if (vCls == 9.0) { g = mix(g, uSky * 0.35, 0.35) * (0.82 + 0.36 * nz(vW.xz * 0.2).g); sn = 0.0; }
      else if (vCls == 6.0) { g *= 0.86 + 0.24 * n2.g - 0.22 * nearK * smoothstep(0.5, 0.75, n1.g); sn = 0.12; }
      else { g *= mix(1.0, 0.82 + 0.36 * n1.b, nearK) * (0.88 + 0.24 * n2.g); sn = 0.8; }
      g = mix(g, vec3(0.80, 0.83, 0.88), snowAt(vW.xz, sn) * (0.35 + sn * 0.65));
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
      varying vec3 vCol; varying vec2 vT; flat varying int vL; flat varying float vLit; varying float vNy; flat varying float vSel;`);
    V(s, '#include <common>', `#include <common>\nconst float REP[${REPEAT.length}] = float[${REPEAT.length}](${REPEAT.map((r) => (r ? (1 / r).toFixed(5) : '1.0')).join(',')});`);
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
        g *= 0.86 + 0.28 * nz(vW.xz * 0.12).g;
        float sn = smoothstep(0.30, 0.42, nz(vW.xz * 0.06).r + 0.05) * uSnow * smoothstep(0.3, 0.6, vNy);
        g = mix(g, vec3(0.84, 0.87, 0.92), sn);
      } else if (vNy < -0.3) {
        // Shaded roof soffits under eaves give crisp architectural depth.
        g *= 0.78;
      }
      if (glassK > 0.0) {
        vec3 vd = normalize(vW - cameraPosition);
        vec3 wn = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 rf = reflect(vd, wn);
        float fr = 0.22 + 0.58 * pow(1.0 - abs(dot(vd, wn)), 2.8);
        g = mix(g, g * 0.52 + mix(uHorizon, uSky, clamp(rf.y * 1.4, 0.0, 1.0)) * fr, glassK);
      }
      diffuseColor.rgb = mix(g, vec3(0.20, 0.054, 0.069), vSel * 0.55);`);
    Fr(s, '#include <emissivemap_fragment>', `
      if (glassK > 0.0 && uNight > 0.02) {
        // Warm domestic amber glow in lit house windows at dusk/night.
        float warmVar = fract(sin(floor(vW.x * 0.7) * 12.98 + floor(vW.z * 0.7) * 78.23) * 43758.5);
        vec3 lampCol = mix(vec3(1.0, 0.66, 0.30), vec3(1.0, 0.82, 0.48), warmVar);
        totalEmissiveRadiance += lampCol * vLit * glassK * uNight * 1.45;
      } else if (vL == 0 && vLit > 0.5 && vCol.r > 0.85 && vCol.g > 0.65 && uNight > 0.02) {
        // Porch sconces tagged with bright warm vertex colour + lit bit.
        totalEmissiveRadiance += vec3(1.0, 0.76, 0.38) * uNight * 2.2;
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
      g = mix(g, vec3(0.82, 0.85, 0.90), uSnow * smoothstep(0.3, 0.6, vNy) * 0.92);
      diffuseColor.rgb = g;`);
    Fr(s, '#include <emissivemap_fragment>', `
      if (uNight > 0.05 && vNy < 0.2) {
        vec3 c = floor(vec3(vW.x * 0.35, vW.y * 0.42, vW.z * 0.35));
        float on = step(0.76, fract(sin(dot(c, vec3(12.99, 39.3, 78.23))) * 43758.5));
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.36) * on * uNight * 0.75;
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
      vec3 deep = vec3(0.042, 0.112, 0.122) * (0.84 + 0.42 * a.x);
      vec3 sky = mix(uHorizon, uSky, clamp(pow(max(r.y, 0.0), 0.5), 0.0, 1.0)) * 0.88;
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
      vec3 raw = texture2D(uG, (vW.xz + ${r}.0) / ${2 * r}.0).rgb;
      vec3 g = lawn(raw, 0.0);
      // Stylize Southeast Idaho outer farmland, irrigated crops, golden stubble & sagebrush plain
      float veg = raw.g - max(raw.r, raw.b);
      float lum = dot(raw, vec3(0.299, 0.587, 0.114));
      float fieldN = nz(vW.xz * 0.0018).r;
      vec3 crop = mix(vec3(0.16, 0.27, 0.09), vec3(0.24, 0.34, 0.11), fieldN);
      vec3 wheat = mix(vec3(0.46, 0.38, 0.21), vec3(0.36, 0.31, 0.19), fieldN);
      vec3 sage = mix(vec3(0.23, 0.26, 0.17), vec3(0.29, 0.29, 0.20), nz(vW.xz * 0.0045).g);
      vec3 rural = mix(mix(sage, wheat, smoothstep(0.34, 0.56, lum)), crop, smoothstep(0.01, 0.07, veg));
      g = mix(g, rural, 0.58);
      diffuseColor.rgb = mix(g, vec3(0.80, 0.83, 0.88), uSnow * 0.82);`);
  });
}

export const tileIndex = (ix: number, iz: number) => (iz - REGION.tileMin[1]) * NX + ix - REGION.tileMin[0];
export const tileOfChunk = (cx: number, cz: number, ti: number) => {
  const n = REGION.chunkTiles;
  return (cz * n + Math.floor(ti / n)) * NX + cx * n + (ti % n);
};
export { TILE };
