import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const THIS_MACHINE = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

export default defineConfig(({ command, mode }) => ({
  plugins: [react()],
  define: {
    // What the demo buttons sign in with. A build gets an empty text, so the password never ships.
    __SEED_PASSWORD__: JSON.stringify(
      command === 'serve' ? (loadEnv(mode, process.cwd(), 'SEED_').SEED_PASSWORD ?? '') : '',
    ),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // This machine only, because the project folder now holds a .env with secrets.
  // For a phone on a network you trust: npm run dev -- --host
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        // In development the API believes the X-Dev-User header, so with --host it stays local too.
        bypass: ({ socket }) => (THIS_MACHINE.includes(socket.remoteAddress) ? undefined : false),
      },
    },
  },
  build: {
    // Keep the heavy libraries in their own chunks so a screen that does not
    // draw a chart or a map never pays for one.
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          geo: ['d3-geo', 'topojson-client', 'world-atlas/countries-110m.json'],
          orbital: ['satellite.js'],
        },
      },
    },
    chunkSizeWarningLimit: 700,
  },
}));
