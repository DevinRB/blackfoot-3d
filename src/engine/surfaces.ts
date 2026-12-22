import * as THREE from 'three';
import { rng } from './rng';

/** Layers of the shared surface texture array. All are drawn here at start-up; none are photos. */
export const S = {
  plain: 0, siding: 1, brick: 2, stucco: 3, shingle: 4, ribbed: 5, window: 6, door: 7, garage: 8, boards: 9,
  block: 10, shop: 11, membrane: 12, batten: 13, picture: 14, chain: 15,
} as const;
/** Metres covered by one repeat, per layer. 0 means the UV is already 0..1 across the quad. */
export const REPEAT = [1, 1.6, 1.6, 2.5, 2, 1.8, 0, 0, 0, 1.2, 1.6, 0, 4, 1.8, 0, 1];
const N = 256;
const LAYERS = 16;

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
