// The harness of the screens: one page of the playground group "Screens", alone in a real Chrome, with the CSS of the
// playground. A test selects the window and the axes, and it can ask three questions about the full screen: does axe find
// a violation, does the screen scroll horizontally, and do two parts overlap.
import { createRequire } from 'node:module'
import type { Browser, Page } from 'playwright-core'
import { bundle } from './bundle'
import { openPage } from './harness'

export interface ScreenOptions {
  /** The default is a phone: 390 x 844 px, touch. */
  width?: number
  height?: number
  theme?: 'dark' | 'light'
  density?: 'touch' | 'pointer'
  dir?: 'ltr' | 'rtl'
  reducedMotion?: 'reduce' | 'no-preference'
}

export interface OpenScreen {
  page: Page
  /** The errors of the page and of its console, from the first script. */
  errors: string[]
}

export interface ScreenClient {
  browser: Browser
  /** Opens the screen in a new page. */
  open: (options?: ScreenOptions) => Promise<OpenScreen>
}

const axeFile = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

/** Prepares the screen with this id: the file playground/pages/screen-<id>.tsx. The CSS and the script are built one time. */
export async function openScreen(id: string): Promise<ScreenClient> {
  const script = await bundle(`
import { createRoot } from 'react-dom/client'
import Screen from '../../playground/pages/screen-${id}'
createRoot(document.getElementById('root')!).render(<Screen />)
`)
  const { browser, page: first } = await openPage('<div id="root"></div>', 'playground/playground.css')
  const html = (await first.content()).replace('<html data-theme="dark">', '<html lang="en">').replace('</head>', '<title>Screen</title></head>')
  await first.close()
  const open: ScreenClient['open'] = async ({ width = 390, height = 844, theme = 'dark', density = 'touch', dir = 'ltr', reducedMotion = 'reduce' } = {}) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion, hasTouch: density === 'touch' })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    await page.setContent(html)
    await page.evaluate((axes) => {
      document.documentElement.dir = axes.dir
      Object.assign(document.documentElement.dataset, { theme: axes.theme, density: axes.density })
    }, { theme, density, dir })
    await page.addScriptTag({ content: script })
    await page.waitForSelector('main')
    return { page, errors }
  }
  return { browser, open }
}

/** Waits for the end of the motion: a part that fades has the contrast of a different color. A spinner has no end. */
export const settled = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const ends = document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
    await Promise.allSettled(ends.map((animation) => animation.finished))
  })

/** The violations that axe finds on the full page, with the color contrast. An open overlay is a part of the page. */
export async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axeFile })
  await settled(page)
  return page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run: (root: Document) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }
    const { violations } = await axe.run(document)
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)
  })
}

/** The width of the content that does not fit in the window: 0 for a screen that does not scroll horizontally. */
export const horizontalOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth)

/**
 * The pairs of parts that overlap: the texts and the controls in the element, but not a part in its own control. A part
 * that is not visible does not count, for example a line of a text that ends with an ellipsis. In an element that scrolls,
 * each part counts.
 */
export const overlaps = (page: Page, root = 'main'): Promise<string[]> =>
  page.evaluate((selector) => {
    const parts: { element: Element; name: string; rect: DOMRect }[] = []
    const hides = (overflow: string) => overflow === 'hidden' || overflow === 'clip'
    /** The part of the box that its ancestors do not clip, from this element. */
    const visible = (from: Element | null, { left, top, right, bottom }: DOMRect) => {
      for (let element = from; element; element = element.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(element)
        if (!hides(overflowX) && !hides(overflowY)) continue
        const clip = element.getBoundingClientRect()
        if (hides(overflowX)) [left, right] = [Math.max(left, clip.left), Math.min(right, clip.right)]
        if (hides(overflowY)) [top, bottom] = [Math.max(top, clip.top), Math.min(bottom, clip.bottom)]
      }
      return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top))
    }
    const add = (element: Element, box: DOMRect, name: string, from: Element | null) => {
      const rect = visible(from, box)
      if (rect.width > 1 && rect.height > 1) parts.push({ element, rect, name: name.trim().slice(0, 30) })
    }
    for (const container of document.querySelectorAll(selector)) {
      for (const control of container.querySelectorAll('button, input:not([type=hidden]), textarea, img, [role=img]')) {
        if (control.checkVisibility({ opacityProperty: true, visibilityProperty: true })) add(control, control.getBoundingClientRect(), control.getAttribute('aria-label') ?? control.tagName, control.parentElement)
      }
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement
        if (!parent || !node.textContent?.trim() || parent.closest('[aria-hidden=true]')) continue
        if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) add(parent, rect, node.textContent, parent)
      }
    }
    const found = new Set<string>()
    parts.forEach((a, i) => {
      for (const b of parts.slice(i + 1)) {
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue
        const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left)
        const height = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
        if (width > 1 && height > 1) found.add(`${a.name} / ${b.name}`)
      }
    })
    return [...found]
  }, root)
