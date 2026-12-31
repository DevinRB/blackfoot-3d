import * as THREE from 'three';
import { rng } from './rng';

/** Layers of the shared surface texture array. All are drawn here at start-up; none are photos. */
export const S = {
  plain: 0, siding: 1, brick: 2, stucco: 3, shingle: 4, ribbed: 5, window: 6, door: 7, garage: 8, boards: 9,
  block: 10, shop: 11, membrane: 12, batten: 13, picture: 14, chain: 15, signs: 16, murals: 17, ashlar: 18, cobble: 19,
} as const;
/** Metres covered by one repeat, per layer. 0 means the UV is already 0..1 across the quad. */
export const REPEAT = [1, 1.6, 1.6, 2.5, 2, 1.8, 0, 0, 0, 1.2, 1.6, 0, 4, 1.8, 0, 1, 0, 0, 2.4, 2];
const N = 256;
const LAYERS = 20;

type Ctx = CanvasRenderingContext2D;
const g = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;

function speckle(c: Ctx, r: () => number, n: number, amp: number, size = 2) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() > 0.5 ? g(255, amp * r()) : g(0, amp * r());
    c.fillRect(r() * N, r() * N, size * (0.5 + r()), size * (0.5 + r()));
  }
}

function glass(c: Ctx, x: number, y: number, w: number, h: number) {
  const k = c.createLinearGradient(x, y, x + w * 0.4, y + h);
  k.addColorStop(0, '#5c7080'); k.addColorStop(0.5, '#33424d'); k.addColorStop(1, '#27323b');
  c.fillStyle = k;
  c.fillRect(x, y, w, h);
}

const DRAW: ((c: Ctx, r: () => number) => void)[] = [];
DRAW[S.plain] = (c, r) => { c.fillStyle = g(240); c.fillRect(0, 0, N, N); speckle(c, r, 900, 0.05); };
DRAW[S.siding] = (c, r) => {
  const n = 8, h = N / n;
  for (let i = 0; i < n; i++) {
    const k = c.createLinearGradient(0, i * h, 0, (i + 1) * h);
    k.addColorStop(0, g(250)); k.addColorStop(0.8, g(236)); k.addColorStop(0.9, g(214)); k.addColorStop(1, g(140));
    c.fillStyle = k; c.fillRect(0, i * h, N, h);
    c.fillStyle = g(170, 0.5); c.fillRect(Math.floor(r() * N), i * h, 1.5, h);
  }
  speckle(c, r, 500, 0.04);
};
DRAW[S.brick] = (c, r) => {
  c.fillStyle = g(205); c.fillRect(0, 0, N, N);
  const rows = 20, h = N / rows, w = N / 8;
  for (let i = 0; i < rows; i++) for (let j = -1; j < 8; j++) {
    c.fillStyle = g(168 + r() * 75);
    c.fillRect(j * w + (i % 2 ? w / 2 : 0) + 1, i * h + 1, w - 2.2, h - 2.2);
  }
  speckle(c, r, 1500, 0.08);
};
DRAW[S.stucco] = (c, r) => { c.fillStyle = g(236); c.fillRect(0, 0, N, N); speckle(c, r, 5000, 0.1); };
DRAW[S.shingle] = (c, r) => {
  const n = 12, h = N / n;
  for (let i = 0; i < n; i++) {
    let x = -r() * 20;
    while (x < N) {
      const w = 14 + r() * 16;
      c.fillStyle = g(188 + r() * 60); c.fillRect(x, i * h, w, h);
      c.fillStyle = g(90, 0.45); c.fillRect(x, i * h, 1, h);
      x += w;
    }
    c.fillStyle = g(60, 0.42); c.fillRect(0, (i + 1) * h - 2.5, N, 2.5);
  }
  speckle(c, r, 4000, 0.1);
};
DRAW[S.ribbed] = (c, r) => {
  c.fillStyle = g(238); c.fillRect(0, 0, N, N);
  for (let i = 0; i < 6; i++) {
    const x = (i * N) / 6;
    c.fillStyle = g(150, 0.75); c.fillRect(x, 0, 3, N);
    c.fillStyle = g(255, 0.9); c.fillRect(x + 3, 0, 4, N);
    c.fillStyle = g(205, 0.6); c.fillRect(x + 20, 0, 2, N);
  }
  speckle(c, r, 400, 0.05);
};
DRAW[S.window] = (c) => {
  c.fillStyle = '#f1efe9'; c.fillRect(0, 0, N, N);
  c.fillStyle = '#b9b6ae'; c.fillRect(0, 0, N, 5); c.fillRect(0, N - 6, N, 6);
  glass(c, 22, 22, N / 2 - 30, N - 46); glass(c, N / 2 + 8, 22, N / 2 - 30, N - 46);
  c.fillStyle = 'rgba(226,222,212,0.55)'; c.fillRect(22, 22, N / 2 - 30, 34); c.fillRect(N / 2 + 8, 22, N / 2 - 30, 34);
};
DRAW[S.door] = (c) => {
  c.fillStyle = g(250); c.fillRect(0, 0, N, N);
  c.fillStyle = g(228); c.fillRect(20, 14, N - 40, N - 14);
  c.fillStyle = g(168); for (const [y, h] of [[92, 60], [168, 72]]) { c.fillRect(48, y, 66, h); c.fillRect(142, y, 66, h); }
  c.fillStyle = g(214); for (const [y, h] of [[92, 60], [168, 72]]) { c.fillRect(54, y + 5, 58, h - 7); c.fillRect(148, y + 5, 58, h - 7); }
  glass(c, 50, 30, 156, 44);
  c.fillStyle = '#b89a56'; c.fillRect(208, 146, 12, 12);
};
DRAW[S.garage] = (c) => {
  c.fillStyle = g(250); c.fillRect(0, 0, N, N);
  c.fillStyle = g(232); c.fillRect(8, 10, N - 16, N - 10);
  for (let i = 0; i < 4; i++) {
    const y = 14 + i * 60;
    c.fillStyle = g(150); c.fillRect(8, y + 58, N - 16, 2.5);
    for (let j = 0; j < 4; j++) {
      c.fillStyle = g(186); c.fillRect(18 + j * 57, y + 10, 48, 40);
      c.fillStyle = g(238); c.fillRect(21 + j * 57, y + 14, 45, 36);
    }
  }
};
DRAW[S.boards] = (c, r) => {
  for (let i = 0; i < 8; i++) {
    c.fillStyle = g(176 + r() * 62); c.fillRect(i * 32, 0, 32, N);
    c.fillStyle = g(50, 0.7); c.fillRect(i * 32, 0, 2, N);
    for (let k = 0; k < 5; k++) { c.fillStyle = g(120, 0.18); c.fillRect(i * 32 + 4 + r() * 24, 0, 1, N); }
  }
};
DRAW[S.block] = (c, r) => {
  c.fillStyle = g(208); c.fillRect(0, 0, N, N);
  for (let i = 0; i < 8; i++) for (let j = -1; j < 4; j++) {
    c.fillStyle = g(222 + r() * 24); c.fillRect(j * 64 + (i % 2 ? 32 : 0) + 1, i * 32 + 1, 62, 30);
  }
  speckle(c, r, 2500, 0.07);
};
DRAW[S.shop] = (c) => {
  c.fillStyle = '#4b4a47'; c.fillRect(0, 0, N, N);
  for (let i = 0; i < 3; i++) glass(c, 6 + i * 84, 34, 76, 190);
  c.fillStyle = '#c9c4b8'; c.fillRect(0, 0, N, 26);
  c.fillStyle = '#8a857b'; c.fillRect(0, 226, N, 30);
};
DRAW[S.membrane] = (c, r) => {
  c.fillStyle = g(232); c.fillRect(0, 0, N, N);
  c.fillStyle = g(196, 0.6); c.fillRect(0, 0, 2, N); c.fillRect(N / 2, 0, 2, N); c.fillRect(0, 100, N, 2);
  speckle(c, r, 1800, 0.07, 3);
};
DRAW[S.batten] = (c, r) => {
  c.fillStyle = g(238); c.fillRect(0, 0, N, N);
  for (let i = 0; i < 6; i++) { c.fillStyle = g(150, 0.8); c.fillRect(i * 42.67, 0, 2, N); c.fillStyle = g(252); c.fillRect(i * 42.67 + 2, 0, 8, N); }
  speckle(c, r, 500, 0.05);
};
DRAW[S.picture] = (c) => {
  c.fillStyle = '#efede7'; c.fillRect(0, 0, N, N);
  glass(c, 12, 20, N - 24, N - 42);
  c.fillStyle = '#efede7'; c.fillRect(58, 20, 6, N - 42); c.fillRect(192, 20, 6, N - 42);
};
DRAW[S.chain] = (c) => {
  c.clearRect(0, 0, N, N);
  c.strokeStyle = 'rgba(150,154,156,1)'; c.lineWidth = 5;
  for (let i = -N; i < N * 2; i += 32) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i + N, N); c.moveTo(i + N, 0); c.lineTo(i, N); c.stroke();
  }
};
/** Rough-faced stone in courses, as on the depot and the Main Street sandstone fronts. */
DRAW[S.ashlar] = (c, r) => {
  c.fillStyle = g(150); c.fillRect(0, 0, N, N);
  const rows = 6, h = N / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 40;
    while (x < N) {
      const w = 48 + r() * 52, b = 196 + r() * 50;
      c.fillStyle = g(b); c.fillRect(x + 1.5, i * h + 1.5, w - 3, h - 3);
      c.fillStyle = g(b - 46, 0.6); c.fillRect(x + 1.5, i * h + h - 9, w - 3, 7);
      c.fillStyle = g(255, 0.35); c.fillRect(x + 1.5, i * h + 1.5, w - 3, 5);
      for (let k = 0; k < 9; k++) { c.fillStyle = r() > 0.5 ? g(255, 0.16) : g(60, 0.15); c.fillRect(x + 4 + r() * (w - 18), i * h + 5 + r() * (h - 16), 5 + r() * 12, 3 + r() * 6); }
      x += w;
    }
  }
  speckle(c, r, 2500, 0.08);
};
/** River rock or stacked stone veneer. */
DRAW[S.cobble] = (c, r) => {
  c.fillStyle = g(96); c.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 21) for (let x = -10 - r() * 20; x < N;) {
    const w = 20 + r() * 26;
    c.fillStyle = g(150 + r() * 95); c.beginPath(); c.ellipse(x + w / 2, y + 10, w / 2 - 1, 9.5, (r() - 0.5) * 0.3, 0, Math.PI * 2); c.fill();
    x += w;
  }
  speckle(c, r, 1500, 0.1);
};
/** Sign atlas. Rectangles are in pixels from the top left, on a 4 px grid (that is the UV precision). */
export const SIGN = {
  potato: [0, 0, 256, 56], restaurant: [0, 56, 256, 28], mill: [0, 84, 256, 28], saloon: [0, 112, 256, 24],
  candy: [0, 136, 64, 32], redstripe: [64, 136, 64, 32], lodge: [128, 136, 64, 64], reader: [192, 136, 64, 48],
  nuart: [0, 168, 32, 88], depot: [32, 168, 96, 20], poster: [32, 188, 24, 36], blank: [128, 200, 64, 24],
  stop: [56, 188, 64, 64], speed25: [192, 188, 48, 64], trail: [128, 224, 64, 32],
} as const;
DRAW[S.signs] = (c) => {
  const text = (t: string, x: number, y: number, w: number, px: number, col: string, font = 'bold', fam = 'Arial, Helvetica, sans-serif') => {
    c.font = `${font} ${px}px ${fam}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + w / 2, y, w - 6);
  };
  const box = (k: keyof typeof SIGN, col: string) => { const [x, y, w, h] = SIGN[k]; c.fillStyle = col; c.fillRect(x, y, w, h); };
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, N, N);
  const k = c.createLinearGradient(0, 0, 0, 56); k.addColorStop(0, '#f7ead0'); k.addColorStop(1, '#e3a24a');
  c.fillStyle = k; c.fillRect(0, 0, 256, 56);
  text('IDAHO POTATO MUSEUM', 0, 24, 256, 25, '#5b3a1e'); text('BLACKFOOT, IDAHO', 0, 45, 256, 10, '#5b3a1e');
  box('restaurant', '#e8dcc0');
  [...'RESTAURANT'].forEach((q, i) => { c.fillStyle = '#f7f3e8'; c.fillRect(4 + i * 25, 59, 22, 22); text(q, 4 + i * 25, 71, 25, 19, '#a33a34'); });
  box('mill', '#8d6143'); text('Blackfoot MOVIE MILL', 0, 99, 256, 23, '#f2efe8', 'bold', 'Georgia, serif');
  box('saloon', '#f3f1ea'); text('Bridge Street Saloon', 0, 125, 256, 19, '#26262a', 'italic', 'Georgia, serif');
  for (const [key, a, b] of [['candy', '#f6eef0', '#c9697f'], ['redstripe', '#f4eeea', '#b8403f']] as const) {
    box(key, a); const [x, y, w, h] = SIGN[key]; c.fillStyle = b; for (let i = 0; i < 8; i++) c.fillRect(x + i * 8, y, 4, h); void w;
  }
  box('lodge', '#c9ccd0');
  c.strokeStyle = '#3a4652'; c.lineWidth = 5; c.beginPath(); c.moveTo(160, 146); c.lineTo(144, 186); c.moveTo(160, 146); c.lineTo(176, 186); c.stroke();
  c.strokeStyle = '#7b8894'; c.beginPath(); c.moveTo(143, 168); c.lineTo(160, 184); c.lineTo(177, 168); c.stroke();
  c.strokeStyle = '#5a6570'; c.lineWidth = 2; c.beginPath(); c.arc(160, 168, 28, 0, 7); c.stroke();
  box('reader', '#f1f0ea'); c.fillStyle = '#26262a'; c.fillRect(192, 136, 64, 10);
  for (let i = 0; i < 5; i++) { c.fillStyle = '#8a3a36'; c.fillRect(197, 151 + i * 6, 30 + ((i * 7) % 12), 2.5); c.fillStyle = '#3a3a3c'; c.fillRect(240, 151 + i * 6, 11, 2.5); }
  box('nuart', '#6e2e2c'); [...'NUART'].forEach((q, i) => text(q, 0, 178 + i * 17, 32, 17, '#f4e2b0'));
  box('depot', '#f2f0ea'); text('BLACKFOOT', 32, 179, 96, 14, '#26262a');
  box('poster', '#2c3038'); c.fillStyle = '#b98a4a'; c.fillRect(35, 192, 18, 16); c.fillStyle = '#d8d4c8'; c.fillRect(35, 212, 18, 3); c.fillRect(37, 217, 14, 2);
  // Textured red octagonal STOP sign with crisp white border & highway lettering
  box('stop', '#c22220');
  c.strokeStyle = '#f4f2ec'; c.lineWidth = 3; c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4, px = 88 + Math.cos(a) * 27, py = 220 + Math.sin(a) * 27;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.stroke();
  text('STOP', 56, 221, 64, 19, '#ffffff');
  // Textured MUTCD SPEED LIMIT 25 regulatory sign
  box('speed25', '#f4f2ec');
  c.strokeStyle = '#1f2226'; c.lineWidth = 2.5; c.strokeRect(195, 191, 42, 58);
  text('SPEED', 192, 202, 48, 9, '#1f2226');
  text('LIMIT', 192, 214, 48, 9, '#1f2226');
  text('25', 192, 235, 48, 25, '#1f2226');
  // Textured Jensen Grove Park trailhead & park info sign
  box('trail', '#2f4936');
  c.strokeStyle = '#e7dec6'; c.lineWidth = 1.5; c.strokeRect(130, 226, 60, 28);
  text('JENSEN GROVE', 128, 235, 64, 8, '#f5efe0');
  text('PARK & TRAIL', 128, 247, 64, 7, '#d9cfa8');
};
/** Four original placeholder murals, 128 px each. They stand in for the town's real ones and copy none of them. */
DRAW[S.murals] = (c, r) => {
  const sky = (x: number, y: number, a: string, b: string) => { const k = c.createLinearGradient(0, y, 0, y + 80); k.addColorStop(0, a); k.addColorStop(1, b); c.fillStyle = k; c.fillRect(x, y, 128, 128); };
  const clip = (x: number, y: number, f: () => void) => { c.save(); c.beginPath(); c.rect(x, y, 128, 128); c.clip(); c.translate(x, y); f(); c.restore(); };
  sky(0, 0, '#8fb3c4', '#ecdcb0'); // fields under a mountain
  clip(0, 0, () => {
    c.fillStyle = '#7488a0'; c.beginPath(); c.moveTo(0, 74); c.lineTo(34, 36); c.lineTo(52, 56); c.lineTo(84, 24); c.lineTo(128, 72); c.fill();
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#6f8a4a' : '#a9a354'; c.beginPath(); c.moveTo(64, 70); c.lineTo(-40 + i * 26, 128); c.lineTo(-14 + i * 26, 128); c.fill(); }
  });
  c.fillStyle = '#e6d3a4'; c.fillRect(128, 0, 128, 128); // potato plant, above and below ground
  clip(128, 0, () => {
    c.fillStyle = '#6b4a34'; c.fillRect(0, 70, 128, 58);
    c.strokeStyle = '#4f6b3a'; c.lineWidth = 5; for (const x of [36, 64, 92]) { c.beginPath(); c.moveTo(64, 78); c.quadraticCurveTo(64, 50, x, 26); c.stroke(); c.fillStyle = '#5d7d42'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x + (i % 2 ? 9 : -9), 28 + i * 9, 10, 5, i % 2 ? 0.5 : -0.5, 0, 7); c.fill(); } }
    for (const [x, y] of [[36, 94], [66, 104], [94, 92], [50, 114], [84, 116]]) { c.fillStyle = '#c99a5e'; c.beginPath(); c.ellipse(x, y, 13, 8, r() - 0.5, 0, 7); c.fill(); }
    c.fillStyle = '#f3ecf6'; for (const x of [36, 64, 92]) { c.beginPath(); c.arc(x, 20, 6, 0, 7); c.fill(); }
  });
  sky(0, 128, '#27475c', '#4d8794'); // river and fish
  clip(0, 128, () => {
    for (let i = 0; i < 8; i++) { c.strokeStyle = i % 2 ? '#8fc0c0' : '#356878'; c.lineWidth = 6; c.beginPath(); for (let x = 0; x <= 128; x += 8) c.lineTo(x, 10 + i * 16 + Math.sin(x * 0.07 + i) * 7); c.stroke(); }
    c.fillStyle = '#d9b470'; c.beginPath(); c.ellipse(58, 66, 36, 14, -0.15, 0, 7); c.fill(); c.beginPath(); c.moveTo(90, 60); c.lineTo(116, 44); c.lineTo(112, 76); c.fill();
    c.fillStyle = '#26323a'; c.beginPath(); c.arc(36, 66, 3, 0, 7); c.fill();
  });
  c.fillStyle = '#c4574a'; c.fillRect(128, 128, 128, 128); // railway sun
  clip(128, 128, () => {
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#e9b45c' : '#d6784c'; c.beginPath(); c.moveTo(64, 80); c.arc(64, 80, 120, Math.PI + (i * Math.PI) / 12, Math.PI + ((i + 1) * Math.PI) / 12); c.fill(); }
    c.fillStyle = '#f3e3b4'; c.beginPath(); c.arc(64, 80, 24, Math.PI, 0); c.fill();
    c.fillStyle = '#3c3a3c'; c.fillRect(0, 80, 128, 48); c.strokeStyle = '#c9c4b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(58, 80); c.lineTo(20, 128); c.moveTo(70, 80); c.lineTo(108, 128); c.stroke();
    for (let i = 0; i < 6; i++) { const y = 84 + i * i * 1.6, w = 8 + i * 9; c.fillStyle = '#8d7358'; c.fillRect(64 - w, y, w * 2, 2 + i * 0.6); }
  });
};
/** Which layers contain glass; alpha marks glass texels so the shader can reflect sky and light up at night. */
const GLASS = new Set<number>([S.window, S.door, S.shop, S.picture]);

export function makeSurfaces(aniso: number): THREE.DataArrayTexture {
  const data = new Uint8Array(N * N * 4 * LAYERS);
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  for (let i = 0; i < LAYERS; i++) {
    c.clearRect(0, 0, N, N);
    DRAW[i](c, rng(991 + i));
    const d = c.getImageData(0, 0, N, N).data;
    // Canvas row 0 is the top; texture row 0 is v = 0 (bottom).
    for (let y = 0; y < N; y++) data.set(d.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), (i * N + y) * N * 4);
    if (GLASS.has(i)) {
      for (let p = i * N * N * 4, e = p + N * N * 4; p < e; p += 4) {
        const [r, , b] = [data[p], 0, data[p + 2]];
        data[p + 3] = b > r + 8 && b < 150 ? 0 : 255;
      }
    }
  }
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS);
  t.format = THREE.RGBAFormat;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Tileable value noise: R coarse, G medium, B fine, A grass-blade streaks. */
export function makeNoise(aniso: number): THREE.DataTexture {
  const n = 256, r = rng(77);
  const layer = (cells: number, oct: number) => {
    const out = new Float32Array(n * n);
    let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
      const k = cells << o, lat = Float32Array.from({ length: k * k }, r);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = (x / n) * k, fy = (y / n) * k, ix = fx | 0, iy = fy | 0;
        let u = fx - ix, v = fy - iy;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const a = lat[iy * k + ix], b = lat[iy * k + ((ix + 1) % k)], c = lat[((iy + 1) % k) * k + ix], d = lat[((iy + 1) % k) * k + ((ix + 1) % k)];
        out[y * n + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
      }
      tot += amp; amp *= 0.55;
    }
    return out.map((q) => q / tot);
  };
  const L = [layer(4, 4), layer(16, 3), layer(64, 2)];
  const grass = new Float32Array(n * n).fill(0.35);
  for (let i = 0; i < 9000; i++) {
    let x = r() * n, y = r() * n;
    const a = r() * Math.PI * 2, v = 0.2 + r() * 0.8, len = 3 + r() * 5;
    for (let k = 0; k < len; k++) { grass[(((y | 0) + n) % n) * n + (((x | 0) + n) % n)] = v; x += Math.cos(a) * 0.8; y += Math.sin(a) * 0.8; }
  }
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = L[k][i] * 255;
    data[i * 4 + 3] = grass[i] * 255;
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
