import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: { target: 'es2023', rollupOptions: { input: ['index.html', 'app.html', 'tested.html'] } },
  server: { port: 4310, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
})
