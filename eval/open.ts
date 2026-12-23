import { join } from 'node:path'
import { chromium, type Page } from 'playwright-core'
import { createServer } from 'vite'
import { HERE } from './lib.ts'

/** Opens the benchmark page in the installed Chrome. The server sends no isolation headers, like a plain static host. */
export async function openPage(port = 4310): Promise<{ page: Page; close: () => Promise<void> }> {
  const server = await createServer({ root: join(HERE, '..'), configFile: join(HERE, '..', 'vite.config.ts'), logLevel: 'error', server: { port, strictPort: true, watch: null, hmr: false } })
  await server.listen()
  const browser = await chromium.launchPersistentContext(join(HERE, 'audio', `chrome-${port}`), {
    channel: 'chrome', headless: true,
    args: ['--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11'],
  })
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error('page error:', e.message))
  await page.goto(`http://localhost:${port}/eval/page/index.html`)
  await page.waitForFunction(() => 'bench' in window, undefined, { timeout: 60000 })
  return { page, close: async () => { await browser.close(); await server.close() } }
}
