import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true, // Listen on all local IPs
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        // Allow slow LLM responses in dev (0 = no proxy timeout)
        timeout: 0,
        proxyTimeout: 0,
      },
    },
  },
});