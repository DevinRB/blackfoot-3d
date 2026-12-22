// Tiny static server for dist/, used by the screenshot and budget scripts.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
export function serve(dir) {
  const s = createServer(async (q, r) => {
    try {
      const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
      let b = await readFile(join(dir, p.endsWith('/') ? p + 'index.html' : p));
      const t = TYPES[extname(p) || '.html'] ?? 'application/octet-stream', h = { 'content-type': t };
      if (/html|javascript|css|json|wasm/.test(t)) { b = gzipSync(b); h['content-encoding'] = 'gzip'; }
      r.writeHead(200, h).end(b);
    } catch { r.writeHead(404).end(); }
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })));
}
export const CHROME = {
  executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
};
