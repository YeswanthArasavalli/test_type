import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// Production security headers mirrored from vercel.json so local preview
// verification exercises the same browser policy as deployed builds.
export const productionHeaders = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

// https://vite.dev/config/
export default defineConfig({
  preview: { headers: productionHeaders },
  define: { __BUILD_ID__: JSON.stringify(new Date().toISOString()) },
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'passage-library', test: /src[\\/]phase5Passages\.ts$/u, priority: 20 },
    { name: 'examination-feature', test: /src[\\/]Phase2\.tsx$/u, priority: 10 },
    { name: 'analytics-feature', test: /src[\\/]Phase3\.tsx$/u, priority: 10 },
  ] } } } },
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    testTimeout: 20_000,
    setupFiles: './src/test-setup.ts',
    exclude: ['e2e/**', 'node_modules/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/main.tsx', 'src/vite-env.d.ts'],
      // The unit suite covers pure logic; React screens are exercised by Playwright.
      // Thresholds lock in the measured baseline so coverage cannot silently regress.
      thresholds: { statements: 45, branches: 38, functions: 35, lines: 55 },
    },
  },
})
