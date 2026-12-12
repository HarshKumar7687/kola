import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { attachSignalingServer } from './server/signalingServer.js';

function KOLASignalingPlugin() {
  return {
    name: 'KOLA-webrtc-signaling',
    configureServer(server) {
      if (server.httpServer) {
        attachSignalingServer(server.httpServer);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), KOLASignalingPlugin()],
});
