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
/** Sky keys by sun elevation in degrees. */
const KEYS: { el: number; sky: THREE.Color; hor: THREE.Color; sun: THREE.Color; si: number; hi: number; gnd: THREE.Color }[] = [
  { el: -14, sky: C('#0b1020'), hor: C('#1a2233'), sun: C('#8fa4d0'), si: 0.28, hi: 0.5, gnd: C('#1c1f26') },
  { el: -5, sky: C('#26365c'), hor: C('#8a6a70'), sun: C('#b7a3b8'), si: 0.35, hi: 0.85, gnd: C('#3a3636') },
  { el: 1, sky: C('#4a6a9c'), hor: C('#e2a47c'), sun: C('#ff9a5c'), si: 1.2, hi: 1.25, gnd: C('#5c5048') },
  { el: 10, sky: C('#5583bd'), hor: C('#dcd0ba'), sun: C('#ffd2a0'), si: 2.7, hi: 1.55, gnd: C('#6e665a') },
  { el: 30, sky: C('#4a86cc'), hor: C('#c3d6e6'), sun: C('#fff0dc'), si: 3.5, hi: 1.75, gnd: C('#7a7466') },
  { el: 70, sky: C('#3f7cc8'), hor: C('#bfd5e8'), sun: C('#fff8ee'), si: 3.8, hi: 1.85, gnd: C('#7d7768') },
];

export class Environment {
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1.5);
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
          varying vec3 vD; uniform vec3 uSun, uSky, uHorizon; uniform float uNight; uniform sampler2D uNoise;
          void main(){
            vec3 d = normalize(vD);
            float h = max(d.y, 0.0);
            vec3 c = mix(uHorizon, uSky, pow(h, 0.42));
            float s = max(dot(d, uSun), 0.0);
            c += (1.0 - uNight) * (vec3(1.0,0.82,0.6) * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.16));
            vec2 q = d.xz / (h + 0.16);
            float n = texture2D(uNoise, q * 0.035).r * 0.6 + texture2D(uNoise, q * 0.09 + 0.3).g * 0.4;
            float cl = smoothstep(0.52, 0.78, n) * smoothstep(0.02, 0.22, h) * 0.7;
            c = mix(c, mix(uHorizon * 1.08, vec3(1.0), 0.45 * (1.0 - uNight)), cl * (1.0 - 0.75 * uNight));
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
    if (season === 'winter') { U.uSky.value.lerp(C('#8fa3b8'), 0.35 * (1 - U.uNight.value)); }
    U.uNight.value = THREE.MathUtils.smoothstep(-e, -3, 7);
    U.uSnow.value = season === 'winter' ? 1 : 0;
    // Below the horizon the key light stands in for the moon.
    const le = Math.max(el, 0.12), night = e < -4;
    const la = night ? az + Math.PI : az;
    const v = new THREE.Vector3(Math.sin(la) * Math.cos(night ? 0.7 : le), Math.sin(night ? 0.7 : le), -Math.cos(la) * Math.cos(night ? 0.7 : le));
    U.uSun.value.copy(v);
    this.sun.color.lerpColors(a.sun, b.sun, t);
    this.sun.intensity = THREE.MathUtils.lerp(a.si, b.si, t);
    this.hemi.color.copy(U.uSky.value).lerp(new THREE.Color(1, 1, 1), 0.45);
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
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.06;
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
