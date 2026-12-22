import * as THREE from 'three';
import { CAMERA, X0, X1, Z0, Z1, type Mode } from '../config';
import type { World } from './world';

const clamp = THREE.MathUtils.clamp, D = Math.PI / 180;
export interface ViewState { mode: Mode; x: number; z: number; az: number; polar: number; dist: number; pitch: number }

/**
 * Orbit, walk and drive in one place. `az` is the compass heading the camera faces, in radians clockwise from north.
 * Touch: orbit = one finger rotate, pinch zoom, two-finger pan. Walk/drive = left stick, drag elsewhere to look.
 */
export class Controls {
  mode: Mode = 'orbit';
  readonly target = new THREE.Vector3();
  az = 0; polar = 50 * D; dist = 1500; pitch = 0; speed = 0;
  /** Stick, -1..1 each axis. y is forward. */
  readonly stick = { x: 0, y: 0 };
  readonly keys = new Set<string>();
  onTap?: (x: number, y: number) => void;
  private y = 1370;
  private lookYaw = 0;
  private ptr = new Map<number, { x: number; y: number; sx: number; sy: number; t: number; button: number }>();
  private pinch: { d: number; x: number; y: number } | null = null;
  private vel = { az: 0, polar: 0 };
  readonly car: THREE.Group;
  private off: (() => void)[] = [];

  constructor(private el: HTMLElement, private cam: THREE.PerspectiveCamera, private world: World, scene: THREE.Scene) {
    this.car = makeCar();
    this.car.visible = false;
    scene.add(this.car);
    const on = (t: EventTarget, n: string, f: any, o?: AddEventListenerOptions) => { t.addEventListener(n, f, o); this.off.push(() => t.removeEventListener(n, f, o)); };
    on(el, 'pointerdown', this.down); on(el, 'pointermove', this.move); on(el, 'pointerup', this.up); on(el, 'pointercancel', this.up);
    on(el, 'wheel', this.wheel, { passive: false });
    on(el, 'contextmenu', (e: Event) => e.preventDefault());
    on(window, 'keydown', (e: KeyboardEvent) => { if (!(e.target as HTMLElement).closest?.('input,textarea,select')) { this.keys.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); } });
    on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    on(window, 'blur', () => this.keys.clear());
  }

  setMode(m: Mode) {
    if (m === this.mode) return;
    const fromOrbit = this.mode === 'orbit';
    this.mode = m;
    this.speed = 0; this.lookYaw = 0; this.pitch = m === 'walk' ? 0 : this.pitch;
    this.car.visible = m === 'drive';
    if (m === 'orbit') { this.dist = clamp(this.dist, 60, 400); this.polar = 60 * D; } else if (fromOrbit) this.y = this.world.ground(this.target.x, this.target.z);
    this.cam.fov = m === 'orbit' ? CAMERA.fov : CAMERA.walkFov;
    this.cam.updateProjectionMatrix();
  }
  set(s: Partial<ViewState>) {
    if (s.mode) this.setMode(s.mode);
    if (s.x !== undefined) this.target.x = s.x;
    if (s.z !== undefined) this.target.z = s.z;
    if (s.az !== undefined) this.az = s.az;
    if (s.polar !== undefined) this.polar = s.polar;
    if (s.dist !== undefined) this.dist = s.dist;
    if (s.pitch !== undefined) this.pitch = s.pitch;
    this.y = this.world.ground(this.target.x, this.target.z);
    this.speed = 0; this.vel.az = this.vel.polar = 0;
  }
  get state(): ViewState { return { mode: this.mode, x: this.target.x, z: this.target.z, az: this.az, polar: this.polar, dist: this.dist, pitch: this.pitch }; }

  private down = (e: PointerEvent) => {
    try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), button: e.button });
    this.pinch = null; this.vel.az = this.vel.polar = 0;
  };
  private move = (e: PointerEvent) => {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode !== 'orbit') {
      const k = CAMERA.lookSpeed * (e.pointerType === 'mouse' ? 0.7 : 1);
      if (this.mode === 'walk') this.az += dx * k; else this.lookYaw = clamp(this.lookYaw + dx * k, -2.6, 2.6);
      this.pitch = clamp(this.pitch - dy * k, -1.2, 1.2);
      return;
    }
    if (this.ptr.size === 1) {
      if (p.button === 2 || e.shiftKey) { this.pan(dx, dy); return; }
      this.vel.az = -dx * 0.0052; this.vel.polar = -dy * 0.0042;
      this.az -= dx * 0.0052; this.polar -= dy * 0.0042;
    } else if (this.ptr.size === 2) {
      const [a, b] = [...this.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      if (this.pinch) {
        this.dist = clamp(this.dist * (this.pinch.d / Math.max(d, 1)), CAMERA.orbitMin, CAMERA.orbitMax);
        this.pan(x - this.pinch.x, y - this.pinch.y);
      }
      this.pinch = { d, x, y };
    }
  };
  private up = (e: PointerEvent) => {
    const p = this.ptr.get(e.pointerId);
    this.ptr.delete(e.pointerId);
    this.pinch = null;
    if (p && e.type === 'pointerup' && this.ptr.size === 0 && performance.now() - p.t < 350 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 10) {
      this.vel.az = this.vel.polar = 0;
      this.onTap?.(e.clientX, e.clientY);
    }
  };
  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (this.mode === 'orbit') this.dist = clamp(this.dist * Math.exp(clamp(e.deltaY, -240, 240) * 0.0013), CAMERA.orbitMin, CAMERA.orbitMax);
  };
  private pan(dx: number, dy: number) {
    const k = (2 * this.dist * Math.tan((this.cam.fov * D) / 2)) / this.el.clientHeight, s = Math.sin(this.az), c = Math.cos(this.az);
    const f = dy * k / Math.max(0.35, Math.cos(this.polar)), r = -dx * k;
    this.target.x += s * f + c * r; this.target.z += -c * f + s * r;
  }

  update(dt: number) {
    const k = this.keys, ax = (a: string, b: string, c: string, d: string) => (k.has(a) || k.has(b) ? 1 : 0) - (k.has(c) || k.has(d) ? 1 : 0);
    const kx = ax('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft'), ky = ax('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown');
    const sx = clamp(this.stick.x + kx, -1, 1), sy = clamp(this.stick.y + ky, -1, 1);
    const T = this.target;
    if (this.mode === 'orbit') {
      if (this.ptr.size === 0) { this.az += this.vel.az; this.polar += this.vel.polar; const f = Math.exp(-dt * 5); this.vel.az *= f; this.vel.polar *= f; }
      if (kx || ky) this.pan(-kx * dt * 500, ky * dt * 500);
      if (k.has('KeyQ')) this.az -= dt; if (k.has('KeyE')) this.az += dt;
      this.polar = clamp(this.polar, CAMERA.polarMin * D, CAMERA.polarMax * D);
      this.bound();
      const g = this.world.ground(T.x, T.z);
      T.y += (g - T.y) * (Math.abs(g - T.y) > 30 ? 1 : Math.min(1, dt * 6));
      const h = Math.sin(this.polar) * this.dist;
      this.cam.position.set(T.x - Math.sin(this.az) * h, T.y + Math.cos(this.polar) * this.dist, T.z + Math.cos(this.az) * h);
      const cg = this.world.ground(this.cam.position.x, this.cam.position.z) + 2;
      if (this.cam.position.y < cg) this.cam.position.y = cg;
      this.cam.lookAt(T.x, T.y + 1.5, T.z);
      this.cam.near = clamp(this.dist * 0.02, 0.4, 40);
    } else if (this.mode === 'walk') {
      const sp = CAMERA.walkSpeed * (k.has('ShiftLeft') || Math.hypot(sx, sy) > 0.97 && !kx && !ky ? CAMERA.runSpeed / CAMERA.walkSpeed : 1);
      const s = Math.sin(this.az), c = Math.cos(this.az);
      const m = this.world.collide(T.x + (s * sy + c * sx) * sp * dt, T.z + (-c * sy + s * sx) * sp * dt, 0.4);
      T.x = m.x; T.z = m.z; this.speed = Math.hypot(sx, sy) * sp;
      this.bound();
      const f = this.world.floor(T.x, T.z, this.y);
      this.y += (f - this.y) * Math.min(1, dt * 12);
      T.y = this.y;
      this.cam.position.set(T.x, this.y + CAMERA.eye, T.z);
      this.aim(this.az, this.pitch);
      this.cam.near = 0.15;
    } else {
      const braking = sy * this.speed < 0;
      this.speed += sy * (braking ? CAMERA.driveBrake : CAMERA.driveAccel) * dt;
      if (Math.abs(sy) < 0.05) this.speed *= Math.exp(-dt * 0.7);
      if (k.has('Space')) this.speed *= Math.exp(-dt * 4);
      this.speed = clamp(this.speed, -6, CAMERA.driveMax);
      const grip = CAMERA.driveSteer * Math.min(1, Math.abs(this.speed) / 5) / (1 + Math.abs(this.speed) / 18);
      this.az += sx * grip * Math.sign(this.speed || 1) * dt;
      const nx = T.x + Math.sin(this.az) * this.speed * dt, nz = T.z - Math.cos(this.az) * this.speed * dt;
      const m = this.world.collide(nx, nz, 1.1);
      if (m.hit) this.speed *= Math.exp(-dt * 8);
      T.x = m.x; T.z = m.z;
      this.bound();
      const f = this.world.floor(T.x, T.z, this.y);
      this.y += (f - this.y) * Math.min(1, dt * 10);
      T.y = this.y;
      const s = Math.sin(this.az), c = Math.cos(this.az);
      const a = this.world.floor(T.x + s * 1.4, T.z - c * 1.4, this.y), b = this.world.floor(T.x - s * 1.4, T.z + c * 1.4, this.y);
      this.car.position.set(T.x, this.y + 0.06, T.z);
      this.car.rotation.set(0, -this.az, 0, 'YXZ');
      this.car.rotateX(Math.atan2(a - b, 2.8));
      if (this.ptr.size === 0 && Math.abs(this.speed) > 1) { this.lookYaw *= Math.exp(-dt * 2); this.pitch += (-0.12 - this.pitch) * Math.min(1, dt); }
      const va = this.az + this.lookYaw, vd = CAMERA.chaseDist + this.speed * 0.05;
      const px = T.x - Math.sin(va) * vd, pz = T.z + Math.cos(va) * vd;
      const py = Math.max(this.y + CAMERA.chaseHeight - Math.sin(this.pitch + 0.12) * vd * 0.8, this.world.ground(px, pz) + 0.7);
      this.cam.position.set(px, py, pz);
      this.cam.lookAt(T.x, this.y + 1.5, T.z);
      this.cam.near = 0.2;
    }
    this.cam.far = CAMERA.far;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
  }
  private aim(az: number, pitch: number) {
    this.cam.rotation.set(pitch, -az, 0, 'YXZ');
  }
  private bound() { this.target.x = clamp(this.target.x, X0 + 5, X1 - 5); this.target.z = clamp(this.target.z, Z0 + 5, Z1 - 5); }
  dispose() { this.off.forEach((f) => f()); }
}

/** A plain hatchback, nose towards -Z. */
function makeCar(): THREE.Group {
  const g = new THREE.Group(), body = new THREE.MeshLambertMaterial({ color: 0x7a424a }), glass = new THREE.MeshLambertMaterial({ color: 0x20282e }), dark = new THREE.MeshLambertMaterial({ color: 0x17181a });
  const prof = (pts: [number, number][], w: number, m: THREE.Material) => {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2 });
    e.translate(0, 0, -w / 2); e.rotateY(Math.PI / 2);
    const h = new THREE.Mesh(e, m); h.castShadow = true; g.add(h);
  };
  prof([[2.05, 0.32], [2.1, 0.62], [1.95, 0.82], [0.95, 0.94], [-1.85, 1.0], [-2.0, 0.8], [-2.0, 0.34]], 1.6, body);
  prof([[0.85, 0.96], [0.2, 1.4], [-1.2, 1.44], [-1.75, 1.0]], 1.38, glass);
  prof([[0.12, 1.41], [-1.2, 1.46], [-1.25, 1.5], [0.05, 1.46]], 1.3, body);
  for (const x of [-0.8, 0.8]) for (const z of [-1.3, 1.25]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14), dark);
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.33, z); g.add(w);
  }
  return g;
}
