// Core
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Misc
import { SERVER_PORT } from './shared/constants'

// The client lives in client/, but builds into the project-level dist/ that the game server serves,
// so the party runs from one process on one port.
export default defineConfig({
  root: 'client',
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': `http://localhost:${SERVER_PORT}`,
      '/socket.io': {
        target: `http://localhost:${SERVER_PORT}`,
        ws: true,
      },
    },
  },
})
