import { defineConfig } from 'vite';

// GitHub Pages serves this repo at https://bball4ever.github.io/3D-game-builder/
export default defineConfig({
  base: '/3D-game-builder/',
  build: {
    // Babylon.js is large; don't warn about the single game bundle.
    chunkSizeWarningLimit: 2000,
  },
});
