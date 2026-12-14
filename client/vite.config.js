import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // three is big and rarely changes, so give it its own cacheable chunk
        manualChunks: { three: ['three'] },
      },
    },
  },
});
