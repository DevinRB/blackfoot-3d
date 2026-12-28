import { HorizonRing } from './engine/horizon';
import * as THREE from 'three';
import './ui/style.css';
import { BUDGET, REGION, START, STREAM, TIERS, type Mode, type Season, type Tier } from './config';
import { Controls } from './engine/controls';
import { Environment, U } from './engine/env';
import { fetchPack } from './engine/pack';
import { gpuBytes, gpuName, guessTier, Histogram, Perf, rememberedTier } from './engine/perf';
import { PLACES, type Place } from './engine/places';
import { Streamer } from './engine/stream';
import { makeNoise, makeSurfaces } from './engine/surfaces';
import { World } from './engine/world';
import { toLonLat } from './geo';
import { BuildingLayer, FarBuildingLayer } from './layers/buildings';
import { DecalLayer, GroundLayer } from './layers/ground';
import { BridgeLayer, FenceLayer, SignLayer, WaterLayer } from './layers/props';
import { StreetscapeLayer } from './layers/streetscape';
import { TreeLayer } from './layers/trees';
import type { Building, Frame, Layer } from './layers/types';
import { Ui } from './ui/ui';

declare const __BUILD__: string;
const DEG = Math.PI / 180;
const base = new URL('./', document.baseURI).href;
const query = new URLSearchParams(location.search);
const errors: string[] = [];
const note = (e: string) => { if (errors.length < 30) errors.push(e.slice(0, 240)); };
addEventListener('error', (e) => note(e.message));
addEventListener('unhandledrejection', (e) => note(String((e.reason as any)?.message ?? e.reason)));

async function start() {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  let ui!: Ui;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 26000);
  const world = new World();

  let renderer: THREE.WebGLRenderer;
  const fail = (m: string) => { ui ??= new Ui(document.getElementById('ui')!, {} as any, false); ui.fail(m); };
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  } catch {
    fail('This browser did not provide WebGL 2. Update the browser, or turn on hardware acceleration, then reload.');
    return;
  }
  const gl = renderer.getContext() as WebGL2RenderingContext;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const gpu = gpuName(gl), guess = rememberedTier(gpu) ?? guessTier(gl);
  const perf = new Perf(guess, gpu);
  const want = query.get('tier') as Tier | null;
  if (want && TIERS[want]) perf.set(want, guess);

  const env = new Environment(scene);
  const horizon = new HorizonRing(scene);
  const aniso = Math.min(TIERS[perf.tier].anisotropy, renderer.capabilities.getMaxAnisotropy());
  const noise = makeNoise(aniso), surfaces = makeSurfaces(aniso);
  U.uNoise.value = noise; U.uArray.value = surfaces;

  const controls = new Controls(canvas, camera, world, scene);
  const ground = new GroundLayer(scene, world), buildings = new BuildingLayer(scene), trees = new TreeLayer(scene, world, aniso);
  // Ground first: other layers ask it for heights.
  const layers: Layer[] = [ground, new DecalLayer(scene), buildings, new FarBuildingLayer(scene), new FenceLayer(scene, world), new SignLayer(scene, world, aniso), new WaterLayer(scene), new BridgeLayer(scene), new StreetscapeLayer(scene, world), trees];

  let hour = START.hour, season: Season = START.season;
  const setTime = (h: number, s: Season) => { hour = h; season = s; env.set(h, s); ui.setTime(h, s); };
  const setMode = (m: Mode) => { controls.setMode(m); ui.setMode(m); };
  let idle = 0;
  const go = (p: Place) => {
    idle = 0;
    setMode(p.mode);
    controls.set({ x: p.x, z: p.z, az: p.az * DEG, ...(p.dist ? { dist: p.dist } : {}), ...(p.polar !== undefined ? { polar: p.polar * DEG } : {}), pitch: p.pitch ?? 0 });
    select(null);
  };
  const select = (b: Building | null) => { buildings.select(b); ui.showBuilding(b); };

  ui = new Ui(document.getElementById('ui')!, {
    wall: (b) => buildings.mine[b.id] ?? null, paint: (b, c) => buildings.paint(b, c), speed: () => { speedTest(); },
    mode: setMode, go, time: (h) => setTime(h, season), season: (s) => setTime(hour, s),
    tier: (t) => { perf.set(t, guess); applyTier(); }, report, stick: (x, y) => { controls.stick.x = x; controls.stick.y = y; }, closeCard: () => select(null),
  }, query.get('debug') === '1');

  let w = 0, h = 0;
  const applyTier = () => {
    const s = TIERS[perf.tier];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, s.pixelRatio) * perf.scale);
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = s.shadow > 0;
    env.setShadow(s.shadow);
    ui.setTier(perf.choice, perf.tier);
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyTier();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ---- view state in the URL ----
  const hashOf = () => {
    const s = controls.state, f = (v: number, n = 1) => +v.toFixed(n);
    const p = new URLSearchParams({ m: s.mode, x: String(f(s.x)), z: String(f(s.z)), a: String(f(((s.az / DEG) % 360 + 360) % 360)), h: String(hour), s: season });
    if (s.mode === 'orbit') { p.set('d', String(f(s.dist, 0))); p.set('p', String(f(s.polar / DEG))); } else p.set('t', String(f(s.pitch / DEG)));
    if (buildings.selected) p.set('b', buildings.selected.id);
    return '#' + p;
  };
  const readHash = (): string | null => {
    const p = new URLSearchParams(location.hash.slice(1)), n = (k: string) => (p.has(k) && isFinite(+p.get(k)!) ? +p.get(k)! : undefined);
    const place = PLACES.find((q) => q.id === p.get('go'));
    if (n('h') !== undefined || p.has('s')) setTime(n('h') ?? hour, p.get('s') === 'winter' ? 'winter' : 'summer'); else setTime(hour, season);
    if (place) { go(place); return null; }
    if (n('x') === undefined || n('z') === undefined) { controls.set({ x: START.x, z: START.z, az: START.az * DEG, polar: START.polar * DEG, dist: START.dist }); ui.setMode('orbit'); return null; }
    const m = p.get('m');
    setMode(m === 'walk' || m === 'drive' ? m : 'orbit');
    controls.set({ x: n('x'), z: n('z'), az: (n('a') ?? 0) * DEG, dist: n('d') ?? controls.dist, polar: (n('p') ?? 50) * DEG, pitch: (n('t') ?? 0) * DEG });
    return p.get('b');
  };
  let wantPick = readHash();
  addEventListener('hashchange', () => { if (location.hash !== hashOf()) wantPick = readHash(); });

  // ---- data ----
  let streamer: Streamer;
  try {
    const index = await (await fetch(new URL('tiles/index.json', base).href)).json();
    streamer = new Streamer(base, renderer, layers, index);
    U.uMask.value = streamer.mask;
    await streamer.loadChunks((p) => ui.progress(p * 0.95));
    if (!streamer.chunksReady) throw new Error('no map data');
  } catch (e: any) {
    fail(`The map data did not load (${e.message}). Check the connection and reload.`);
    return;
  }
  Promise.all([fetchPack<any>(new URL('tiles/apron.bin', base).href), streamer.texture('tiles/apron.ktx2')]).then(([p, t]) => ground.setApron(p, t)).catch((e) => note('apron: ' + e.message));
  controls.set(controls.state);
  ui.loaded();

  controls.onTap = (x, y) => {
    if (ui.panelOpen) { ui.open(null); return; }
    const r = canvas.getBoundingClientRect(), v = new THREE.Vector3(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2, 0.5).unproject(camera), o = camera.position;
    v.sub(o).normalize();
    const hit = world.pick(o, v, 1500);
    if (hit) select(hit.b);
    else { select(null); if (!world.buildings.size) ui.toast('Zoom in closer to pick a building'); }
  };

  // ---- stats and report ----
  let mem = { geo: 0, tex: 0, fb: 0, total: 0 }, calls = 0, tris = 0, memT = 0, peakCalls = 0, peakTris = 0;
  const textures = () => { const t: THREE.Texture[] = [noise, surfaces]; for (const u of streamer.units()) if (u.tex) t.push(u.tex); return t; };
  let firstView = 0, testing: Histogram | null = null;
  const speedRows: string[] = [];
  /** Visits three heavy views at each quality level and times them. One Report then holds everything needed for tuning. */
  async function speedTest() {
    if (testing) return;
    const was = perf.choice, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    speedRows.length = 0;
    for (const t of ['low', 'medium', 'high'] as Tier[]) for (const id of ['a-street', 'b-over', 'potato']) {
      const place = PLACES.find((p) => p.id === id)!;
      ui.toast(`Speed test: ${t}, ${place.name}. Keep this page open.`, 20000);
      if (perf.tier !== t || perf.choice !== t) { perf.set(t, guess); applyTier(); }
      go(place); idle = 0;
      for (let i = 0; i < 80 && idle < 10; i++) await wait(100);
      testing = new Histogram();
      const az = controls.state.az, t0 = performance.now();
      while (performance.now() - t0 < 3000) { controls.set({ az: az + (performance.now() - t0) / 9000 }); await wait(30); }
      speedRows.push(`${t} ${id}: ${testing.text}, ${calls} draws, ${(tris / 1000).toFixed(0)}k tris, ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`);
    }
    testing = null;
    perf.set(was, guess); applyTier();
    ui.toast('Speed test done');
    ui.showReport();
  }
  function report(): string {
    const s = controls.state, ll = toLonLat(s.x, s.z), b = buildings.selected;
    return [
      'BLACKFOOT 3D REPORT', `build: ${__BUILD__}`, `url: ${location.href.split('#')[0]}${hashOf()}`,
      `where: ${ll.lat.toFixed(6)}, ${ll.lon.toFixed(6)} (${s.mode})`,
      `building: ${b ? `${b.id} | ${b.tag} | ${b.src} | ${b.h} m (${b.hs})` : 'none selected'}`,
      `device: ${navigator.userAgent}`,
      `gpu: ${gpuName(gl)}`, `screen: ${innerWidth}x${innerHeight} @${devicePixelRatio} drawn ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`,
      `memory/cores: ${(navigator as any).deviceMemory ?? '?'} GB / ${navigator.hardwareConcurrency ?? '?'}`,
      `tier: ${perf.tier} (${perf.choice}) scale ${perf.scale}`,
      `fps: ${perf.fps.toFixed(1)} p95 ${perf.p95.toFixed(1)} ms`,
      `draws: ${calls} (peak ${peakCalls}) tris: ${tris} (peak ${peakTris})`,
      `gpu mem est: ${(mem.total / 1e6).toFixed(0)} MB`, `tiles: ${streamer.slots.size} (${streamer.pending} pending)`,
      `first view: ${firstView ? (firstView / 1000).toFixed(1) + ' s' : 'not reached'}`,
      `speed by quality and mode:`, ...[...perf.log].filter(([, h]) => h.n > 60).map(([k, h]) => `  ${k}: ${h.text}, ${(h.sum / 1000).toFixed(0)} s`),
      ...(perf.changes.length ? [`quality changes: ${perf.changes.join('; ')}`] : []),
      ...(speedRows.length ? ['speed test:', ...speedRows.map((r) => '  ' + r)] : []),
      ...(Object.keys(buildings.mine).length ? ['wall colours:', ...Object.entries(buildings.mine).map(([k, v]) => `  ${k} ${v}`)] : []),
      `errors: ${[...errors, ...streamer.errors].slice(-5).join(' || ') || 'none'}`,
    ].join('\n');
  }

  // ---- loop ----
  let running = true, lost = false, last = performance.now(), time = 0, raf = 0;
  const frame: Frame = { camera, dt: 0, time: 0, tier: perf.tier, spec: TIERS[perf.tier], mode: 'orbit', season, focus: controls.target, moved: true, tris: 0 };
  const shadowAt = new THREE.Vector3();
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    if (lost) return;
    const dt = Math.min(ms / 1000, 0.1);
    time += dt;
    U.uTime.value = time;
    controls.update(dt);
    const g = world.ground(camera.position.x, camera.position.z);
    frame.dt = dt; frame.time = time; frame.tier = perf.tier; frame.spec = TIERS[perf.tier]; frame.mode = controls.mode; frame.season = season; frame.tris = tris;
    horizon.update(camera);
    streamer.update(frame, g);
    for (const l of layers) l.update(frame);
    trees.setLight(env.sun, env.hemi, env.fog, renderer.domElement.height, camera.fov);
    if (frame.spec.shadow) {
      const alt = camera.position.y - g, orbit = controls.mode === 'orbit';
      const range = orbit ? THREE.MathUtils.clamp(controls.dist * 0.75, frame.spec.shadowRange, 320) : frame.spec.shadowRange;
      if (orbit) shadowAt.copy(controls.target); else { camera.getWorldDirection(shadowAt); shadowAt.y = 0; shadowAt.normalize().multiplyScalar(range * 0.55).add(controls.target); }
      env.sun.castShadow = alt < 700;
      env.follow(shadowAt, Math.ceil(range / 20) * 20);
    }
    env.fog.near = 1800 + Math.max(0, camera.position.y - g) * 1.2;
    renderer.render(scene, camera);
    calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
    peakCalls = Math.max(peakCalls, calls); peakTris = Math.max(peakTris, tris);
    if (!firstView && idle > 2) firstView = now;
    testing?.add(ms);
    perf.mode = controls.mode;
    if (perf.frame(ms, streamer.pending > 0)) applyTier();
    if (now - memT > 700) {
      memT = now;
      mem = gpuBytes(scene, renderer, textures(), frame.spec.shadow);
      ui.setStats([`fps   ${perf.fps.toFixed(0)}  p95 ${perf.p95.toFixed(0)} ms`, `draws ${calls} / ${BUDGET.drawCalls}`, `tris  ${(tris / 1000).toFixed(0)}k / ${BUDGET.triangles / 1000}k`,
        `gpu   ~${(mem.total / 1e6).toFixed(0)} / ${BUDGET.gpuMB} MB`, `tier  ${perf.tier} x${perf.scale}`, `tiles ${streamer.slots.size - streamer.pending} +${streamer.pending}`].join('\n'));
      if (wantPick) for (const l of world.buildings.values()) { const b = l.find((q) => q.id === wantPick); if (b) { select(b); wantPick = null; break; } }
      const nh = hashOf();
      if (nh !== location.hash && !(controls as any).ptr.size) { try { history.replaceState(null, '', nh); } catch { /* Safari rate limit */ } }
    }
    idle = streamer.pending ? 0 : idle + 1;
  };
  const run = (on: boolean) => {
    if (on === running && raf) return;
    running = on;
    cancelAnimationFrame(raf); raf = 0;
    if (on) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };
  document.addEventListener('visibilitychange', () => run(!document.hidden));
  addEventListener('pagehide', () => run(false));
  addEventListener('pageshow', () => run(!document.hidden));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; ui.toast('Graphics paused. Restoring.', 60000); });
  canvas.addEventListener('webglcontextrestored', () => {
    // three.js re-creates GPU objects from the arrays we keep in memory; ask for textures that need a nudge.
    const far: THREE.Texture[] = [];
    scene.traverse((o: any) => { if (o.userData.tex) far.push(o.userData.tex); });
    for (const t of [...textures(), ...far, streamer.mask]) t.needsUpdate = true;
    env.sun.shadow.map?.dispose(); env.sun.shadow.map = null as any;
    lost = false; applyTier(); ui.toast('Graphics restored');
  });
  raf = requestAnimationFrame(tick);

  // Hooks for scripts/shots.mjs and scripts/budgets.mjs.
  (window as any).__app = {
    get settled() { return idle > 4; }, get stats() { return { calls, tris, mem, tier: perf.tier, fps: perf.fps, tiles: streamer.slots.size, peakCalls, peakTris }; },
    errors: () => [...errors, ...streamer.errors], report, speedTest, go: (id: string) => { idle = 0; go(PLACES.find((p) => p.id === id)!); }, places: PLACES, controls, world, setTime, select, renderer, camera, region: REGION, scene, THREE, layers,
    resetPeak() { peakCalls = peakTris = 0; },
    /** Software rendering gives a few frames a second, so scripts lift the per-frame build limit. */
    fast() { STREAM.buildMsPerFrame = 400; STREAM.concurrency = 12; },
    unsettle() { idle = 0; }, loseContext: () => renderer.forceContextLoss(), restoreContext: () => renderer.forceContextRestore(),
  };
}
start().catch((e) => { note(e.message); console.error(e); });

// Register offline cache service worker so a second visit in flight mode opens cached areas
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}
