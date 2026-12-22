// data/raw/work/tex/*.rgb -> public/tiles/{g,c}/*.ktx2 (Basis ETC1S, sRGB, mipmapped).
// Splits work over processes; output does not depend on the split.
import { fork } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url).pathname;
const src = root + 'data/raw/work/tex/';
const out = root + 'public/tiles/';
const [, , part, parts] = process.argv;

if (part === undefined) {
  mkdirSync(out + 'g', { recursive: true });
  mkdirSync(out + 'c', { recursive: true });
  const n = cpus().length;
  const t = Date.now();
  const codes = await Promise.all(
    Array.from({ length: n }, (_, i) => new Promise((r) => fork(fileURLToPath(import.meta.url), [i, n]).on('exit', r))),
  );
  if (codes.some(Boolean)) process.exit(1);
  console.log(`textures encoded in ${((Date.now() - t) / 1000).toFixed(0)} s`);
} else {
  const { encodeToKTX2 } = await import('ktx2-encoder');
  console.log = () => {};
  const files = readdirSync(src).filter((f) => f.endsWith('.rgb')).sort().filter((_, i) => i % +parts === +part);
  for (const f of files) {
    const m = f.match(/^(.*)_(\d+)_(\d+)\.rgb$/);
    const [w, h] = [+m[2], +m[3]];
    const rgb = readFileSync(src + f);
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
      rgba[j] = rgb[i]; rgba[j + 1] = rgb[i + 1]; rgba[j + 2] = rgb[i + 2]; rgba[j + 3] = 255;
    }
    const near = f.startsWith('g_');
    const k = await encodeToKTX2(rgba, {
      isUASTC: false, generateMipmap: true, isKTX2File: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true,
      qualityLevel: near ? 110 : 160, compressionLevel: 1,
      imageDecoder: async () => ({ width: w, height: h, data: rgba }),
    });
    writeFileSync(out + m[1].replace('_', '/') + '.ktx2', k);
  }
}
