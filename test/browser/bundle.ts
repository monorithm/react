// The client bundle of a browser test. An overlay is in a portal, and static markup has no portal. Thus the test
// gives the code of an entry, and Vite makes one script of the entry, React, Base UI, and the component.
import path from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { build, type Rolldown } from 'vite'
import { openPage } from './harness'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')

/** Makes one script from the code of an entry (TSX). */
export async function bundle(code: string): Promise<string> {
  const entry = path.join(ROOT, 'test/browser/client.entry.tsx')
  const out = await build({
    configFile: false,
    root: ROOT,
    logLevel: 'silent',
    // The tests run with NODE_ENV "test". The bundle is a production build: the JSX runtime and React agree.
    mode: 'production',
    oxc: { jsx: { development: false } },
    resolve: { alias: [{ find: /^@monorithm\/react\//, replacement: `${ROOT}/src/` }] },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{ name: 'client-entry', enforce: 'pre', resolveId: (id) => (id === entry ? entry : null), load: (id) => (id === entry ? code : null) }],
    build: { write: false, minify: false, rolldownOptions: { input: entry, output: { format: 'iife' } } },
  })
  const output = (Array.isArray(out) ? out[0] : out) as Rolldown.RolldownOutput
  const chunk = output.output.find((o) => o.type === 'chunk')
  if (!chunk || chunk.type !== 'chunk') throw new Error('No chunk in the bundle')
  return chunk.code
}

/** One cell of the page: the attributes of its element. */
export type Cells = Record<string, string>

export interface Client {
  browser: Browser
  /**
   * Opens one more page with the same content. Thus each test has its own page, and the tests run at the same time. With
   * `only`, the page renders only these cells: a page with many large cells is slow.
   */
  open: (options?: { width?: number; height?: number; reducedMotion?: 'reduce' | 'no-preference'; hasTouch?: boolean; isMobile?: boolean; only?: string[] }) => Promise<Page>
}

/**
 * Prepares a page with one element for each cell, and renders the client code into it. The code declares the constant
 * `cells`: one React node for each id. The window is 1280 x 720 px. The CSS and the script are built one time.
 */
export async function openClient(cells: Cells, code: string, before = ''): Promise<Client> {
  const script = await bundle(`
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
${code}
for (const [id, node] of Object.entries(cells)) {
  if (window.only && !window.only.includes(id)) continue
  const root = createRoot(document.getElementById(id)!)
  flushSync(() => root.render(node))
}
document.body.dataset.ready = ''
`)
  const body = Object.entries(cells).map(([id, attrs]) => `<div id="${id}" ${attrs}></div>`)
  const { browser, page: first } = await openPage(before + body.join(''))
  const html = await first.content()
  await first.close()
  const open: Client['open'] = async ({ width = 1280, height = 720, reducedMotion = 'no-preference', only, ...rest } = {}) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion, ...rest })
    // MONO_TEST_SLOW=6 makes the processor of each page 6 times slower. The computers of GitHub are as slow as this.
    const slow = Number(process.env.MONO_TEST_SLOW)
    if (slow > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setContent(html)
    // MONO_TEST_FONT=Arial gives the text widths of the computers of GitHub, which have no font of macOS.
    if (process.env.MONO_TEST_FONT) await page.addStyleTag({ content: `* { font-family: ${process.env.MONO_TEST_FONT} !important }` })
    if (only) await page.evaluate((ids) => void Object.assign(window, { only: ids }), only)
    await page.addScriptTag({ content: script })
    if (errors.length) throw new Error(errors.join('\n'))
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    return page
  }
  return { browser, open }
}
