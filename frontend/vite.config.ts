import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // Fixed port: the backend's CORS policy allows exactly this origin.
  server: {
    port: 5173,
    strictPort: true,
    // `npm run dev:phone` opens the dev server to the local network. On a phone
    // "localhost" is the phone, so API calls go through here instead of straight to it.
    ...(mode === 'phone' && { host: true, proxy: { '/api': 'http://localhost:5000' } }),
  },
  define: mode === 'phone' ? { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/api') } : {},
  test: {
    // jsdom gives tests a browser-like DOM, including sessionStorage.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Every vi.fn() starts each test with no calls and no canned return values.
    mockReset: true,
  },
}))
