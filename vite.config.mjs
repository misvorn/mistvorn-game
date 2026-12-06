import { defineConfig } from 'vite';
import { redRelay } from './tools/red-relay.mjs';

const at = (path) => new URL(path, import.meta.url).pathname.replace(/^\/(\w:)/, '$1');

// Rutas relativas: dist/ tiene que andar servido desde cualquier carpeta.
export default defineConfig({
  base: './',
  plugins: [redRelay()],   // L10: experimento de red (/red/stream y /red/send)
  resolve: {
    alias: [
      // three-avbd copiado (vendor/three-avbd/VENDOR.md), y lo único que usaría de three/webgpu
      { find: /^three-avbd\/(.*)$/, replacement: `${at('./vendor/three-avbd/src/lib/')}$1` },
      { find: /^three\/webgpu$/, replacement: at('./src/physics/webgpu-shim.js') },
    ],
  },
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1000 }, // three solo ya pesa ~700 kB
});
