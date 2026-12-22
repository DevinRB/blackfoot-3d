import * as THREE from 'three';
import { REGION, SKY, type Season } from '../config';

/** Uniforms shared by every material, so time and season change in one place. */
export const U = {
  uTime: { value: 0 },
  uSnow: { value: 0 },
  uNight: { value: 0 },
  uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
  uSky: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uMask: { value: null as THREE.Texture | null },
  uNoise: { value: null as THREE.Texture | null },
  uArray: { value: null as THREE.Texture | null },
  uPick: { value: -1 },
};

/** Sun azimuth (radians clockwise from north) and elevation for a local clock hour. */
export function sunAt(hour: number, season: Season): { az: number; el: number } {
  const winter = season === 'winter';
  const H = ((hour - (winter ? SKY.winterOffset : SKY.summerOffset) - 12) * 15 * Math.PI) / 180;
  const d = ((winter ? SKY.winterDecl : SKY.summerDecl) * Math.PI) / 180;
  const p = (REGION.origin.lat * Math.PI) / 180;
  const el = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H));
  const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(H) * Math.sin(p));
  return { az: (az + Math.PI * 2) % (Math.PI * 2), el };
}

const C = (h: string) => new THREE.Color(h);
/** Sky keys by sun elevation in degrees — tuned to high-altitude Southeast Idaho light and legible twilight. */
const KEYS: { el: number; sky: THREE.Color; hor: THREE.Color; sun: THREE.Color; si: number; hi: number; gnd: THREE.Color }[] = [
  { el: -14, sky: C('#121b33'), hor: C('#253048'), sun: C('#9cb4e0'), si: 0.55, hi: 1.05, gnd: C('#262a34') },
  { el: -5, sky: C('#263a6a'), hor: C('#c77c6c'), sun: C('#e0a092'), si: 0.85, hi: 1.95, gnd: C('#52484a') },
  { el: 0, sky: C('#3c5e96'), hor: C('#e69d73'), sun: C('#ffa866'), si: 1.55, hi: 1.9, gnd: C('#6b5b4e') },
  { el: 10, sky: C('#4a84c8'), hor: C('#e6d8be'), sun: C('#ffd59e'), si: 2.9, hi: 1.8, gnd: C('#807562') },
  { el: 30, sky: C('#3f84d4'), hor: C('#d8e6f0'), sun: C('#fff1d8'), si: 3.6, hi: 1.95, gnd: C('#8a816c') },
  { el: 70, sky: C('#377ccf'), hor: C('#d4e4f0'), sun: C('#fff6e8'), si: 3.9, hi: 2.0, gnd: C('#8c836f') },
];

export class Environment {
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x887f6e, 1.8);
  readonly fog = new THREE.Fog(0xffffff, SKY.fogNear, SKY.fogFar);
  readonly dome: THREE.Mesh;
  hour = 14;
  season: Season = 'summer';
  private snapped = new THREE.Vector3();

  constructor(private scene: THREE.Scene) {
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = this.fog;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(20000, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: U as any,
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p; }`,
        fragmentShader: `
          varying vec3 vD; uniform vec3 uSun, uSky, uHorizon; uniform float uNight, uTime; uniform sampler2D uNoise;
          void main(){
            vec3 d = normalize(vD);
            float h = max(d.y, 0.0);
            // High-desert vertical gradient with soft warm horizon band.
            vec3 c = mix(uHorizon, uSky, pow(h, 0.46));
            float s = max(dot(d, uSun), 0.0);
            float horizonBand = exp(-h * 9.0);
            vec3 warmGlow = mix(vec3(1.0, 0.85, 0.65), vec3(1.0, 0.56, 0.34), uNight);
            c += warmGlow * (pow(s, 6.0) * 0.16 * horizonBand + (1.0 - uNight * 0.75) * (pow(s, 900.0) * 5.0 + pow(s, 22.0) * 0.18));
            // Soft drifting cumulus clouds in two layered octaves.
            vec2 drift = vec2(uTime * 0.00055, uTime * 0.00022);
            vec2 q = d.xz / (h + 0.19) + drift;
            float n1 = texture2D(uNoise, q * 0.028).r;
            float n2 = texture2D(uNoise, q * 0.072 + vec2(0.31, 0.17)).g;
            float n3 = texture2D(uNoise, q * 0.16 - vec2(0.12, 0.41)).b;
            float density = n1 * 0.55 + n2 * 0.32 + n3 * 0.13;
            float cl = smoothstep(0.43, 0.66, density) * smoothstep(0.015, 0.14, h) * (1.0 - smoothstep(0.78, 0.99, h) * 0.3);
            vec3 clLit = mix(vec3(1.0, 0.98, 0.94), vec3(0.95, 0.64, 0.50), uNight * 0.75);
            vec3 clShade = mix(uHorizon * 0.94, uSky * 0.82, 0.35);
            float sunEdge = smoothstep(0.45, 0.76, density + pow(s, 4.0) * 0.18);
            vec3 clCol = mix(clShade, clLit, 0.45 + 0.55 * sunEdge);
            c = mix(c, clCol, cl * mix(0.88, 0.48, uNight));
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.renderOrder = -100;
    this.dome.frustumCulled = false;
    scene.add(this.dome);
    this.set(this.hour, this.season);
  }

  set(hour: number, season: Season) {
    this.hour = hour;
    this.season = season;
    const { az, el } = sunAt(hour, season);
    const e = (el * 180) / Math.PI;
    let i = 0;
    while (i < KEYS.length - 2 && e > KEYS[i + 1].el) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = THREE.MathUtils.clamp((e - a.el) / (b.el - a.el), 0, 1);
    U.uSky.value.lerpColors(a.sky, b.sky, t);
    U.uHorizon.value.lerpColors(a.hor, b.hor, t);
    if (season === 'winter') { U.uSky.value.lerp(C('#8fa3b8'), 0.32 * (1 - U.uNight.value)); }
    U.uNight.value = THREE.MathUtils.smoothstep(-e, -2.5, 6.5);
    U.uSnow.value = season === 'winter' ? 1 : 0;
    // Below the horizon the key light stands in for the moon/twilight bounce.
    const le = Math.max(el, 0.14), night = e < -4;
    const la = night ? az + Math.PI : az;
    const v = new THREE.Vector3(Math.sin(la) * Math.cos(night ? 0.65 : le), Math.sin(night ? 0.65 : le), -Math.cos(la) * Math.cos(night ? 0.65 : le));
    U.uSun.value.copy(v);
    this.sun.color.lerpColors(a.sun, b.sun, t);
    this.sun.intensity = THREE.MathUtils.lerp(a.si, b.si, t);
    this.hemi.color.copy(U.uSky.value).lerp(new THREE.Color(1, 1, 1), 0.48);
    this.hemi.groundColor.lerpColors(a.gnd, b.gnd, t);
    this.hemi.intensity = THREE.MathUtils.lerp(a.hi, b.hi, t) * (season === 'winter' ? 1.05 : 1);
    this.fog.color.copy(U.uHorizon.value);
    this.scene.background = null;
  }

  setShadow(size: number) {
    const on = size > 0;
    if (this.sun.castShadow === on && this.sun.shadow.mapSize.x === size) return;
    this.sun.castShadow = on;
    if (on) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null as any;
      this.sun.shadow.bias = -0.0005;
      this.sun.shadow.normalBias = 0.05;
    }
  }

  /** Keep the shadow box around the view, snapped to texels so edges do not swim. */
  follow(center: THREE.Vector3, range: number) {
    const s = this.sun.shadow.camera;
    if (s.right !== range) {
      s.left = s.bottom = -range; s.right = s.top = range; s.near = 1; s.far = 900;
      s.updateProjectionMatrix();
    }
    const step = Math.max(1, (range * 2) / Math.max(1, this.sun.shadow.mapSize.x)) * 4;
    this.snapped.set(Math.round(center.x / step) * step, center.y, Math.round(center.z / step) * step);
    this.sun.target.position.copy(this.snapped);
    this.sun.position.copy(this.snapped).addScaledVector(U.uSun.value, 400);
    this.sun.target.updateMatrixWorld();
  }

  dispose() {
    this.scene.remove(this.sun, this.sun.target, this.hemi, this.dome);
    this.dome.geometry.dispose();
    (this.dome.material as THREE.Material).dispose();
  }
}
