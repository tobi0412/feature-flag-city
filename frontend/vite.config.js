import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:' + (process.env.ENTRYPOINT_PORT || '80'),
      '/ws': { target: 'ws://127.0.0.1:' + (process.env.ENTRYPOINT_PORT || '80'), ws: true },
    },
  },
  test: {
    include: ['src/**/*.test.{js,jsx}'],
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
  },
})
