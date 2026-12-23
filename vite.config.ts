import { defineConfig } from 'vitest/config'

/** The runtime comes from cdn.jsdelivr.net (the default of Transformers.js), so its 27 MB copy in the build would never be used. */
const withoutRuntimeCopy = {
  name: 'without-runtime-copy',
  generateBundle(_: unknown, files: Record<string, unknown>) {
    for (const name of Object.keys(files)) if (/ort-wasm.*\.wasm$/.test(name)) delete files[name]
  },
}

export default defineConfig({
  base: './',
  plugins: [withoutRuntimeCopy],
  worker: { format: 'es', plugins: () => [withoutRuntimeCopy] },
  build: { target: 'es2023', rollupOptions: { input: ['index.html', 'app.html', 'tested.html'] } },
  server: { port: 4310, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
})
