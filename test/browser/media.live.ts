// A live page for the browser tests of the media components: a bundle (vite) of one entry with React in the page, at a
// secure address that no network has. The test gives each file of the page (images, audio, video) from code. A secure
// page is necessary for the microphone, the media codecs, and the full screen.
import { createRequire } from 'node:module'
import path from 'node:path'
import { type Browser, chromium, type Locator, type Page, type Route } from 'playwright-core'
import { build, type Rolldown } from 'vite'
import { buildCss } from './harness'

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
export const ORIGIN = 'https://media.test'

/**
 * The code with which an entry shows a node in the page. React commits the node before show() returns. Without flushSync,
 * React renders later, and a slow computer then presses a key before there is a component.
 */
export const SHOW = `import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
const show = (node) => flushSync(() => createRoot(document.getElementById('app')).render(node))`

/** The bundle of an entry. The entry is not a file of the project, thus it imports the source by its path (ROOT). */
export async function bundle(entry: string): Promise<string> {
  const out = (await build({
    configFile: false,
    logLevel: 'silent',
    mode: 'production',
    oxc: { jsx: { runtime: 'automatic', development: false } },
    root: ROOT,
    resolve: { tsconfigPaths: true },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'media-entry',
        enforce: 'pre',
        resolveId: (id) => (id.endsWith('virtual:media-entry') ? '\0media-entry.js' : null),
        load: (id) => (id === '\0media-entry.js' ? entry : null),
      },
    ],
    build: { write: false, minify: false, lib: { entry: 'virtual:media-entry', formats: ['iife'], name: 'MediaEntry' } },
  })) as Rolldown.RolldownOutput[] | Rolldown.RolldownOutput
  const output = Array.isArray(out) ? out[0] : out
  const chunk = output?.output.find((o) => o.type === 'chunk')
  if (!chunk || chunk.type !== 'chunk') throw new Error('No bundle')
  return chunk.code
}

export interface LiveOptions {
  /** The arguments of the browser, for example a simulated microphone. */
  args?: string[]
  viewport?: { width: number; height: number }
  /** True for a phone: touch, and a coarse pointer. */
  touch?: boolean
  reducedMotion?: boolean
}

/** The files of the page: the path, and the function that answers the request. */
export type Files = Record<string, (route: Route) => Promise<void> | void>

export interface Live {
  browser: Browser
  /** Opens a new page with the entry. The page of the last call closes. */
  open: (options?: LiveOptions, files?: Files) => Promise<Page>
}

export async function live(entry: string, args: string[] = []): Promise<Live> {
  const [css, code] = [buildCss(), await bundle(entry)]
  const browser = await chromium.launch({ channel: 'chrome', args })
  let last: Page | undefined
  const html = `<!doctype html><html lang="en" data-theme="dark" data-density="pointer"><head><title>Media</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body style="margin:0"><div id="app"></div><script src="/entry.js"></script></body></html>`
  return {
    browser,
    open: async (options = {}, files = {}) => {
      await last?.context().close()
      const context = await browser.newContext({
        viewport: options.viewport ?? { width: 1024, height: 768 },
        hasTouch: options.touch,
        isMobile: options.touch,
        reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference',
        permissions: ['microphone'],
      })
      const page = await context.newPage()
      last = page
      await page.route('**/*', async (route) => {
        const { pathname, protocol } = new URL(route.request().url())
        // A file that the page made. Safari also asks the route for it.
        if (protocol === 'blob:') return route.fallback()
        if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html })
        if (pathname === '/entry.js') return route.fulfill({ contentType: 'text/javascript', body: code })
        const file = files[pathname]
        return file ? file(route) : route.fulfill({ status: 404, body: '' })
      })
      await page.goto(`${ORIGIN}/`)
      return page
    },
  }
}

const axeFile = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

/**
 * The violations that axe finds in the page, with its layout and its colors. The page has only the component: the rules for
 * the landmarks and for the heading of a page do not count. For an open dialog, give its selector: a control of the test page
 * behind the scrim is not a part of the component. A page of a test has no color of its own: each part with a theme gets the
 * ground of that theme here, below the colors of the components.
 */
export async function axeFindings(page: Page, root = 'body'): Promise<string[]> {
  await page.addScriptTag({ path: axeFile })
  await page.addStyleTag({ content: '@layer base{:where([data-theme]){background-color:var(--mono-color-role-bg)}}' })
  return page.evaluate(async (selector) => {
    const { axe } = window as unknown as {
      axe: { run: (root: string, options: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> }
    }
    const off = { enabled: false }
    // The name of a control contains the text that shows on it (WCAG 2.5.3). Axe has this rule off, because it is new.
    const name = { 'label-content-name-mismatch': { enabled: true } }
    const { violations } = await axe.run(selector, { rules: { region: off, 'landmark-one-main': off, 'page-has-heading-one': off, ...name } })
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)
  }, root)
}

/**
 * Puts one long word in the text of a part, and gives the px that go out of the component at its sides. A file name, an
 * address, and the words of some languages have no place for a line break.
 */
export const longWord = (page: Page, selector: string): Promise<number> =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text
      const root = el.closest('[data-mono]')?.getBoundingClientRect() ?? new DOMRect()
      const [before, range] = [text.data, document.createRange()]
      text.data = 'x'.repeat(120)
      range.selectNodeContents(text)
      const { left, right } = range.getBoundingClientRect()
      text.data = before
      return Math.ceil(Math.max(0, root.left - left, right - root.right))
    })

/** An image from code: one color with a diagonal line, thus a test and a person can see the crop. */
export const image = (color: string, width = 400, height = 500): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${color}"/><path d="M0 0L${width} ${height}" stroke="#fff" stroke-width="4"/></svg>`

/** A file handler that gives an image. */
export const giveImage =
  (color: string, width?: number, height?: number) =>
  (route: Route): Promise<void> =>
    route.fulfill({ contentType: 'image/svg+xml', body: image(color, width, height) })

/** The size of the icon that a button shows, in px. */
export const iconSize = async (button: Locator) => {
  const b = await button.locator('[data-current] > svg').boundingBox()
  return [b?.width, b?.height]
}

/** Presses a button, and gives the transitions of each of its icons: the property and the time in ms. */
export const iconMotion = (button: Locator) =>
  button.evaluate(async (el) => {
    ;(el as HTMLElement).click()
    const read = () =>
      [...el.querySelectorAll('[data-part="icons"] > *')].map((icon) => icon.getAnimations().map((a) => `${(a as CSSTransition).transitionProperty} ${a.effect?.getTiming().duration}`))
    // A control can wait for the media before its icon changes.
    for (let i = 0; i < 100 && !read().flat().length; i += 1) await new Promise((next) => setTimeout(next, 10))
    return read()
  })

/** The larger text of a user: 200 % is two times the text size of the browser. */
export const textSize = (page: Page, percent: number) => page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent)
