// npm run webkit: loads the build in WebKitGTK (same engine family as Safari, not iOS itself) and checks that it draws.
// Needs: apt-get install webkit2gtk-driver xvfb. Skips when they are missing.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';

if (!existsSync('/usr/bin/WebKitWebDriver') || !existsSync('/usr/bin/Xvfb')) { console.log('skip: WebKitWebDriver or Xvfb is not installed'); process.exit(0); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const env = { ...process.env, DISPLAY: ':97', LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', no_proxy: '127.0.0.1', NO_PROXY: '127.0.0.1' };
const x = spawn('Xvfb', [':97', '-screen', '0', '1280x1000x24', '+extension', 'GLX'], { stdio: 'ignore' });
await wait(1000);
const d = spawn('WebKitWebDriver', ['--port=4497'], { env, stdio: 'ignore' }), srv = await serve('dist');
await wait(1000);
const api = async (m, p, b) => { const r = await (await fetch('http://127.0.0.1:4497' + p, { method: m, body: b && JSON.stringify(b) })).json(); if (r.value?.error) throw new Error(r.value.message || r.value.error); return r.value; };
let code = 1, id;
try {
  const MB = ['4.1', '4.0'].map((v) => `/usr/lib/x86_64-linux-gnu/webkit2gtk-${v}/MiniBrowser`).find(existsSync);
  const s = await api('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: MB, args: ['--automation'] } } } });
  id = s.sessionId;
  const js = (script) => api('POST', `/session/${id}/execute/sync`, { script, args: [] });
  await api('POST', `/session/${id}/url`, { url: `${srv.url}?tier=low#go=b-over` });
  let st;
  for (let i = 0; i < 90; i++) { await wait(1000); st = await js(`return window.__app ? { settled: __app.settled, stats: __app.stats, errors: __app.errors() } : { settled: false, fail: document.querySelector('.load')?.innerText }`); if (st.settled || /Cannot/.test(st.fail || '')) break; }
  mkdirSync('shots/latest', { recursive: true });
  writeFileSync('shots/latest/webkit.png', Buffer.from(await api('GET', `/session/${id}/screenshot`), 'base64'));
  console.log(s.capabilities.browserName, s.capabilities.browserVersion, JSON.stringify(st));
  code = st.settled && st.stats.tris > 50000 && !st.errors.length ? 0 : 1;
} catch (e) { console.log('error: ' + e.message); }
if (id) await api('DELETE', `/session/${id}`).catch(() => {});
d.kill(); x.kill(); srv.close();
console.log(code ? 'FAIL webkit' : 'ok   webkit');
process.exit(code);
