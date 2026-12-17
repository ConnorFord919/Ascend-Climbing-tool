import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Fixed port: the backend's CORS policy allows exactly this origin.
  server: { port: 5173, strictPort: true },
  test: {
    // jsdom gives tests a browser-like DOM, including sessionStorage.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Every vi.fn() starts each test with no calls and no canned return values.
    mockReset: true,
  },
})
