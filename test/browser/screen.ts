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
  /** The text size that the user sets in the browser. The default is 100 %, and 2 is 200 % (text/user-size). */
  textSize?: number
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
  const open: ScreenClient['open'] = async ({ width = 390, height = 844, theme = 'dark', density = 'touch', dir = 'ltr', reducedMotion = 'reduce', textSize = 1 } = {}) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion, hasTouch: density === 'touch' })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    await page.setContent(html)
    await page.evaluate((axes) => {
      document.documentElement.dir = axes.dir
      Object.assign(document.documentElement.dataset, { theme: axes.theme, density: axes.density })
      document.documentElement.style.fontSize = `${axes.textSize * 100}%`
    }, { theme, density, dir, textSize })
    await page.addScriptTag({ content: script })
    await page.waitForSelector('main')
    // A screen can start with an open overlay. The test starts when the overlay has the focus.
    await page.waitForFunction(() => {
      const overlay = document.querySelector('[role=dialog]')
      return !overlay || overlay.contains(document.activeElement)
    })
    return { page, errors }
  }
  return { browser, open }
}

/**
 * Waits until the focus is in the overlay with this name. An overlay takes the focus one frame after it opens, and a busy
 * computer gives that frame late. A key that comes before it goes to the page behind the overlay.
 */
export const focusIn = (page: Page, name: string): Promise<void> => page.getByRole('dialog', { name }).locator(':focus').waitFor({ state: 'attached' })

/** Waits for the end of the motion: a part that fades has the contrast of a different color. A spinner has no end. */
export const settled = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const ends = document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
    await Promise.allSettled(ends.map((animation) => animation.finished))
  })

/** Waits for the end of a change of the page. A sample makes it in a view transition, thus the new content comes after the press. */
export const pageChange = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => !document.activeViewTransition)
}

/**
 * The options of axe for the contrast. The usual check gives no result for a text in a box with a pseudo-element, and a
 * bottom sheet has one: the fill below its edge. Thus ignorePseudo is on. axe has no part of a set, so the other values are
 * its defaults.
 */
const CONTRAST = {
  ignoreUnicode: true,
  ignoreLength: false,
  ignorePseudo: true,
  boldValue: 700,
  boldTextPt: 14,
  largeTextPt: 18,
  contrastRatio: { normal: { expected: 4.5 }, large: { expected: 3 } },
  pseudoSizeThreshold: 0.25,
  shadowOutlineEmMax: 0.2,
  textStrokeEmMin: 0.03,
}

interface Axe {
  configure: (spec: { checks: { id: string; options: typeof CONTRAST }[] }) => void
  run: (root: Document) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }>
}

/** The violations that axe finds on the full page, with the color contrast. An open overlay is a part of the page. */
export async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axeFile })
  await settled(page)
  return page.evaluate(async (options) => {
    const { axe } = window as unknown as { axe: Axe }
    axe.configure({ checks: [{ id: 'color-contrast', options }] })
    const { violations } = await axe.run(document)
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)
  }, CONTRAST)
}

/**
 * The width of the content that the user cannot see: 0 for a screen where all fits. The window must not scroll horizontally,
 * and a box that scrolls vertically must not cut its content at the side. A sheet at Half does not scroll, but its content
 * scrolls at Full.
 */
export const horizontalOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const cuts = [...document.querySelectorAll('body *')].filter((element) => {
      const { overflowX, overflowY } = getComputedStyle(element)
      const scrolls = overflowY === 'auto' || overflowY === 'scroll' || element.matches('[data-mono="bottom-sheet"] [data-part="content"]')
      return (overflowX === 'hidden' || overflowX === 'clip') && scrolls
    })
    const wide = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth
    return Math.max(wide, ...cuts.map((element) => element.scrollWidth - element.clientWidth))
  })

/**
 * The pairs of parts that overlap: the texts and the controls in the element, but not a part in its own control. A text that
 * assistive technology does not read is a decoration. It counts too, because the user sees it. But only the icon of a control
 * must be free of it, not the full target: for example, the target of a point in a chart covers the label of the axis. A part
 * that is not visible does not count, for example a line of a text that ends with an ellipsis. In an element that scrolls,
 * each part counts.
 */
export const overlaps = (page: Page, root = 'main'): Promise<string[]> =>
  page.evaluate((selector) => {
    const CONTROL = 'a, button, input:not([type=hidden]), textarea, img, [role=img], [role=radio], [role=checkbox], [role=switch], [role=option]'
    type Kind = 'target' | 'icon' | 'part' | 'decoration'
    const parts: { element: Element; kind: Kind; name: string; rect: DOMRect }[] = []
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
    const add = (element: Element, kind: Kind, box: DOMRect, name: string, from: Element | null) => {
      const rect = visible(from, box)
      if (rect.width > 1 && rect.height > 1) parts.push({ element, kind, rect, name: name.trim().slice(0, 30) })
    }
    for (const container of document.querySelectorAll(selector)) {
      for (const control of container.querySelectorAll(CONTROL)) {
        if (!control.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        const name = control.getAttribute('aria-label') ?? control.tagName
        const kind = control.matches('input, textarea, img, [role=img]') ? 'part' : 'target'
        // A link in a text has one box for each line.
        for (const rect of control.getClientRects()) add(control, kind, rect, name, control.parentElement)
        for (const icon of control.querySelectorAll('svg')) add(icon, 'icon', icon.getBoundingClientRect(), name, icon.parentElement)
      }
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement
        if (!parent || !node.textContent?.trim()) continue
        if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        const kind = parent.closest('[aria-hidden=true]') ? 'decoration' : 'part'
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) add(parent, kind, rect, node.textContent, parent)
      }
    }
    type Part = (typeof parts)[number]
    /** The icon of a control counts only with a decoration of a different place. The target counts with each other part. */
    const counts = (a: Part, b: Part) => {
      if (a.element.contains(b.element) || b.element.contains(a.element)) return false
      const kinds = [a.kind, b.kind]
      if (!kinds.includes('decoration')) return !kinds.includes('icon')
      if (!kinds.includes('icon')) return !kinds.includes('target')
      return a.element.closest(CONTROL) !== b.element.closest(CONTROL)
    }
    const found = new Set<string>()
    parts.forEach((a, i) => {
      for (const b of parts.slice(i + 1)) {
        if (!counts(a, b)) continue
        const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left)
        const height = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
        if (width > 1 && height > 1) found.add(`${a.name} / ${b.name}`)
      }
    })
    return [...found]
  }, root)
