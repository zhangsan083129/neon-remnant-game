import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replaceAll('\\', '/');
          if (norm.includes('/src/demo/')) return 'trailer-demo';
          if (norm.includes('/src/audio/')) return 'audio-engine';
          if (norm.includes('/src/assets/') || norm.includes('/src/render/')) return 'render-assets';
          if (norm.includes('/src/vfx/')) return 'vfx-engine';
          if (norm.includes('/src/ui/')) return 'ui-system';
          return undefined;
        },
      },
    },
  },
});
