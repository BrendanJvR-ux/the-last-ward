import { defineConfig } from 'vite';

// Relative base so the build works both locally and on GitHub Pages (/the-last-ward/).
export default defineConfig({
  base: './',
  server: { port: 5173, host: true },
  build: {
    rollupOptions: {
      input: { main: 'index.html', styles: 'styles.html', sprig: 'sprig.html' },
    },
  },
  // the scripted-player balance runs simulate whole levels: give them room on a busy machine
  test: { environment: 'node', testTimeout: 30000 },
} as never);
