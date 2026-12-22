import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'vendor-three';
          if (id.includes('node_modules/livekit-client/')) return 'vendor-livekit';
          if (id.includes('node_modules/socket.io-client/') || id.includes('node_modules/engine.io-client/')) {
            return 'vendor-realtime';
          }
          if (id.includes('node_modules/@capacitor/')) return 'vendor-capacitor';
          return undefined;
        },
      },
    },
  },
});
