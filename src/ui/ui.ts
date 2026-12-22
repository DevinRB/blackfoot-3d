import type { Building } from '../layers/types';
import type { Mode, Season, Tier } from '../config';
import { PLACES, type Place } from '../engine/places';

type Kid = Node | string | null;
function h(tag: string, props: Record<string, any> = {}, ...kids: Kid[]): any {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, String(v));
  }
  e.append(...kids.filter((k): k is Node | string => k != null));
  return e;
}

export const ATTRIBUTION = [
  ['Map data', '© OpenStreetMap contributors, ODbL', 'https://www.openstreetmap.org/copyright'],
  ['Building outlines', 'Microsoft ML Buildings via Overture Maps Foundation, ODbL', 'https://docs.overturemaps.org/attribution/'],
  ['Heights, trees, fences', 'USGS 3DEP lidar, 2023, public domain', 'https://www.usgs.gov/3d-elevation-program'],
  ['Shopfronts and wall colours downtown', 'Measured from Mapillary street photos, June 2024, © contributors, CC BY-SA', 'https://www.mapillary.com/'],
  ['Ground colour', 'USDA NAIP imagery via USGS, public domain', 'https://www.usgs.gov/centers/eros'],
];

export interface UiHooks {
  mode(m: Mode): void; go(p: Place): void; time(h: number): void; season(s: Season): void; tier(t: Tier | 'auto'): void;
  report(): string; stick(x: number, y: number): void; closeCard(): void;
  wall(b: Building): string | null; paint(b: Building, colour: string | null): void; speed(): void;
}

export class Ui {
  private modes: Record<Mode, HTMLButtonElement>;
  private places: HTMLElement;
  private settings: HTMLElement;
  private card: HTMLElement;
  private stats: HTMLElement;
  private stickEl: HTMLElement;
  private toastEl: HTMLElement;
  private rep: HTMLElement;
  private about: HTMLElement;
  private load: HTMLElement;
  private bar: HTMLElement;
  private clock!: HTMLElement;
  private range!: HTMLInputElement;
  private seasonB!: Record<Season, HTMLButtonElement>;
  private tierB!: Record<string, HTMLButtonElement>;
  private tierNow!: HTMLElement;
  private timer = 0;

  constructor(root: HTMLElement, private hooks: UiHooks, debug: boolean) {
    const b = (t: string, f: () => void, p: any = {}) => h('button', { type: 'button', onclick: f, ...p }, t) as HTMLButtonElement;
    this.modes = { orbit: b('Orbit', () => hooks.mode('orbit')), walk: b('Walk', () => hooks.mode('walk')), drive: b('Drive', () => hooks.mode('drive')) };
    const groups = [...new Set(PLACES.map((p) => p.group))];
    this.places = h('div', { class: 'panel sheet', hidden: true, role: 'dialog', 'aria-label': 'Places' }, h('h2', {}, 'Go to'),
      ...groups.flatMap((g) => [h('h3', {}, g), ...PLACES.filter((p) => p.group === g).map((p) =>
        h('button', { type: 'button', class: 'place', onclick: () => { this.open(null); hooks.go(p); } }, p.name, p.note ? h('small', {}, p.note) : null))]));
    this.range = h('input', { type: 'range', min: 0, max: 24, step: 0.25, 'aria-label': 'Time of day' });
    this.range.addEventListener('input', () => hooks.time(+this.range.value));
    this.clock = h('span', { style: 'min-width:5ch' });
    this.seasonB = { summer: b('Summer', () => hooks.season('summer')), winter: b('Winter', () => hooks.season('winter')) };
    this.tierB = Object.fromEntries((['auto', 'low', 'medium', 'high'] as const).map((t) => [t, b(t === 'medium' ? 'Med' : t[0].toUpperCase() + t.slice(1), () => hooks.tier(t))]));
    this.tierNow = h('p', { class: 'hint' });
    this.settings = h('div', { class: 'panel sheet', hidden: true, role: 'dialog', 'aria-label': 'View settings' }, h('h2', {}, 'View'),
      h('h3', {}, 'Time of day'), h('div', { class: 'row' }, this.range, this.clock),
      h('h3', {}, 'Season'), h('div', { class: 'seg' }, this.seasonB.summer, this.seasonB.winter),
      h('h3', {}, 'Quality'), h('div', { class: 'seg' }, ...Object.values(this.tierB)), this.tierNow,
      b('Speed test, about 1 minute', () => { this.open(null); hooks.speed(); }),
      h('h3', {}, 'Controls'), h('p', { class: 'hint' }, 'Orbit: drag to turn, pinch to zoom, two fingers to pan. Walk and drive: left stick moves, drag elsewhere to look. Keyboard: WASD or arrows, Shift to run. Tap a building for its data.'));
    this.card = h('div', { class: 'panel card', hidden: true, role: 'status' });
    this.stats = h('div', { class: 'stats', hidden: !debug });
    const knob = h('i');
    this.stickEl = h('div', { class: 'stick', hidden: true, 'aria-label': 'Move' }, knob);
    this.bindStick(this.stickEl, knob);
    this.toastEl = h('div', { class: 'toast', hidden: true, role: 'status' });
    this.rep = h('div', { class: 'panel report', hidden: true, role: 'dialog', 'aria-label': 'Report' });
    this.about = h('div', { class: 'panel sheet', hidden: true, role: 'dialog', 'aria-label': 'Data sources' }, h('h2', {}, 'Data sources'),
      ...ATTRIBUTION.flatMap(([t, d, u]) => [h('h3', {}, t), h('a', { href: u, target: '_blank', rel: 'noopener', style: 'color:inherit;display:block;padding:4px 0' }, d)]),
      h('p', { class: 'hint' }, 'Outside downtown, wall colours, windows and doors are guesses. Murals are original placeholders. Tap a building to see what is known about it.'));
    this.load = h('div', { class: 'load' }, h('div', {}, h('h1', {}, 'Blackfoot 3D'), h('p', {}, 'Loading the city.'), h('div', { class: 'bar' }, this.bar = h('i'))));
    root.append(
      h('div', { class: 'top' }, h('div', { class: 'seg' }, b('Places', () => this.open('places')), b('View', () => this.open('settings'))),
        h('div', { class: 'seg' }, ...Object.values(this.modes), b('Report', () => this.showReport()))),
      this.places, this.settings, this.about, this.card, this.stats, this.stickEl,
      h('button', { type: 'button', class: 'attr', onclick: () => this.open('about') }, '© OpenStreetMap · Overture/Microsoft · USGS · USDA'),
      this.rep, this.toastEl, this.load);
  }

  private bindStick(el: HTMLElement, knob: HTMLElement) {
    let id = -1;
    const set = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8);
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      knob.style.transform = `translate(${x * R * 0.62}px, ${y * R * 0.62}px)`;
      const dz = (v: number) => (Math.abs(v) < 0.12 ? 0 : v);
      this.hooks.stick(dz(x), -dz(y));
    };
    const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; knob.style.transform = ''; this.hooks.stick(0, 0); };
    el.addEventListener('pointerdown', (e) => { id = e.pointerId; try { el.setPointerCapture(id); } catch { /* synthetic */ } set(e); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  open(w: 'places' | 'settings' | 'about' | null) {
    const m = { places: this.places, settings: this.settings, about: this.about };
    for (const [k, e] of Object.entries(m)) e.hidden = k !== w || !e.hidden;
    this.rep.hidden = true;
  }
  get panelOpen() { return !this.places.hidden || !this.settings.hidden || !this.about.hidden || !this.rep.hidden; }
  setMode(m: Mode) {
    for (const [k, b] of Object.entries(this.modes)) b.setAttribute('aria-pressed', String(k === m));
    this.stickEl.hidden = m === 'orbit';
  }
  setTime(t: number, s: Season) {
    this.range.value = String(t);
    this.clock.textContent = `${String(Math.floor(t) % 24).padStart(2, '0')}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`;
    for (const [k, b] of Object.entries(this.seasonB)) b.setAttribute('aria-pressed', String(k === s));
  }
  setTier(choice: string, now: Tier) {
    for (const [k, b] of Object.entries(this.tierB)) b.setAttribute('aria-pressed', String(k === choice));
    this.tierNow.textContent = choice === 'auto' ? `Automatic, now ${now}.` : `Fixed at ${now}.`;
  }
  setStats(t: string) { if (!this.stats.hidden) this.stats.textContent = t; }
  progress(p: number) { this.bar.style.width = `${Math.round(p * 100)}%`; }
  loaded() { this.load.hidden = true; }
  fail(msg: string) {
    this.load.hidden = false;
    this.load.replaceChildren(h('div', {}, h('h1', {}, 'Cannot start'), h('p', {}, msg), h('button', { type: 'button', onclick: () => location.reload() }, 'Reload')));
  }
  toast(t: string, ms = 2400) { this.toastEl.textContent = t; this.toastEl.hidden = false; clearTimeout(this.timer); this.timer = window.setTimeout(() => { this.toastEl.hidden = true; }, ms); }

  showBuilding(b: Building | null) {
    this.card.hidden = !b;
    if (!b) return;
    const height = b.hs === 'lidar' ? 'lidar 2023' : b.hs === 'osm' ? 'OpenStreetMap' : 'default, not measured';
    const rows: [string, Kid][] = [['ID', b.id], ['Source', b.src + (b.outline ? `, ${b.outline}` : '')], ['Height', `${b.h.toFixed(1)} m (${height})`], ...(b.note ? [["Note", b.note] as [string, Kid]] : []), ['Tag', h('span', { class: 'tag' }, b.tag)]];
    const mine = this.hooks.wall(b), pick = h('input', { type: 'color', value: mine ?? b.wall ?? '#c8c2b8', 'aria-label': 'Wall colour' }) as HTMLInputElement;
    pick.addEventListener('change', () => { this.hooks.paint(b, pick.value); this.showBuilding(b); this.toast('Saved here. Send it with Report.'); });
    rows.push(['Walls', h('span', { class: 'walls' }, mine ? 'your colour' : b.ws ?? (b.tag === 'handmade' ? 'modelled' : b.wall ? 'confirmed' : 'guess'),
      ...(b.tag === 'handmade' ? [] : [h('label', { class: 'pick' }, mine ? 'Change' : 'Set colour', pick)]),
      ...(mine ? [h('button', { type: 'button', onclick: () => { this.hooks.paint(b, null); this.showBuilding(b); } }, 'Undo')] : []))]);
    this.card.replaceChildren(
      h('div', { class: 'row' }, h('h2', {}, b.name ?? { house: 'House', garage: 'Garage or outbuilding', shed: 'Shed', large: 'Large building' }[b.use]), h('button', { type: 'button', 'aria-label': 'Close building details', onclick: () => this.hooks.closeCard() }, 'Close')),
      h('dl', {}, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));
  }

  async showReport() {
    const text = this.hooks.report();
    this.open(null);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* needs https or permission */ }
    const ta = h('textarea', { readonly: true, 'aria-label': 'Report text' });
    ta.value = text;
    this.rep.replaceChildren(h('h2', {}, ok ? 'Report copied' : 'Copy this report'), ta,
      h('div', { class: 'seg' }, h('button', { type: 'button', onclick: () => {
        ta.focus(); ta.select(); ta.setSelectionRange(0, 99999);
        let k = false; try { k = document.execCommand('copy'); } catch { /* ignore */ }
        this.toast(k ? 'Copied' : 'Select the text and copy it');
      } }, 'Copy again'), h('button', { type: 'button', onclick: () => { this.rep.hidden = true; } }, 'Close')));
    this.rep.hidden = false;
  }
}
