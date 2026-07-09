import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,          // No fallback — fail fast if port is taken
    watch: {
      usePolling: true,        // Required for Docker volume mounts on Windows/WSL
      interval: 100,
    },
    hmr: {
      clientPort: 5173,        // CRITICAL: Forces WS to use the host-mapped port
    },
    proxy: {
      '/api/v2': {
        target: 'http://fastapi_fleet_api:8000',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
