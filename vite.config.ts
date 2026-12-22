import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

let build = 'dev';
try { build = execSync('git rev-parse --short HEAD').toString().trim(); } catch { /* not a git checkout */ }

export default defineConfig({
  base: './', // works from any sub-path on any static host
  define: { __BUILD__: JSON.stringify(build) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, reportCompressedSize: false },
});
