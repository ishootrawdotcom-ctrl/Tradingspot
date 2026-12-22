import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { defineConfig, type Plugin } from 'vite';
import { extraFeeds } from './server/feeds.ts';
import { macroData } from './server/macro.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function velaPinetsWorker(): Plugin {
  const VIRTUAL = 'virtual:vela-pinets-worker';
  const RESOLVED = '\0' + VIRTUAL;
  const dist = fileURLToPath(new URL('./node_modules/@luxalgo/vela-pinets/dist/index.js', import.meta.url));
  const extract = (): string => {
    const src = readFileSync(dist, 'utf8');
    const marker = 'var worker_default = ';
    const idx = src.indexOf(marker);
    if (idx === -1) throw new Error('no worker marker');
    const semi = src.indexOf(';\n', idx);
    const expr = src.slice(idx + marker.length, semi === -1 ? undefined : semi);
    return runInNewContext(expr, {}) as string;
  };
  return {
    name: 'ts-virtual-vela-pinets-worker',
    resolveId(id) {
      if (id === VIRTUAL) return RESOLVED;
    },
    load(id) {
      if (id === RESOLVED) {
        return `export const workerSource = ${JSON.stringify(extract())};`;
      }
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify('1.0.0'),
    __PINETS_VERSION__: JSON.stringify('0.13.1'),
    __VELA_VERSION__: JSON.stringify('0.11.3'),
    __VELA_PINETS_VERSION__: JSON.stringify('0.3.6'),
    __MONACO_VERSION__: JSON.stringify('0.58.0'),
  },

    base: '/Tradingspot/',
  plugins: [velaPinetsWorker(), macroData(), extraFeeds()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 12000,
    sourcemap: false,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        app: path.resolve(__dirname, 'app.html'),
      },
    },
  },
});
