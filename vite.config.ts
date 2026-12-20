import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(new Date().toISOString()) },
  plugins: [react(), tailwindcss()],
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test-setup.ts', exclude: ['e2e/**', 'node_modules/**'] },
})
