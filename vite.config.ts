import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(new Date().toISOString()) },
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'passage-library', test: /src[\\/]phase5Passages\.ts$/u, priority: 20 },
    { name: 'examination-feature', test: /src[\\/]Phase2\.tsx$/u, priority: 10 },
    { name: 'analytics-feature', test: /src[\\/]Phase3\.tsx$/u, priority: 10 },
  ] } } } },
  plugins: [react(), tailwindcss()],
  test: { environment: 'jsdom', globals: true, testTimeout: 20_000, setupFiles: './src/test-setup.ts', exclude: ['e2e/**', 'node_modules/**'] },
})
