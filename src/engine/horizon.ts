import * as THREE from 'three';
import { HORIZON_PROFILE } from '../data/horizonProfile';
import { U } from './env';

/**
 * Cheap distant 360-degree mountain & volcanic butte horizon ring around Blackfoot, Idaho.
 * Built from real Copernicus DEM / USGS 3DEP angular elevations (src/data/horizonProfile.ts).
 * Costs 1 draw call and ~720 triangles.
 */
export class HorizonRing {
  readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const n = HORIZON_PROFILE.length;
    const R = 21500;
    const pos: number[] = [];
    const uv: number[] = [];
    const distAttr: number[] = [];
    const slopeAttr: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i <= n; i++) {
      const k = i % n;
      const prev = HORIZON_PROFILE[(k - 1 + n) % n];
      const cur = HORIZON_PROFILE[k];
      const next = HORIZON_PROFILE[(k + 1) % n];

      const azRad = (cur[0] * Math.PI) / 180;
      // Local world axes: +X = East, -Z = North
      const dx = Math.sin(azRad);
      const dz = -Math.cos(azRad);
      const x = dx * R;
      const z = dz * R;

      // Real angular elevation (slight 1.2x readability boost so distant volcanic buttes & ridges read cleanly on phones)
      const angRad = (Math.max(0.16, cur[1]) * 1.6 * Math.PI) / 180;
      const hTop = Math.tan(angRad) * R;
      const hBot = -420;
      const slope = THREE.MathUtils.clamp((next[1] - prev[1]) * 2.2, -1, 1);
      const distKm = cur[2];

      pos.push(x, hBot, z, x, hTop, z);
      uv.push(i / n, 0, i / n, 1);
      distAttr.push(distKm, distKm);
      slopeAttr.push(slope, slope);

      if (i < n) {
        const a = i * 2;
        idx.push(a, a + 2, a + 3, a, a + 3, a + 1);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aDist', new THREE.Float32BufferAttribute(distAttr, 1));
    g.setAttribute('aSlope', new THREE.Float32BufferAttribute(slopeAttr, 1));
    g.setIndex(idx);

    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthWrite: false,
      transparent: true,
      fog: false,
      uniforms: {
        uSun: U.uSun,
        uSky: U.uSky,
        uHorizon: U.uHorizon,
        uSnow: U.uSnow,
        uNight: U.uNight,
      },
      vertexShader: `
        attribute float aDist;
        attribute float aSlope;
        varying vec2 vUv;
        varying float vDist;
        varying float vSlope;
        varying vec3 vDir;
        void main() {
          vUv = uv;
          vDist = aDist;
          vSlope = aSlope;
          vDir = normalize(vec3(position.x, max(0.0, position.y), position.z));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSun;
        uniform vec3 uSky;
        uniform vec3 uHorizon;
        uniform float uSnow;
        uniform float uNight;
        varying vec2 vUv;
        varying float vDist;
        varying float vSlope;
        varying vec3 vDir;

        void main() {
          float ridge = sin(vUv.x * 240.0 + vUv.y * 4.5) * 0.5 + sin(vUv.x * 580.0 - vUv.y * 7.0) * 0.3;
          vec3 n = normalize(vec3(-vDir.x, 0.55 + vUv.y * 0.35, -vDir.z) + vec3(vDir.z, 0.0, -vDir.x) * (vSlope * 0.45 + ridge * 0.14));
          float ndl = clamp(dot(n, normalize(uSun)) * 0.65 + 0.35, 0.0, 1.0);

          vec3 litCol = vec3(0.42, 0.41, 0.36);
          vec3 shdCol = vec3(0.24, 0.30, 0.40);
          vec3 col = mix(shdCol, litCol, ndl);

          float highPeak = smoothstep(0.58, 0.96, vUv.y);
          float snowAmt = clamp(uSnow * smoothstep(0.18, 0.72, vUv.y) * 0.85 + highPeak * 0.22, 0.0, 1.0);
          col = mix(col, vec3(0.76, 0.80, 0.86), snowAmt);

          float haze = clamp(0.20 + (vDist - 18.0) / 135.0, 0.18, 0.54);
          haze = mix(haze, haze * 0.62, highPeak * 0.35);
          vec3 duskBase = mix(vec3(0.08, 0.10, 0.17), uHorizon * 0.45, 0.35);
          col = mix(mix(col, uHorizon, haze), duskBase, uNight * 0.82);

          float alpha = smoothstep(0.0, 0.14, vUv.y);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    scene.add(this.mesh);
  }

  update(cam: THREE.Camera) {
    this.mesh.position.set(cam.position.x, 1372, cam.position.z);
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
