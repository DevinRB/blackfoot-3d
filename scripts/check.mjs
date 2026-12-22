// npm run check: types, tests and build side by side, then budgets and the touch smoke test on the fresh build.
import { spawn } from 'node:child_process';
const run = (n) => new Promise((r) => {
  let o = ''; const t = Date.now(), p = spawn('npm', ['run', '-s', n], { stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d));
  p.on('exit', (c) => { console.log(`${c ? 'FAIL' : 'ok  '} ${n} (${((Date.now() - t) / 1000).toFixed(0)} s)`); if (c || n === 'budgets' || n === 'smoke') console.log(o.trim()); r(c); });
});
const a = await Promise.all(['types', 'test', 'build'].map(run));
const b = a[2] ? 1 : await run('budgets') || (await run('smoke'));
process.exit([...a, b].some(Boolean) ? 1 : 0);
