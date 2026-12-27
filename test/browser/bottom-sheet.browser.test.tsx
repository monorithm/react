// @vitest-environment node
// The browser test of the Bottom sheet: the real CSS (Tailwind 4 with the tokens and the geometry of the contract) in
// the Chrome of the computer. Each test name starts with the id of a clause of ir/contracts/bottom-sheet.json.
//
// Two kinds of page:
// - A static page (renderToStaticMarkup): the persistent sheet at each snap point, for the sizes, the colors, the
//   density, the direction, the widths, the focus ring, and the motion values.
// - A live page: the component in a bundle (vite) with React in the page, because the modal sheet is in a portal and
//   the drag needs the events of React. The mouse of Playwright drives the drag.
import path from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { chromium } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { build, type Rolldown } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BottomSheet, type BottomSheetProps } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
import { bundle as scriptOf, type Client, openClient } from './bundle'
import type { EarlyRouter } from './early-router'
import { buildCss } from './harness'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const PHONE = { width: 390, height: 844 }
let browser: Browser
let page: Page
let css = ''
let bundle = ''

/**
 * The live page: a bundle that renders the component with React. mountSheet(attrs, props) renders one sheet. The entry
 * is not a file of the project, thus it imports the source by its path; the paths of tsconfig.json apply in the source.
 */
const ENTRY = `
import { createElement as h } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { BottomSheet } from '${ROOT}/src/components/bottom-sheet/bottom-sheet'
import { MomentProvider } from '${ROOT}/src/contexts/moment-context'
window.__moments = []
window.mountSheet = (attrs, props) => {
  const host = document.getElementById('app')
  for (const [k, v] of Object.entries(attrs)) host.setAttribute(k, v)
  const items = Array.from({ length: 40 }, (_, i) => h('li', { key: i, style: { padding: '12px 0' } }, 'Comment ' + (i + 1)))
  const root = createRoot(host)
  // Without flushSync, the function returns before React changes the page.
  flushSync(() => root.render(
    h(MomentProvider, { onMoment: (e) => window.__moments.push({ moment: e.moment, source: e.source, t: performance.now() }) },
      h(BottomSheet, { title: 'Comments', count: 40, defaultOpen: true, footer: h('input', { 'aria-label': 'Add a comment' }), ...props },
        h('ul', null, items)))))
}
`

async function bundleEntry(): Promise<string> {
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
        name: 'sheet-entry',
        enforce: 'pre',
        resolveId: (id) => (id.endsWith('virtual:sheet-entry') ? '\0sheet-entry.js' : null),
        load: (id) => (id === '\0sheet-entry.js' ? ENTRY : null),
      },
    ],
    build: { write: false, minify: false, lib: { entry: 'virtual:sheet-entry', formats: ['iife'], name: 'SheetEntry' } },
  })) as Rolldown.RolldownOutput[] | Rolldown.RolldownOutput
  const output = Array.isArray(out) ? out[0] : out
  const chunk = output?.output.find((o) => o.type === 'chunk')
  if (!chunk || chunk.type !== 'chunk') throw new Error('No bundle')
  return chunk.code
}

/** A static page with one persistent sheet (the sheet is fixed, thus one sheet for each page). */
async function staticSheet(attrs: string, props: Partial<BottomSheetProps> = {}, viewport = PHONE): Promise<void> {
  await page.setViewportSize(viewport)
  const sheet = renderToStaticMarkup(
    <BottomSheet variant="persistent" title="Results" count={24} layout="bottom" footer={<button type="button">Show the list</button>} {...(props as object)}>
      <ul>
        <li>Shop 1</li>
        <li>Shop 2</li>
      </ul>
    </BottomSheet>,
  )
  await page.setContent(`<!doctype html><html data-theme="dark"><head><style>${css}</style></head><body style="margin:0"><div ${attrs}>${sheet}</div></body></html>`)
}

/** A live page with one modal sheet, open at Half after its entrance. */
async function liveSheet(attrs: Record<string, string>, props: Record<string, unknown> = {}, viewport = PHONE): Promise<void> {
  await page.setViewportSize(viewport)
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body style="margin:0"><button id="opener">Open</button><div id="app"></div></body></html>`)
  await page.addScriptTag({ content: bundle })
  await page.evaluate(([a, p]) => (window as unknown as { mountSheet: (a: unknown, p: unknown) => void }).mountSheet(a, p), [attrs, props] as const)
  await page.waitForSelector('[role="dialog"]')
  await page.waitForTimeout(450)
}

const rect = (selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right }
  })
const css$ = (selector: string, prop: string, pseudo?: string) =>
  page.locator(selector).first().evaluate((el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p as string).trim(), [prop, pseudo] as const)
const moments = () => page.evaluate(() => (window as unknown as { __moments: { moment: string; source: string; t: number }[] }).__moments.filter((m) => m.source === 'bottom-sheet'))
const SHEET = '[data-mono="bottom-sheet"]'

beforeAll(async () => {
  ;[css, bundle] = await Promise.all([Promise.resolve(buildCss()), bundleEntry()])
  browser = await chromium.launch({ channel: 'chrome' })
  page = await browser.newPage()
}, 120_000)

afterAll(async () => {
  await browser?.close()
})

describe('Bottom sheet in Chrome: the static page', () => {
  it('bottom-sheet/snap-values: Half is 50 % of the screen, Full is the screen less the top gap, Peek is 140 px', async () => {
    const shown: Record<string, number> = {}
    for (const snap of ['peek', 'half', 'full'] as const) {
      await staticSheet('data-density="pointer"', { snap })
      shown[snap] = PHONE.height - (await rect(SHEET)).y
    }
    expect(shown).toEqual({ peek: 140, half: PHONE.height / 2, full: PHONE.height - 16 })
  })

  it('bottom-sheet/top-gap: at Full, the top gap of 16 px stays above the sheet (the top safe area is 0 here)', async () => {
    await staticSheet('data-density="pointer"', { snap: 'full' })
    expect((await rect(SHEET)).y).toBe(16)
  })

  it('bottom-sheet/web-height: the sheet is as high as the screen area in view less the top gap', async () => {
    await staticSheet('data-density="pointer"', { snap: 'half' })
    expect((await rect(SHEET)).height).toBe(PHONE.height - 16)
    // A shorter screen area (for example with the address bar in view): the sheet and Half follow it.
    await staticSheet('data-density="pointer"', { snap: 'half' }, { width: 390, height: 700 })
    expect((await rect(SHEET)).height).toBe(700 - 16)
    expect(700 - (await rect(SHEET)).y).toBe(350)
  })

  it('bottom-sheet/handle: a bar of 36 x 4 px in line-strong with round ends, at the center, 8 px from the top edge', async () => {
    await staticSheet('data-density="pointer"')
    const sheet = await rect(SHEET)
    const handle = await rect('[data-part="handle"]')
    expect([handle.width, handle.height, handle.y - sheet.y]).toEqual([36, 4, 8])
    expect(handle.x + handle.width / 2).toBe(sheet.x + sheet.width / 2)
    expect(await css$('[data-part="handle"]', 'background-color')).toBe('rgb(72, 72, 72)')
    expect(await css$('[data-part="handle"]', 'border-top-left-radius')).toBe('999px')
  })

  it('bottom-sheet/target: the target of the handle extends past the bar: 24 px high for pointer, 44 px for touch', async () => {
    await staticSheet('data-density="pointer"')
    expect([await css$('[data-part="handle"]', 'width', '::after'), await css$('[data-part="handle"]', 'height', '::after')]).toEqual(['60px', '24px'])
    await staticSheet('data-density="touch"')
    expect([await css$('[data-part="handle"]', 'width', '::after'), await css$('[data-part="handle"]', 'height', '::after')]).toEqual(['80px', '44px'])
  })

  it('bottom-sheet/surface: the raised fill, the overlay shadow, and a radius of 16 px on the top corners only', async () => {
    await staticSheet('data-density="pointer"')
    expect(await css$(SHEET, 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await css$(SHEET, 'box-shadow')).toContain('rgba(0, 0, 0, 0.45) 0px 12px 32px 0px')
    expect([await css$(SHEET, 'border-top-left-radius'), await css$(SHEET, 'border-top-right-radius')]).toEqual(['16px', '16px'])
    expect([await css$(SHEET, 'border-bottom-left-radius'), await css$(SHEET, 'border-bottom-right-radius')]).toEqual(['0px', '0px'])
    await staticSheet('data-density="pointer" data-theme="light"')
    expect(await css$(SHEET, 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await css$('[data-part="handle"]', 'background-color')).toBe('rgb(196, 196, 196)')
  })

  it('bottom-sheet/header: title-3 in the strong weight and the strong text color; the count in the muted text color', async () => {
    await staticSheet('data-density="pointer"')
    expect(await css$('[data-part="title"]', 'font-size')).toBe('16px')
    expect(await css$('[data-part="title"]', 'font-weight')).toBe('500')
    expect(await css$('[data-part="title"]', 'color')).toBe('rgb(245, 245, 245)')
    expect(await css$('[data-part="count"]', 'color')).toBe('rgb(158, 158, 158)')
    const title = await rect('[data-part="title"]')
    const count = await rect('[data-part="count"]')
    expect(count.x).toBeGreaterThan(title.right - 1)
  })

  it('bottom-sheet/density: the handle, the radius, and the snap points are the same in touch; the title is 17 px', async () => {
    await staticSheet('data-density="touch"')
    const sheet = await rect(SHEET)
    const handle = await rect('[data-part="handle"]')
    expect([handle.width, handle.height, handle.y - sheet.y]).toEqual([36, 4, 8])
    expect(await css$(SHEET, 'border-top-left-radius')).toBe('16px')
    expect(PHONE.height - sheet.y).toBe(PHONE.height / 2)
    expect(await css$('[data-part="title"]', 'font-size')).toBe('17px')
  })

  it('bottom-sheet/direction: in right-to-left, the title is at the right of the header; the sheet comes up from the bottom', async () => {
    await staticSheet('data-density="pointer" dir="rtl"')
    const header = await rect('[data-part="header"]')
    const title = await rect('[data-part="title"]')
    const count = await rect('[data-part="count"]')
    expect(header.right - title.right).toBe(16)
    expect(count.right).toBeLessThan(title.x + 1)
    expect(PHONE.height - (await rect(SHEET)).y).toBe(PHONE.height / 2)
  })

  it('bottom-sheet/footer: the footer stays at the bottom edge of the screen at Peek, at Half, and at Full', async () => {
    for (const snap of ['peek', 'half', 'full'] as const) {
      await staticSheet('data-density="pointer"', { snap })
      expect([snap, (await rect('[data-part="footer"]')).bottom]).toEqual([snap, PHONE.height])
    }
  })

  it('bottom-sheet/width: on a wide screen the bottom sheet is 640 px wide at the center; on a phone, the full width', async () => {
    await staticSheet('data-density="pointer"', {}, { width: 1000, height: 700 })
    const wide = await rect(SHEET)
    expect([wide.width, wide.x]).toEqual([640, 180])
    await staticSheet('data-density="pointer"')
    expect((await rect(SHEET)).width).toBe(PHONE.width)
  })

  it('bottom-sheet/side-sheet: a side sheet is 400 px wide at the end side, with the full height and no handle', async () => {
    await staticSheet('data-density="pointer"', { layout: 'side' }, { width: 1000, height: 700 })
    const side = await rect(SHEET)
    expect([side.width, side.x, side.y, side.height]).toEqual([400, 600, 0, 700])
    expect(await page.locator('[data-part="handle"]').count()).toBe(0)
    await staticSheet('data-density="pointer" dir="rtl"', { layout: 'side' }, { width: 1000, height: 700 })
    expect((await rect(SHEET)).x).toBe(0)
  })

  it('bottom-sheet/focus: Tab gives the handle a ring of 2 px in the ring color, 2 px from the bar; a click gives no ring', async () => {
    await staticSheet('data-density="pointer"')
    // A click on the handle gives it the focus, with no ring.
    const handle = await rect('[data-part="handle"]')
    await page.mouse.click(handle.x + handle.width / 2, handle.y + handle.height / 2)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('handle')
    expect(await css$('[data-part="handle"]', 'outline-style')).toBe('none')
    await page.mouse.click(PHONE.width / 2, 100)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('handle')
    expect(await css$('[data-part="handle"]', 'outline-width')).toBe('2px')
    expect(await css$('[data-part="handle"]', 'outline-offset')).toBe('2px')
    expect(await css$('[data-part="handle"]', 'outline-color')).toBe('rgb(92, 163, 255)')
  })

  it('bottom-sheet/motion: the entrance is 320 ms with ease-out from the bottom edge; the exit is 200 ms with ease-in', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await staticSheet('data-density="pointer"')
    expect(await css$(SHEET, 'transition-property')).toBe('translate, opacity')
    expect(await css$(SHEET, 'transition-duration')).toBe('0.32s')
    expect(await css$(SHEET, 'transition-timing-function')).toContain('cubic-bezier(0.3, 0.7, 0.2, 1)')
    await page.locator(SHEET).evaluate((el) => el.setAttribute('data-starting-style', ''))
    // The start of the entrance: the sheet is below the bottom edge.
    await page.locator(SHEET).evaluate((el) => (el as HTMLElement).style.setProperty('transition', 'none'))
    expect((await rect(SHEET)).y).toBe(PHONE.height)
    await page.locator(SHEET).evaluate((el) => {
      el.removeAttribute('data-starting-style')
      ;(el as HTMLElement).style.removeProperty('transition')
      el.setAttribute('data-ending-style', '')
    })
    expect(await css$(SHEET, 'transition-duration')).toBe('0.2s')
    expect(await css$(SHEET, 'transition-timing-function')).toContain('cubic-bezier(0.4, 0, 1, 1)')
  })

  it('bottom-sheet/motion-reduced: with reduced motion, no slide: a fade of 150 ms in and 100 ms out', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await staticSheet('data-density="pointer"')
    expect(await css$(SHEET, 'transition-duration')).toBe('0.15s')
    await page.locator(SHEET).evaluate((el) => {
      ;(el as HTMLElement).style.setProperty('transition', 'none')
      el.setAttribute('data-starting-style', '')
    })
    // The start of the entrance: at its snap point, with an opacity of 0.
    expect(PHONE.height - (await rect(SHEET)).y).toBe(PHONE.height / 2)
    expect(await css$(SHEET, 'opacity')).toBe('0')
    await page.locator(SHEET).evaluate((el) => {
      el.removeAttribute('data-starting-style')
      ;(el as HTMLElement).style.removeProperty('transition')
      el.setAttribute('data-ending-style', '')
    })
    expect(await css$(SHEET, 'transition-duration')).toBe('0.1s')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })

  it('bottom-sheet/side-sheet-motion: a side sheet comes in from its edge; with reduced motion, it fades', async () => {
    await staticSheet('data-density="pointer"', { layout: 'side' }, { width: 1000, height: 700 })
    await page.locator(SHEET).evaluate((el) => {
      ;(el as HTMLElement).style.setProperty('transition', 'none')
      el.setAttribute('data-starting-style', '')
    })
    expect((await rect(SHEET)).x).toBe(1000)
    expect(await css$(SHEET, 'transition-duration')).toBe('0s')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect((await rect(SHEET)).x).toBe(600)
    expect(await css$(SHEET, 'opacity')).toBe('0')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    // In right-to-left, the end edge is the left edge.
    await staticSheet('data-density="pointer" dir="rtl"', { layout: 'side' }, { width: 1000, height: 700 })
    await page.locator(SHEET).evaluate((el) => {
      ;(el as HTMLElement).style.setProperty('transition', 'none')
      el.setAttribute('data-starting-style', '')
    })
    expect((await rect(SHEET)).x).toBe(-400)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect((await rect(SHEET)).x).toBe(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })
})

describe('Bottom sheet in Chrome: the live page', () => {
  it('bottom-sheet/scrim: the scrim is black at 60 % in the dark theme and #0a0a0a at 40 % in the light theme', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, { layout: 'bottom' })
    expect(await css$('[data-part="scrim"]', 'background-color')).toBe('rgba(0, 0, 0, 0.6)')
    expect(await css$('[data-part="scrim"]', 'opacity')).toBe('1')
    await liveSheet({ 'data-theme': 'light', 'data-density': 'touch' }, { layout: 'bottom' })
    expect(await css$('[data-part="scrim"]', 'background-color')).toBe('rgba(10, 10, 10, 0.4)')
  })

  it('bottom-sheet/snap-only: the modal sheet opens at Half', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, { layout: 'bottom' })
    expect(PHONE.height - (await rect(SHEET)).y).toBe(PHONE.height / 2)
    expect(await moments()).toMatchObject([{ moment: 'open' }])
  })

  it('bottom-sheet/tracking: with the mouse, the sheet follows the pointer 1 : 1 from the slop, and the scrim follows', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, { layout: 'bottom' })
    const header = await rect('[data-part="header"]')
    const x = header.x + 40
    const y = header.y + header.height / 2
    const top0 = (await rect(SHEET)).y
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 5)
    expect((await rect(SHEET)).y).toBe(top0)
    expect(await moments()).toMatchObject([{ moment: 'open' }])
    await page.mouse.move(x, y - 50)
    expect((await rect(SHEET)).y).toBe(top0 - 42)
    await page.mouse.move(x, y + 120)
    expect((await rect(SHEET)).y).toBe(top0 + 128)
    // The scrim: x / Half.
    const shown = PHONE.height - (top0 + 128)
    expect(Number(await css$('[data-part="scrim"]', 'opacity'))).toBeCloseTo(shown / (PHONE.height / 2), 2)
    expect((await moments()).map((m) => m.moment)).toEqual(['open', 'drag-start', 'threshold'])
    await page.mouse.move(x, y)
    await page.waitForTimeout(80)
    await page.mouse.up()
    await page.waitForTimeout(500)
    expect((await rect(SHEET)).y).toBe(top0)
  })

  it('bottom-sheet/release: a fling up goes to Full with spring-sheet; snap comes at the contact, before the settle', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, { layout: 'bottom' })
    const header = await rect('[data-part="header"]')
    const x = header.x + 40
    const y = header.y + header.height / 2
    await page.mouse.move(x, y)
    // Each event has its own time, 8 ms after the one before. Thus a slow computer does not change the velocity.
    const cdp = await page.context().newCDPSession(page)
    const start = Date.now() / 1000
    const send = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', i: number) =>
      cdp.send('Input.dispatchMouseEvent', { type, x, y: y - Math.min(i, 8) * 12, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: start + i * 0.008 })
    await send('mousePressed', 0)
    for (let i = 1; i <= 8; i++) await send('mouseMoved', i)
    // The time of the release comes from the page: the way of the event to a slow computer does not count.
    await page.evaluate(() => addEventListener('pointerup', () => (document.body.dataset.released = String(performance.now())), { once: true, capture: true }))
    await send('mouseReleased', 9)
    // During the spring, the sheet is between the release position and Full.
    await page.waitForTimeout(60)
    const mid = (await rect(SHEET)).y
    expect(mid).toBeGreaterThan(16)
    await page.waitForTimeout(600)
    expect((await rect(SHEET)).y).toBe(16)
    expect(await page.locator(SHEET).getAttribute('data-snap')).toBe('full')
    const list = await moments()
    expect(list.map((m) => m.moment)).toEqual(['open', 'drag-start', 'snap'])
    // The contact of a move of this length with the fling velocity is less than the settle time.
    const released = Number(await page.evaluate(() => document.body.dataset.released))
    expect((list[2]?.t ?? 0) - released).toBeGreaterThan(0)
    expect((list[2]?.t ?? 0) - released).toBeLessThan(372 + 50)
  })

  it('bottom-sheet/rubber-band: past Full, the sheet moves one third of the pointer distance, then goes back to Full', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, { layout: 'bottom', snap: undefined })
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(600)
    expect((await rect(SHEET)).y).toBe(16)
    const header = await rect('[data-part="header"]')
    const x = header.x + 40
    const y = header.y + header.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 98)
    expect((await rect(SHEET)).y).toBeCloseTo(16 - 30, 0)
    await page.waitForTimeout(80)
    await page.mouse.up()
    await page.waitForTimeout(600)
    expect((await rect(SHEET)).y).toBe(16)
  })

  it('bottom-sheet/close-line: a drag down past the close line closes the sheet with spring-sheet; close comes at the release', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, { layout: 'bottom' })
    const header = await rect('[data-part="header"]')
    const x = header.x + 40
    const y = header.y + header.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    // Half is 422 px. The close line is at 316.5 px: down 120 px less the slop is at 310 px.
    await page.mouse.move(x, y + 60)
    await page.mouse.move(x, y + 120)
    await page.waitForTimeout(80)
    await page.mouse.up()
    expect((await moments()).map((m) => m.moment)).toEqual(['open', 'drag-start', 'threshold', 'close'])
    await page.waitForTimeout(800)
    expect(await page.locator('[role="dialog"]').count()).toBe(0)
  })

  it('bottom-sheet/header: in right-to-left, the title is at the right and the close button at the left', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch', dir: 'rtl' }, { layout: 'bottom' })
    const title = await rect('[data-part="title"]')
    const close = await rect('[role="dialog"] [data-mono="icon-button"]')
    expect(close.right).toBeLessThan(title.x)
    expect(close.width).toBeGreaterThanOrEqual(44)
  })

  it('bottom-sheet/web: from 768 px, the layout auto shows a side sheet with no scrim', async () => {
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'pointer' }, {}, { width: 1024, height: 700 })
    expect(await page.locator(SHEET).getAttribute('data-layout')).toBe('side')
    expect(await page.locator('[data-part="scrim"]').count()).toBe(0)
    await liveSheet({ 'data-theme': 'dark', 'data-density': 'touch' }, {}, { width: 767, height: 700 })
    expect(await page.locator(SHEET).getAttribute('data-layout')).toBe('bottom')
  })
})

it('bottom-sheet/web-back: each component and each provider loads the first listener of popstate, also in a part of an app with no sheet', async () => {
  const names = Object.keys(await import('../../src/index')).filter((name) => /^[A-Z]/.test(name))
  // One entry for each: a bundler can drop an import that has only a side effect (sideEffects in package.json).
  const { output } = (await build({
    configFile: false,
    root: ROOT,
    logLevel: 'silent',
    resolve: { alias: [{ find: /^@monorithm\/react\//, replacement: `${ROOT}/src/` }] },
    plugins: [
      {
        name: 'one-export',
        enforce: 'pre',
        resolveId: (id) => (names.includes(id) ? `\0${id}` : null),
        load: (id) => (id.startsWith('\0') && names.includes(id.slice(1)) ? `import { ${id.slice(1)} } from '${ROOT}/src/index'\nwindow.part = ${id.slice(1)}` : null),
      },
    ],
    build: { write: false, minify: false, rolldownOptions: { input: names } },
  })) as Rolldown.RolldownOutput
  const chunks = output.filter((o) => o.type === 'chunk')
  /** The code of a chunk, with the code that it loads at the start. */
  const codeOf = (file: string, done = new Set<string>()): string => {
    const chunk = chunks.find((o) => o.fileName === file)
    if (!chunk || done.has(file)) return ''
    done.add(file)
    return chunk.code + chunk.imports.map((next) => codeOf(next, done)).join('')
  }
  const entries = chunks.filter((o) => o.isEntry)
  expect(entries.length).toBe(names.length)
  expect(entries.filter((o) => !codeOf(o.fileName).includes('"popstate"')).map((o) => o.name)).toEqual([])
})

it('bottom-sheet/web-back: a bundler keeps the entry preroute, which an app imports with no name', async () => {
  // It drops the import if sideEffects in package.json does not name the entry. The first part of the app then has no listener.
  expect(await scriptOf("import '@monorithm/react/preroute'")).toContain('addEventListener("popstate"')
})

/** Sheets with contents of different heights. Each test opens one sheet with its trigger, in its own page. */
const CONTENTS = `
import { early } from './early-router'
import { useRef, useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
Object.assign(window, { early })
const rows = (n) => Array.from({ length: n }, (_, i) => <div key={i} style={{ height: 50 }}><button style={{ height: 44 }} onClick={() => (window.pressed = i + 1)}>Row {i + 1}</button></div>)
const Sheet = ({ name, children, ...rest }) => <BottomSheet title={name} layout="bottom" trigger={<button>{name}</button>} {...rest}>{children}</BottomSheet>
const send = <button style={{ height: 44 }}>Send</button>
function Search() {
  const field = useRef(null)
  return <Sheet name="Search" initialFocus={field}><div style={{ height: 900 }}><input ref={field} aria-label="Find" /></div></Sheet>
}
function Refused() {
  const [open, setOpen] = useState(false)
  return <Sheet name="Refused" open={open} onOpenChange={(next) => (window.asked = (window.asked ?? 0) + 1, next && setOpen(true))}>{rows(40)}</Sheet>
}
const Brief = () => {
  const [open, setOpen] = useState(false)
  return <><button type="button" onClick={() => setOpen(true)}>Brief</button>{open ? <BottomSheet title="Brief" layout="auto" open onOpenChange={setOpen}>{rows(3)}</BottomSheet> : null}</>
}
// Sheets above each other. The app closes two of them at the same time. A button tells the number of the sheets after its press.
const pile = [['One', { Second: 2 }], ['Two', { Third: 3, 'Close all': 0 }], ['Three', { Fourth: 4, 'Close two': 1 }], ['Four', { 'Close the top two': 2 }]]
const Pile = () => {
  const [open, setOpen] = useState(0)
  const press = (name, to) => <button key={name} type="button" onClick={() => setOpen(to)}>{name}</button>
  return <>{press('First', 1)}{pile.map(([title, buttons], i) => <BottomSheet key={title} title={title} layout="auto" open={open > i} onOpenChange={() => setOpen(i)}>{Object.entries(buttons).map(([name, to]) => press(name, to))}</BottomSheet>)}</>
}
const cells = {
  short: <Sheet name="Short">{rows(3)}</Sheet>,
  medium: <Sheet name="Medium" footer={send}>{rows(9)}</Sheet>,
  long: <Sheet name="Long" footer={send}>{rows(40)}</Sheet>,
  full: <Sheet name="Options" defaultSnap="full" footer={send}>{rows(9)}</Sheet>,
  field: <Sheet name="Edit"><div style={{ height: 600 }}><input aria-label="Name" /></div></Sheet>,
  form: <Sheet name="Form" footer={send}>{Array.from({ length: 8 }, (_, i) => <label key={i} style={{ display: 'block', height: 76 }}>Label {i + 1}<input style={{ display: 'block', height: 44 }} /></label>)}</Sheet>,
  note: <Sheet name="Note" footer={<input aria-label="Add a note" />}>{rows(3)}</Sheet>,
  search: <Search />,
  refused: <Refused />,
  side: <Sheet name="Side" layout="auto">{rows(3)}</Sheet>,
  // The app renders this sheet only while it is open.
  brief: <Brief />,
  pile: <Pile />,
}
`
/** An app that imports the entry preroute, starts its router, and then loads its first component of the package: the sheet. */
const PREROUTE = `
import { early } from './preroute-router'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
Object.assign(window, { early })
const cells = { side: <BottomSheet title="Side" trigger={<button>Side</button>}>In stock</BottomSheet> }
`
/** Chrome with no screen has no keyboard. The page gives the change of the visual viewport that a phone gives. */
const KEYBOARD = `<script>
const viewport = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 })
Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
window.keyboard = (height) => { viewport.height = innerHeight - height; viewport.dispatchEvent(new Event('resize')) }
</script>`

describe('Bottom sheet in Chrome: the height of the content', () => {
  let client: Client
  beforeAll(async () => {
    const cells = Object.fromEntries(['short', 'medium', 'long', 'full', 'field', 'form', 'note', 'search', 'refused', 'side', 'brief', 'pile'].map((id) => [id, 'data-density="touch"']))
    client = await openClient(cells, CONTENTS, KEYBOARD)
  }, 60_000)
  afterAll(() => client?.browser.close())

  /** Opens one sheet on a phone. The page records the smallest top of the sheet in each frame. */
  async function openSheet(name: string) {
    const phone = await client.open({ ...PHONE, hasTouch: true })
    await phone.evaluate(() => {
      const look = () => {
        const sheet = document.querySelector('[role="dialog"]')
        const w = window as unknown as { highest: number }
        if (sheet) w.highest = Math.min(w.highest ?? Infinity, sheet.getBoundingClientRect().top)
        requestAnimationFrame(look)
      }
      look()
    })
    await phone.getByRole('button', { name, exact: true }).tap()
    const sheet = phone.getByRole('dialog')
    /** The height in view, after the motion. The sheet goes through a correct place at the start of a wrong motion. */
    const rest = async () => {
      const top = () => sheet.evaluate((el) => Math.round(innerHeight - el.getBoundingClientRect().top))
      let last = -1
      for (let now = await top(); now !== last; now = await top()) {
        last = now
        await phone.waitForTimeout(200)
      }
      return last
    }
    const part = (id: string) => sheet.locator(`[data-part="${id}"]`).first().evaluate((el) => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, height: el.getBoundingClientRect().height }))
    const line = (id: 'header' | 'footer') => sheet.locator(`[data-part="${id}"]`).evaluate((el, pseudo) => getComputedStyle(el, pseudo).display, id === 'header' ? '::after' : '::before')
    return { phone, sheet, rest, part, line }
  }

  it('bottom-sheet/short-content: the sheet is as high as its handle, its header, and its content, and it does not go higher', async () => {
    const { phone, sheet, rest, part, line } = await openSheet('Short')
    const height = await rest()
    const last = await phone.getByRole('button', { name: 'Row 3' }).locator('..').boundingBox()
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBe(PHONE.height)
    expect(height).toBe(Math.round((await part('handle-row')).height + (await part('header')).height + 150))
    expect(await phone.evaluate(() => innerHeight - (window as unknown as { highest: number }).highest)).toBe(height)
    expect(await sheet.getAttribute('data-snap')).toBe('half')
    expect(await line('header')).toBe('none')
  })

  it('bottom-sheet/short-content and bottom-sheet/lines: Full is the height of a content that is higher than Half', async () => {
    const { phone, sheet, rest, part, line } = await openSheet('Medium')
    expect(await rest()).toBe(PHONE.height / 2)
    expect([await line('header'), await line('footer')]).toEqual(['block', 'block'])
    const color = (id: string, pseudo: string, side: string) => sheet.locator(`[data-part="${id}"]`).evaluate((el, [p, s]) => getComputedStyle(el, p).getPropertyValue(`border-${s}-color`), [pseudo, side])
    const subtle = await phone.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'var(--mono-color-role-line-subtle)'
      return getComputedStyle(probe).color
    })
    expect(await color('header', '::after', 'bottom')).toBe(subtle)
    expect(await color('footer', '::before', 'top')).toBe(subtle)
    await phone.getByRole('button', { name: 'Resize the sheet' }).tap()
    const height = await rest()
    expect(await sheet.getAttribute('data-snap')).toBe('full')
    expect(height).toBe(Math.round((await part('handle-row')).height + (await part('header')).height + 450 + (await part('footer')).height))
    expect((await phone.getByRole('button', { name: 'Row 9' }).locator('..').boundingBox())?.y).toBe((await part('footer')).top - 50)
    expect([await line('header'), await line('footer')]).toEqual(['none', 'none'])
  })

  it('bottom-sheet/snap-only: a sheet of the options opens at Full, at the height of its content', async () => {
    const { sheet, rest, part } = await openSheet('Options')
    expect(await rest()).toBe(Math.round((await part('handle-row')).height + (await part('header')).height + 450 + (await part('footer')).height))
    expect(await sheet.getAttribute('data-snap')).toBe('full')
  })

  it('bottom-sheet/focus-view: Tab to a control behind the footer or below the screen: the sheet shows it', async () => {
    const { phone, sheet, rest, part } = await openSheet('Long')
    await rest()
    const inView = async (name: string) => {
      await rest()
      const at = await phone.getByRole('button', { name, exact: true }).boundingBox()
      expect(at?.y).toBeGreaterThanOrEqual((await part('header')).bottom)
      expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual((await part('footer')).top)
      return sheet.getAttribute('data-snap')
    }
    // The first row that is not above the footer. The test finds it before the focus moves the sheet and its rows.
    const footer = (await part('footer')).top
    const bottomOf = async (n: number) => {
      const at = await phone.getByRole('button', { name: `Row ${n}`, exact: true }).boundingBox()
      return (at?.y ?? 0) + (at?.height ?? 0)
    }
    let row = 1
    while (row < 40 && (await bottomOf(row)) <= footer) row += 1
    expect(row).toBeGreaterThan(2)
    // The close button, then the rows.
    await phone.keyboard.press('Tab')
    for (let n = 1; n < row; n++) {
      await phone.keyboard.press('Tab')
      expect(await sheet.getAttribute('data-snap'), `Row ${n}`).toBe('half')
    }
    await phone.keyboard.press('Tab')
    expect(await inView(`Row ${row}`)).toBe('full')
    // The last row is out of view also at Full: the content scrolls to it.
    await phone.getByRole('button', { name: 'Send' }).focus()
    await phone.keyboard.press('Shift+Tab')
    expect(await inView('Row 40')).toBe('full')
  })

  it('bottom-sheet/focus-view: a press on a control that is partly in view operates it, and the sheet stays at Half', async () => {
    const { phone, sheet, rest, part } = await openSheet('Long')
    await rest()
    const footer = (await part('footer')).top
    const rowTop = async (n: number) => (await phone.getByRole('button', { name: `Row ${n}`, exact: true }).boundingBox())?.y ?? 0
    let row = 1
    while ((await rowTop(row)) + 44 <= footer) row += 1
    const top = await rowTop(row)
    expect(top).toBeLessThan(footer - 2)
    await phone.mouse.click(30, (top + footer) / 2)
    expect(await phone.evaluate(() => (window as unknown as { pressed: number }).pressed)).toBe(row)
    await rest()
    expect(await sheet.getAttribute('data-snap')).toBe('half')
  })

  it('bottom-sheet/focus-open: the field of the app gets the focus at the open, and the sheet goes to Full', async () => {
    const { phone, sheet, rest } = await openSheet('Search')
    await rest()
    expect(await phone.getByLabel('Find').evaluate((el) => el === document.activeElement)).toBe(true)
    expect(await sheet.getAttribute('data-snap')).toBe('full')
  })

  it('bottom-sheet/keyboard-order: the sheet is between the top gap and the keyboard, also after the keyboard closes', async () => {
    const { phone, sheet, rest } = await openSheet('Edit')
    const edges = () => sheet.evaluate((el) => [el.getBoundingClientRect().top, el.getBoundingClientRect().bottom].map(Math.round))
    await phone.getByLabel('Name').focus()
    for (const height of [336, 300, 0]) {
      await phone.evaluate((px) => (window as unknown as { keyboard: (px: number) => void }).keyboard(px), height)
      await rest()
      // The content has 600 px: with the keyboard, the sheet is at the top gap. With no keyboard, its last pixel is at the edge.
      const [top, bottom] = (await edges()) as [number, number]
      if (height) expect([top, bottom], `a keyboard of ${height} px`).toEqual([16, PHONE.height - height])
      else expect(top).toBeGreaterThan(16)
    }
  })

  it('bottom-sheet/focus-field: above the keyboard, the field is in the middle of the content, with its label and the next field in view', async () => {
    const { phone, rest, part } = await openSheet('Form')
    await phone.getByLabel('Label 4').focus()
    await phone.evaluate(() => (window as unknown as { keyboard: (px: number) => void }).keyboard(336))
    await rest()
    const [content, header, footer] = [await part('content'), await part('header'), await part('footer')]
    const [label, field, next] = [await phone.getByText('Label 4').boundingBox(), await phone.getByLabel('Label 4').boundingBox(), await phone.getByLabel('Label 5').boundingBox()]
    expect((field?.y ?? 0) + 22).toBeCloseTo((content.top + content.bottom) / 2, 0)
    expect(label?.y).toBeGreaterThanOrEqual(header.bottom)
    expect(next?.y).toBeLessThan(footer.top)
    // The first and the last field stay where the content ends.
    await phone.getByLabel('Label 8').focus()
    await phone.evaluate(() => (window as unknown as { keyboard: (px: number) => void }).keyboard(300))
    await rest()
    const last = await phone.getByLabel('Label 8').boundingBox()
    expect((last?.y ?? 0) + 44).toBeLessThanOrEqual((await part('footer')).top)
  })

  it('bottom-sheet/keyboard-order: a short sheet with an input goes up by the height of the keyboard', async () => {
    const { phone, rest, part } = await openSheet('Note')
    const height = await rest()
    await phone.getByLabel('Add a note').focus()
    await phone.evaluate(() => (window as unknown as { keyboard: (px: number) => void }).keyboard(336))
    expect(await rest()).toBe(height + 336)
    expect((await part('footer')).bottom).toBe(PHONE.height - 336)
    // The rows stay between the header and the footer.
    expect((await phone.getByRole('button', { name: 'Row 1' }).boundingBox())?.y).toBeGreaterThanOrEqual((await part('header')).bottom)
    await phone.evaluate(() => (window as unknown as { keyboard: (px: number) => void }).keyboard(0))
    expect(await rest()).toBe(height)
  })

  it('bottom-sheet/close-refused: a sheet that the app keeps open comes back after a drag, and it can move again', async () => {
    const { phone, rest, part } = await openSheet('Refused')
    expect(await rest()).toBe(PHONE.height / 2)
    for (const times of [2, 3]) {
      const { top } = await part('header')
      await phone.mouse.move(100, top + 10)
      await phone.mouse.down()
      await phone.mouse.move(100, top + 120, { steps: 4 })
      await phone.mouse.move(100, top + 300, { steps: 4 })
      await phone.mouse.up()
      await expect.poll(() => phone.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(times)
      expect(await rest()).toBe(PHONE.height / 2)
    }
  })

  it('bottom-sheet/web-back: the page next to a side sheet keeps its scroll position when the sheet closes', async () => {
    const { page } = await sideApp()
    const at = () => page.evaluate(() => [scrollY, history.scrollRestoration, history.length])
    const [, , entries] = await at()
    const ways = [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Close' }).click(), () => page.goBack()]
    for (const [i, close] of ways.entries()) {
      await page.getByRole('button', { name: 'Side', exact: true }).click()
      await page.getByRole('dialog').waitFor()
      // The trigger stays in view, thus the return of the focus does not move the page.
      const y = 20 + i * 10
      await page.evaluate((top) => scrollTo(0, top), y)
      await close()
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await page.waitForTimeout(100)
      expect(await at()).toEqual([y, 'auto', Number(entries) + 1])
    }
    // The last way is Back: the page is at its own entry at once, not at a new entry of the sheet that closed.
    expect(await page.evaluate(() => history.state)).toBe(null)
    // The browser still brings back the position after a different page of the app.
    await page.evaluate(() => (scrollTo(0, 900), history.pushState({}, ''), scrollTo(0, 0)))
    await page.goBack()
    await expect.poll(at).toEqual([900, 'auto', Number(entries) + 1])
  })

  /**
   * A page with a side sheet, and an app with more pages: each one is an entry of the history with its own scroll position. The
   * page has an address: a page with no address cannot load again, and it has no history in WebKit. A browser before 2026 can have
   * no Navigation API. With isOldRouter, the router starts before the first component of the package loads. The last argument is the
   * client of a different app.
   */
  async function sideApp(only?: string[], hasNavigation = true, isOldRouter = false, from = client) {
    const first = await from.open()
    const script = await first.evaluate(() => {
      // The app is the largest script. It must not run in the head, where the body is not there.
      const app = [...document.scripts].reduce((a, b) => (b.text.length > a.text.length ? b : a))
      app.remove()
      return app.text
    })
    const html = await first.content()
    await first.close()
    const page = await from.browser.newPage({ viewport: { width: 1024, height: 600 } })
    if (!hasNavigation) await page.addInitScript(() => void Object.defineProperty(window, 'navigation', { value: undefined }))
    await page.route('http://sheet.test/**', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    const start = async () => {
      if (only) await page.evaluate((ids) => void Object.assign(window, { only: ids }), only)
      await page.addScriptTag({ content: script })
      await page.evaluate(() => (document.body.style.minHeight = '3000px'))
    }
    await page.goto('http://sheet.test/')
    if (isOldRouter)
      await page.evaluate(() => {
        addEventListener('popstate', () => (window as { old?: () => void }).old?.())
        history.pushState = history.pushState.bind(history)
      })
    await start()
    return {
      page,
      reload: async () => {
        await page.reload()
        await start()
      },
      /** The entry `list` has no state. A different state shows that the page is still at the entry of a sheet. */
      at: () =>
        page.evaluate(() => {
          const state = history.state as { page?: string } | null
          return [scrollY, history.scrollRestoration, state ? (state.page ?? 'sheet') : 'list']
        }),
      openSide: async () => {
        await page.getByRole('button', { name: 'Side', exact: true }).click()
        await page.getByRole('dialog').waitFor()
      },
      /** The app goes to a different page from the position y. */
      visit: (y: number) => page.evaluate((top) => (scrollTo(0, top), history.pushState({ page: 'next' }, ''), scrollTo(0, 0)), y),
    }
  }

  it('bottom-sheet/web-back: after a visit to a page from an open sheet, the browser still brings back each position', async () => {
    const { page, at, openSide, visit } = await sideApp()
    await openSide()
    // A link in the sheet to a part of the address (#next): the browser adds the entry and sends a popstate. The sheet closes
    // with the page of the list.
    await page.evaluate(() => (scrollTo(0, 30), (location.hash = 'next')))
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    // One Back goes past the entry of the sheet, and one Forward too.
    await page.goBack()
    await expect.poll(at).toEqual([30, 'auto', 'list'])
    const hash = () => page.evaluate(() => location.hash)
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(500)
    expect(await hash()).toBe('#next')
    await page.goBack({ waitUntil: 'commit' })
    await expect.poll(at).toEqual([30, 'auto', 'list'])
    expect(await hash()).toBe('')
    for (const y of [800, 700]) {
      await visit(y)
      await page.goBack()
      await expect.poll(at).toEqual([y, 'auto', 'list'])
    }
  })

  it('bottom-sheet/web-back: a page that the app opens immediately after the close stays, and Back gives the position', async () => {
    for (const way of ['timer', 'microtask'] as const) {
      const { page, at, openSide } = await sideApp()
      await openSide()
      await page.evaluate((when) => {
        scrollTo(0, 40)
        const next = () => (history.pushState({ page: 'next' }, ''), scrollTo(0, 0))
        document.querySelector<HTMLElement>('[role="dialog"] [data-mono="icon-button"]')!.click()
        if (when === 'timer') setTimeout(next)
        else queueMicrotask(next)
      }, way)
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await page.waitForTimeout(300)
      expect([way, ...(await at())]).toEqual([way, 0, 'auto', 'next'])
      await page.goBack()
      await expect.poll(at, { message: way }).toEqual([40, 'auto', 'list'])
    }
  })

  it('bottom-sheet/web-back: a Back immediately after the close goes to the page before', async () => {
    for (const way of ['app', 'user'] as const) {
      const { page, at, openSide, visit } = await sideApp()
      await visit(50)
      await openSide()
      // A button of the app closes the sheet and goes back, or the user presses Escape and then Back.
      if (way === 'app') await page.evaluate(() => (document.querySelector<HTMLElement>('[role="dialog"] [data-mono="icon-button"]')!.click(), history.back()))
      else {
        await page.keyboard.press('Escape')
        await page.goBack()
      }
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await expect.poll(at, { message: way }).toEqual([50, 'auto', 'list'])
      await page.waitForTimeout(700)
      expect([way, ...(await at())]).toEqual([way, 50, 'auto', 'list'])
    }
  })

  it.each([
    ['one Back goes to the page before', ['First', 'Second', 'Close all'], [0, 100, 300, 900], 'list', 0],
    ['one Back closes the sheet below them', ['First', 'Second', 'Third', 'Close two'], [0, 100, 300, 900], 'next', 0],
    ['one Back closes only the first one of two sheets below them', ['First', 'Second', 'Third', 'Fourth', 'Close the top two'], [100, 900], 'next', 1],
    ['one Back closes a sheet that opens again at once', ['First', 'Second', 'Close all', 'First'], [0, 900], 'next', 0],
  ])('bottom-sheet/web-back: after two sheets close together, %s', async (_, names, waits, to, left) => {
    // One page for each wait. They run at the same time.
    const seen = await Promise.all(
      waits.map(async (wait) => {
        const { page, at, visit } = await sideApp(['pile'])
        await visit(60)
        for (const [i, name] of names.entries()) {
          const button = page.getByRole('button', { name, exact: true, includeHidden: true })
          // The first sheet opens again while the sheets go away. The user cannot press its button then, but the app can open it.
          if (names.indexOf(name) < i) await button.evaluate((el: HTMLElement) => el.click())
          else await button.click()
          if (!name.startsWith('Close')) await page.waitForTimeout(500)
        }
        await page.waitForTimeout(wait)
        await page.goBack({ waitUntil: 'commit' })
        // A second step back comes at the latest at this time.
        await page.waitForTimeout(1000)
        const [y, ...place] = await at()
        const result = [wait, await page.getByRole('dialog').count(), to === 'list' ? y : 60, ...place]
        await page.close()
        return result
      }),
    )
    expect(seen).toEqual(waits.map((wait) => [wait, left, 60, 'auto', to]))
  })

  /**
   * The small router of an app. A route change loads its next page, and a popstate stops it, as in the usual routers. It also
   * counts the popstates that it gets.
   */
  const addRouter = (page: Page) =>
    page.evaluate(() => {
      const router = {
        page: 'list',
        steps: 0,
        load: 0,
        go: (to: string) => {
          router.page = to
          history.pushState({ page: to }, '')
        },
      }
      const { early } = window as unknown as { early: EarlyRouter }
      early.onStep = () => {
        router.page = (history.state as { page?: string } | null)?.page ?? 'list'
        router.steps += 1
        clearTimeout(router.load)
      }
      Object.assign(window, { router })
    })
  const close = (page: Page) => page.getByRole('button', { name: 'Close' }).click()

  it('bottom-sheet/web-back: a route change that loads for a long time continues when a sheet closes', async () => {
    const { page, at, openSide } = await sideApp()
    await openSide()
    await addRouter(page)
    // A button of the sheet closes it and starts the route change.
    await page.evaluate(() => {
      const { router } = window as unknown as { router: { load: number; go: (to: string) => void } }
      document.querySelector<HTMLElement>('[role="dialog"] [data-mono="icon-button"]')!.click()
      router.load = window.setTimeout(() => router.go('next'), 900)
    })
    await page.waitForTimeout(1200)
    expect((await at())[2]).toBe('next')
    // The step from the entry of the sheet is not a step of the app.
    expect(await page.evaluate(() => (window as unknown as { router: { steps: number } }).router.steps)).toBe(0)
    await page.goBack({ waitUntil: 'commit' })
    await expect.poll(async () => (await at())[2]).toBe('list')
    expect(await page.evaluate(() => (window as unknown as { router: { steps: number } }).router.steps)).toBe(1)
  })

  it('bottom-sheet/web-back: the router of the app shows the page of the address when it adds a page at the moment of the step back', async () => {
    const { page, at, openSide } = await sideApp()
    await openSide()
    await addRouter(page)
    // The browser goes back from the new page at once. Thus the router must get the popstate.
    await page.evaluate(() => {
      const { router } = window as unknown as { router: { go: (to: string) => void } }
      const back = history.back.bind(history)
      history.back = () => {
        history.back = back
        back()
        router.go('next')
      }
    })
    await close(page)
    await page.waitForTimeout(1200)
    expect(await page.evaluate(() => (window as unknown as { router: { page: string } }).router.page)).toBe((await at())[2])
  })

  it.each(['replaceState', 'pushState'] as const)('bottom-sheet/web-back: an address that the app writes a short time after the close stays, with %s', async (method) => {
    const waits = [0, 200, 450]
    const seen = await Promise.all(
      waits.map(async (wait) => {
        const { page, at, openSide, visit } = await sideApp()
        const look = async () => [await page.evaluate(() => location.search), (await at())[2]]
        await visit(0)
        await openSide()
        // An app can keep the state of the entry: then the state still has the key of the sheet. The page closes the sheet and
        // starts the timer in one task. Thus the address comes before the sheet removes its entry, also on a slow computer.
        await page.evaluate(
          ([name, ms]) => {
            document.querySelector<HTMLElement>('[role="dialog"] [data-mono="icon-button"]')!.click()
            setTimeout(() => history[name](history.state, '', '?color=red'), ms)
          },
          [method, wait] as const,
        )
        await page.waitForTimeout(wait + 900)
        const result = [await look()]
        // The next Back is for this address, and the one after it goes to the page before.
        for (let i = 0; i < 2; i += 1) {
          await page.goBack({ waitUntil: 'commit' })
          await page.waitForTimeout(700)
          result.push(await look())
        }
        await page.close()
        return result
      }),
    )
    // The entry with the new address has the state that the app kept: the page `next`.
    expect(seen).toEqual(waits.map(() => [['?color=red', 'next'], ['', 'next'], ['', 'list']]))
  })

  it('bottom-sheet/web-back: a Back immediately after the app wrote a new address goes to the address before', async () => {
    const { page, at, openSide, visit } = await sideApp()
    await visit(0)
    await openSide()
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('[role="dialog"] [data-mono="icon-button"]')!.click()
      setTimeout(() => {
        history.replaceState(history.state, '', '?color=red')
        history.back()
      })
    })
    await page.waitForTimeout(900)
    expect([await page.evaluate(() => location.search), (await at())[2]]).toEqual(['', 'next'])
  })

  interface App {
    page: string
    index: number
    steps: number
    asks: boolean
    leave: () => void
    go: (to: string, state?: object) => void
  }
  /**
   * An app with the guard of React Router (useBlocker), for a form that is not saved: at a step to a different page, the router goes
   * back to the form and asks the user. A guard can also be only true or false. It then also stops a step with no change of the
   * index, and history.go(0) loads the document again. With isOld, the router is the one from before the package.
   */
  const addGuard = (page: Page, isSimple = false, isOld = false) =>
    page.evaluate(([simple, old]) => {
      const now = () => ({ page: 'list', index: 0, ...(history.state as { page?: string; index?: number } | null) })
      let comesBack: (() => void) | undefined
      let leaves = false
      const app: App = {
        ...now(),
        steps: 0,
        asks: false,
        leave: () => {},
        go: (to, state) => {
          Object.assign(app, { page: to, index: app.index + 1 })
          history.pushState({ ...state, page: to, index: app.index }, '')
        },
      }
      const step = () => {
        app.steps += 1
        const { page: to, index } = now()
        const steps = index - app.index
        app.index = index
        if (comesBack) {
          comesBack()
          comesBack = undefined
        } else if (!leaves && (simple || (app.page === 'form' && to !== 'form'))) {
          const back = new Promise<void>((resolve) => (comesBack = resolve))
          history.go(-steps)
          app.asks = true
          app.leave = () => {
            leaves = true
            void back.then(() => history.go(steps))
          }
        } else {
          leaves = false
          app.page = to
        }
      }
      if (old) Object.assign(window, { old: step })
      else (window as unknown as { early: EarlyRouter }).early.onStep = step
      Object.assign(window, { app })
    }, [isSimple, isOld] as const)
  /** In the page: the button that closes the sheet, and the app does its work in the same task. */
  const closeAnd = (page: Page, work: 'form' | 'photo' | 'next') =>
    page.evaluate((to) => {
      document.querySelector<HTMLElement>('[role="dialog"] [data-mono="icon-button"]')!.click()
      const { app } = window as unknown as { app: App }
      if (to === 'photo') history.pushState({ ...history.state, photo: true }, '')
      else app.go(to)
    }, work)
  const look = (page: Page) =>
    page.evaluate(() => {
      const { app } = window as unknown as { app?: App }
      const { photo, tab } = (history.state ?? {}) as { photo?: boolean; tab?: number }
      return app ? { page: app.page, asks: app.asks, steps: app.steps, tab, photo } : 'a new document'
    })
  const goBack = async (page: Page) => {
    await page.goBack({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
  }

  it.each([true, false])('bottom-sheet/web-back: a sheet opens a form with a guard. Back asks the user, and the answer operates (the user leaves: %s)', async (leaves) => {
    const { page, openSide } = await sideApp()
    await addGuard(page)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('next'))
    await openSide()
    await closeAnd(page, 'form')
    await page.waitForTimeout(700)
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'form', asks: true })
    await page.evaluate((all) => {
      const { app } = window as unknown as { app: App }
      app.asks = false
      if (all) app.leave()
    }, leaves)
    await page.waitForTimeout(700)
    expect(await look(page)).toMatchObject({ page: leaves ? 'next' : 'form', asks: false })
    await goBack(page)
    expect(await look(page)).toMatchObject(leaves ? { page: 'list', asks: false } : { page: 'form', asks: true })
  })

  it.each([
    ['Back', true],
    ['the button', true],
    ['Back', false],
    ['the button', false],
  ])('bottom-sheet/web-back: a sheet over a form with a guard closes with %s: the router gets no popstate, and the form stays (Navigation API: %s)', async (way, hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page, true)
    await openSide()
    if (way === 'Back') await page.goBack({ waitUntil: 'commit' })
    else await close(page)
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.waitForTimeout(900)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 0 })
  })

  it.each(['Back', 'the button'])('bottom-sheet/web-back: a router with a guard starts before the package, and a sheet closes with %s: the document does not load again, and the next Back asks', async (way) => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await addGuard(page, true, true)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('form'))
    await openSide()
    if (way === 'Back') await page.goBack({ waitUntil: 'commit' })
    else await close(page)
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.waitForTimeout(900)
    // In Chrome, the guard gets this step, and it asks. The form keeps its values, and the user stays.
    expect(await look(page)).toMatchObject({ page: 'form' })
    await page.evaluate(() => void ((window as unknown as { app: App }).app.asks = false))
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'form', asks: true })
    expect(await page.evaluate(() => (history.state as { page: string }).page)).toBe('form')
  })

  describe('an app that imports the entry preroute', () => {
    let app: Client
    beforeAll(async () => {
      app = await openClient({ side: '' }, PREROUTE)
    }, 60_000)
    afterAll(() => app?.browser.close())

    it.each(['Back', 'the button'])('bottom-sheet/web-back: the entry preroute is before the router, and a sheet closes with %s: the router does not get this step, and its guard asks only at the next Back', async (way) => {
      const { page, openSide } = await sideApp(undefined, true, false, app)
      await addGuard(page, true)
      await page.evaluate(() => (window as unknown as { app: App }).app.go('form'))
      await openSide()
      if (way === 'Back') await page.goBack({ waitUntil: 'commit' })
      else await close(page)
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await page.waitForTimeout(900)
      expect(await look(page)).toEqual({ page: 'form', asks: false, steps: 0 })
      await goBack(page)
      expect(await look(page)).toMatchObject({ page: 'form', asks: true })
    })
  })

  it('bottom-sheet/web-back: a router with a guard starts before the package, and the user leaves at the close of a sheet: the document does not load again, and the next Back asks', async () => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await addGuard(page, true, true)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('form'))
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    // Only Chrome gives this step to the router. A step of a sheet does not leave the form.
    await page.evaluate(() => {
      const { app } = window as unknown as { app: App }
      if (app.asks) app.leave()
      app.asks = false
    })
    await page.waitForTimeout(700)
    expect(await look(page)).toMatchObject({ page: 'form', asks: false })
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'form', asks: true })
  })

  it('bottom-sheet/web-back: a router with a guard starts before the package, and the user leaves at the close of a sheet: the app can then load the document again with history.go(0)', async () => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await addGuard(page, true, true)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('form'))
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    await page.evaluate(() => (window as unknown as { app: App }).app.leave())
    await page.waitForTimeout(300)
    expect(await look(page)).toMatchObject({ page: 'form' })
    await page.evaluate(() => history.go(0))
    await expect.poll(() => look(page).catch(() => '')).toBe('a new document')
  })

  it('bottom-sheet/web-back: a router with a guard starts before the package. The user stays, the app calls history.go(0), and the user stays again: the next Back asks', async () => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await addGuard(page, true, true)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('form'))
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    // Only Chrome gives this step to the router. In a different browser, history.go(0) loads the document again.
    const first = await look(page)
    if (typeof first === 'string' || !first.asks) return
    const stay = () => page.evaluate(() => void ((window as unknown as { app: App }).app.asks = false))
    await stay()
    await page.evaluate(() => history.go(0))
    await page.waitForTimeout(300)
    expect(await look(page)).toMatchObject({ page: 'form', asks: true })
    await stay()
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'form', asks: true })
    expect(await page.evaluate(() => (history.state as { page: string }).page)).toBe('form')
  })

  it.each(['-0', '1'])('bottom-sheet/web-back: a guard waits for the user at the close of a sheet, and then calls history.go(%s): the document does not load again, and the next Back asks', async (steps) => {
    const { page, openSide } = await sideApp(undefined, true, true)
    // The guard of TanStack Router (useBlocker). It goes back by the entries of the step after the answer. Before 1.170.33, it always
    // goes forward by one entry. The router puts its own functions in window.history.
    await page.evaluate((isBefore) => {
      const now = () => (history.state as { index?: number } | null)?.index ?? 0
      let ignores = false
      const app = { index: 1, asks: 0, stay: () => {} }
      const step = async () => {
        if (ignores) return void (ignores = false)
        const delta = now() - app.index
        app.asks += 1
        await new Promise<void>((resolve) => (app.stay = resolve))
        ignores = true
        history.go(isBefore ? 1 : -delta)
      }
      Object.assign(window, { waiting: app, old: step })
      history.pushState({ index: 1 }, '')
    }, steps === '1')
    const stay = async () => {
      await page.evaluate(() => (window as unknown as { waiting: { stay: () => void } }).waiting.stay())
      await page.waitForTimeout(700)
    }
    const at = () => page.evaluate(() => [(window as unknown as { waiting?: { asks: number } }).waiting?.asks, (history.state as { index?: number } | null)?.index])
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    const [asks] = await at()
    await stay()
    expect(await at()).toEqual([asks, 1])
    await goBack(page)
    expect(await at()).toEqual([asks! + 1, undefined])
    await stay()
    expect(await at()).toEqual([asks! + 1, 1])
  })

  it.each([false, true])('bottom-sheet/web-back: a guard goes back immediately with history.go(0) at the close of a sheet: the document does not load again, and the next Back asks (function of the browser: %s)', async (isNative) => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await page.evaluate((native) => {
      const app = { asks: 0 }
      let ignores = false
      const step = () => {
        if (ignores) return void (ignores = false)
        app.asks += 1
        ignores = true
        const steps = 1 - ((history.state as { index?: number } | null)?.index ?? 0)
        if (native) History.prototype.go.call(history, steps)
        else history.go(steps)
      }
      Object.assign(window, { waiting: app, old: step })
      history.pushState({ index: 1 }, '')
    }, isNative)
    const at = () => page.evaluate(() => [(window as unknown as { waiting?: { asks: number } }).waiting?.asks, (history.state as { index?: number } | null)?.index])
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    const [asks, index] = await at()
    expect(index).toBe(1)
    await goBack(page)
    expect(await at()).toEqual([asks! + 1, 1])
  })

  it('bottom-sheet/web-back: an app that starts before the package loads its document again at each popstate, but not at the step of a sheet', async () => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await page.evaluate(() => void Object.assign(window, { app: true, old: () => location.reload() }))
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    expect(await page.evaluate(() => 'app' in window)).toBe(true)
  })

  it('bottom-sheet/web-back: a router that starts before the package goes to the top at each popstate, for example Next.js: the page stays at its place', async () => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await page.evaluate(() => {
      const old = () => {
        history.replaceState({ ...history.state, router: true }, '')
        document.documentElement.scrollTop = 0
      }
      Object.assign(window, { old })
    })
    const y = () => page.evaluate(() => scrollY)
    await openSide()
    // The page next to a side sheet can scroll.
    await page.evaluate(() => scrollTo(0, 40))
    await close(page)
    await page.waitForTimeout(900)
    expect(await y()).toBe(40)
    await openSide()
    await goBack(page)
    expect(await y()).toBe(40)
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    expect(await y()).toBe(40)
  })

  it('bottom-sheet/web-back: the page moves after the start of the step of a sheet and before its popstate, as in a busy Firefox: it stays at its new place', async () => {
    const { page, openSide } = await sideApp()
    await openSide()
    await page.evaluate(() => window.navigation.addEventListener('navigate', ({ navigationType }) => navigationType === 'traverse' && scrollTo(0, 300)))
    await close(page)
    await page.waitForTimeout(900)
    expect(await page.evaluate(() => scrollY)).toBe(300)
  })

  it('bottom-sheet/web-back: with no Navigation API, a Forward to the entry of a closed sheet over a form with a guard does not load the document again', async () => {
    const { page, openSide } = await sideApp(undefined, false)
    await addGuard(page, true)
    await openSide()
    await goBack(page)
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    expect(await look(page)).toMatchObject({ page: 'list', asks: true })
    expect(await page.evaluate(() => (history.state as { monoBottomSheet?: string } | null)?.monoBottomSheet)).toBeUndefined()
  })

  it('bottom-sheet/web-back: a router with a guard starts before the package. A Forward to the page that a sheet opened asks one time, and the address stays', async () => {
    const { page, openSide } = await sideApp(undefined, true, true)
    await addGuard(page, false, true)
    await openSide()
    await closeAnd(page, 'next')
    await page.waitForTimeout(700)
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'list', asks: false })
    // The user types in a form of this page: from now, the guard is true.
    await addGuard(page, true, true)
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    // One step of the user, and one step back of the guard.
    expect(await look(page)).toMatchObject({ page: 'list', asks: true, steps: 2 })
    expect(await page.evaluate(() => (history.state as { page?: string } | null)?.page)).toBeUndefined()
  })

  it('bottom-sheet/web-back: the app can load the document again when its sheet closes', async () => {
    const { page, openSide } = await sideApp()
    await openSide()
    await page.evaluate(() => {
      Object.assign(window, { app: true })
      new MutationObserver(() => document.querySelector('[role="dialog"]') ?? location.reload()).observe(document.body, { childList: true, subtree: true })
    })
    await page.goBack({ waitUntil: 'commit' })
    await expect.poll(() => page.evaluate(() => 'app' in window).catch(() => true)).toBe(false)
  })

  it('bottom-sheet/web-back: what the app writes into the state from a sheet is in the state of the page', async () => {
    const { page, openSide } = await sideApp()
    await addGuard(page)
    const select = (tab: number) => page.evaluate((value) => history.replaceState({ ...history.state, tab: value }, ''), tab)
    await openSide()
    await select(2)
    await close(page)
    await page.waitForTimeout(900)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 0, tab: 2 })
    // The sheet opens the next page: Back comes to the page with the tab.
    await openSide()
    await select(3)
    await closeAnd(page, 'next')
    await page.waitForTimeout(700)
    await goBack(page)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 1, tab: 3 })
    // A Forward goes past the entry of the sheet, which still has the tab 3.
    await select(4)
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    expect(await look(page)).toMatchObject({ page: 'next' })
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'list', tab: 4 })
  })

  /** Next.js at a refresh and at a server action, and React Router when the app sends a form: the new state has only the keys of the router. */
  const refresh = (page: Page) =>
    page.evaluate(() => {
      const { app } = window as unknown as { app: App }
      history.replaceState({ page: app.page, index: app.index, tab: 2 }, '')
      document.querySelector('[data-density="touch"]')!.append('New data')
    })

  it.each([
    ['the user closes the sheet', true],
    ['the sheet closed a short time before', true],
    ['the user closes the sheet', false],
    ['the sheet closed a short time before', false],
  ])('bottom-sheet/web-back: a router refreshes the page with no copy of the state, and %s: one Back goes to the page before (Navigation API: %s)', async (when, hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('next'))
    await openSide()
    if (when.includes('before')) await close(page)
    await refresh(page)
    if (!when.includes('before')) await close(page)
    await page.waitForTimeout(900)
    expect(await look(page)).toEqual({ page: 'next', asks: false, steps: 0, tab: 2 })
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'list', steps: 1 })
  })

  it('bottom-sheet/web-back: a router writes a filter from a sheet with no copy of the state, and then the first address again: one Back goes to the page before', async () => {
    const { page, openSide } = await sideApp()
    await addGuard(page)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('next'))
    await openSide()
    await page.evaluate(() => {
      history.replaceState({ page: 'next', index: 1 }, '', '?color=red')
      history.replaceState({ page: 'next', index: 1 }, '', '/')
    })
    await close(page)
    await page.waitForTimeout(900)
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'list', steps: 1 })
  })

  it('bottom-sheet/web-back: a router with a guard refreshes the page with no copy of the state. Back then closes the sheet, and the router gets no popstate', async () => {
    const { page, openSide } = await sideApp()
    // A router writes its state when it starts.
    await page.evaluate(() => history.replaceState({ page: 'list', index: 0 }, ''))
    await addGuard(page, true)
    await openSide()
    await refresh(page)
    await goBack(page)
    expect(await page.getByRole('dialog').count()).toBe(0)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 0, tab: 2 })
  })

  it.each([true, false])('bottom-sheet/web-back: a router writes a filter from a sheet with no copy of the state: the entry is a page of the app, and the filter stays after the close (Navigation API: %s)', async (hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('next'))
    await openSide()
    await page.evaluate(() => {
      history.replaceState({ page: 'next', index: 1 }, '', '?color=red')
      document.querySelector('[data-density="touch"]')!.append('Red items')
    })
    // An entry with the key of a sheet goes away after a reload, and the filter with it.
    expect(await page.evaluate(() => history.state as unknown)).toEqual({ page: 'next', index: 1 })
    await close(page)
    await page.waitForTimeout(900)
    expect(new URL(page.url()).search).toBe('?color=red')
    expect(await look(page)).toMatchObject({ page: 'next', steps: 0 })
  })

  it.each([true, false])('bottom-sheet/web-back: a filter from a sheet goes away some time after the close: the entry stays a page of the app, and a reload keeps its state (Navigation API: %s)', async (hasNavigation) => {
    const { page, openSide, reload } = await sideApp(undefined, hasNavigation)
    const write = (state: object, url: string) =>
      page.evaluate(([next, to]) => {
        history.replaceState(next, '', to)
        document.querySelector('[data-density="touch"]')!.append('New data')
      }, [state, url] as const)
    await page.evaluate(() => history.pushState({ page: 'next', index: 1 }, ''))
    await openSide()
    await write({ page: 'next', index: 1 }, '?color=red')
    await close(page)
    await page.waitForTimeout(900)
    await write({ page: 'next', index: 1 }, '/')
    await write({ page: 'next', index: 1, tab: 2 }, '/')
    expect(await page.evaluate(() => history.state as unknown)).toEqual({ page: 'next', index: 1, tab: 2 })
    await reload()
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => history.state as unknown)).toEqual({ page: 'next', index: 1, tab: 2 })
  })

  it.each([
    ['a mark', { step: 2 }, true],
    ['a text', 'step 2', true],
    ['no state', null, true],
    ['a mark', { step: 2 }, false],
    ['a text', 'step 2', false],
    ['no state', null, false],
  ])('bottom-sheet/web-back: an app writes %s from a sheet, with no copy of the state (%j): the entry is a page of the app (Navigation API: %s)', async (_, written, hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page)
    const state = () => page.evaluate(() => history.state as unknown)
    await openSide()
    await page.evaluate((value) => history.replaceState(value, ''), written)
    expect(await state()).toEqual(written)
    await close(page)
    await page.waitForTimeout(900)
    expect(await state()).toEqual(written)
    // Back goes from this page of the app to the page below it, and the app knows this step.
    await goBack(page)
    expect([await state(), (await look(page)) as object]).toMatchObject([null, { page: 'list', steps: 1 }])
  })

  it('bottom-sheet/web-back: a router on the Navigation API refreshes the page from a sheet: its step comes to its end', async () => {
    const { page, openSide } = await sideApp()
    await openSide()
    const end = await page.evaluate(() => {
      const { navigation } = window
      navigation.addEventListener('navigate', (event) => {
        if (event.info === 'refresh') event.intercept({ handler: () => new Promise((resolve) => setTimeout(resolve, 100)) })
      })
      return navigation.navigate(location.href, { history: 'replace', info: 'refresh' }).finished!.then(() => 'complete', String)
    })
    expect(end).toBe('complete')
  })

  it('bottom-sheet/web-back: an app that writes its own state again at each change of the entry keeps the entry', async () => {
    const { page, openSide } = await sideApp()
    const errors: string[] = []
    page.on('pageerror', ({ message }) => errors.push(message))
    await page.evaluate(() => {
      const own = JSON.stringify({ page: 'list', index: 0 })
      const write = () => JSON.stringify(history.state) === own || history.replaceState(JSON.parse(own), '')
      write()
      window.navigation.addEventListener('currententrychange', write)
    })
    await openSide()
    await close(page)
    await page.waitForTimeout(900)
    expect(errors).toEqual([])
    expect(await page.evaluate(() => history.state as unknown)).toEqual({ page: 'list', index: 0 })
  })

  it.each(['queueMicrotask', 'setTimeout', 'requestAnimationFrame'] as const)('bottom-sheet/web-back: an app that writes its own state again a moment after each change of the entry (%s) makes no loop', async (wait) => {
    const { page, openSide } = await sideApp()
    await page.evaluate((later) => {
      const own = JSON.stringify({ page: 'list', index: 0 })
      const write = () => void (JSON.stringify(history.state) === own || history.replaceState(JSON.parse(own), ''))
      write()
      Object.assign(window, { changes: 0 })
      window.navigation.addEventListener('currententrychange', () => {
        ;(window as unknown as { changes: number }).changes += 1
        window[later](write)
      })
    }, wait)
    await openSide()
    await page.waitForTimeout(500)
    const changes = () => page.evaluate(() => (window as unknown as { changes: number }).changes)
    const first = await changes()
    // Chrome stops all steps of an app that writes 200 times in 10 s, and Safari after 100 times.
    expect(first).toBeLessThan(20)
    await page.waitForTimeout(500)
    expect([await changes(), await page.evaluate(() => history.state as unknown)]).toEqual([first, { page: 'list', index: 0 }])
  })

  it.each([
    ['Back', 'changes'],
    ['the button', 'changes'],
    ['Back', 'writes its state again and changes'],
    ['the button', 'writes its state again and changes'],
  ])('bottom-sheet/web-back: with no Navigation API, %s closes the sheet, and the page stays, also when an app that gets each popstate before the package %s the document', async (way, work) => {
    const { page, openSide } = await sideApp(undefined, false, true)
    await page.evaluate((writes) => {
      history.replaceState({ page: 'list' }, '')
      const old = () => {
        if (writes) history.replaceState({ page: 'list' }, '')
        document.querySelector('[data-density="touch"]')!.append('A step')
      }
      Object.assign(window, { app: true, old })
    }, work !== 'changes')
    await openSide()
    if (way === 'Back') await goBack(page)
    else await close(page)
    await page.waitForTimeout(900)
    expect(await page.getByRole('dialog').count()).toBe(0)
    expect(await page.evaluate(() => ['app' in window, history.state as unknown])).toEqual([true, { page: 'list' }])
  })

  it('bottom-sheet/web-back: with no Navigation API, a page that the app adds from a sheet stays after a second sheet closed', async () => {
    const { page } = await sideApp(['pile'], false)
    await addGuard(page)
    for (const name of ['First', 'Second']) {
      await page.getByRole('button', { name, exact: true }).click()
      await page.waitForTimeout(500)
    }
    await goBack(page)
    // The entry of the second sheet goes away: the history does not become longer.
    await page.evaluate(() => {
      ;(window as unknown as { app: App }).app.go('next')
      document.querySelector('[role="dialog"]')!.append('Next')
    })
    await close(page)
    await page.waitForTimeout(900)
    expect(await look(page)).toMatchObject({ page: 'next' })
    expect(await page.evaluate(() => (history.state as { page?: string } | null)?.page)).toBe('next')
  })

  it('bottom-sheet/web-back: a Forward to the entry of a closed sheet gives no old state to the app', async () => {
    const { page, openSide } = await sideApp()
    await addGuard(page)
    await openSide()
    await page.goBack({ waitUntil: 'commit' })
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.evaluate(() => history.replaceState({ ...history.state, tab: 2 }, ''))
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 0, tab: 2 })
  })

  it.each([true, false])('bottom-sheet/web-back: a photo that a sheet opens with a copy of the state stays, and Back closes only the photo (Navigation API: %s)', async (hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('next'))
    await openSide()
    await closeAnd(page, 'photo')
    await page.waitForTimeout(900)
    expect(await look(page)).toEqual({ page: 'next', asks: false, steps: 0, photo: true })
    await goBack(page)
    expect(await look(page)).toEqual({ page: 'next', asks: false, steps: 1 })
    await goBack(page)
    expect(await look(page)).toMatchObject({ page: 'list' })
  })

  it('bottom-sheet/web-back: with no Navigation API, the app knows a Back that brings an older state of the page', async () => {
    const { page, openSide } = await sideApp(undefined, false)
    await addGuard(page)
    await openSide()
    await page.evaluate(() => {
      history.replaceState({ ...history.state, tab: 2 }, '')
      document.querySelector('[role="dialog"]')!.append('Tab 2')
    })
    await page.goBack({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 1 })
  })

  it.each([true, false])('bottom-sheet/web-back: the app knows a Back to an older address, also when it wrote the new one some time after the last change of the page (Navigation API: %s)', async (hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page)
    await openSide()
    // Some libraries write the address with a limit of the rate.
    await page.evaluate(() => {
      document.querySelector('[role="dialog"]')!.append('Red')
      setTimeout(() => history.replaceState(history.state, '', '?color=red'), 320)
    })
    await page.waitForTimeout(1500)
    await page.goBack({ waitUntil: 'commit' })
    await page.waitForTimeout(700)
    expect([await page.evaluate(() => location.search), await look(page)]).toEqual(['', { page: 'list', asks: false, steps: 1 }])
  })

  /** A frame, for example of a payment, goes to its next document. This adds an entry, but no entry of the page. */
  const moveFrame = async (page: Page, place: string) => {
    const added = await page.evaluate(async (selector) => {
      const frame = document.createElement('iframe')
      const load = () => new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }))
      frame.src = '/payment?1'
      document.querySelector(selector)!.append(frame)
      await load()
      const { length } = history
      await new Promise((resolve) => setTimeout(resolve, 100))
      frame.contentWindow!.location.href = '/payment?2'
      await load()
      return history.length - length
    }, place)
    expect(added).toBe(1)
    await page.waitForTimeout(700)
  }
  const inHistory = async (page: Page) => {
    await page.evaluate(() => history.back())
    await page.waitForTimeout(700)
  }

  it.each([true, false])('bottom-sheet/web-back: a new document in a frame does not change the entry of the sheet (Navigation API: %s)', async (hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page, true)
    await openSide()
    await moveFrame(page, '[role="dialog"] [data-part="content"]')
    // The first Back is for the frame. The next one closes the sheet, and the router of the app gets no popstate.
    for (const count of [1, 0]) {
      await inHistory(page)
      expect(await page.getByRole('dialog').count()).toBe(count)
    }
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 0 })
  })

  it.each([
    ['the sheet', true, '[role="dialog"] [data-part="content"]'],
    ['the page', true, 'body'],
    ['the sheet', false, '[role="dialog"] [data-part="content"]'],
    ['the page', false, 'body'],
  ])('bottom-sheet/web-back: when a frame in %s gets the step back of a closed sheet, each page keeps its state (Navigation API: %s)', async (_, hasNavigation, place) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await addGuard(page)
    await page.evaluate(() => (window as unknown as { app: App }).app.go('next'))
    await openSide()
    await moveFrame(page, place)
    await close(page)
    await page.waitForTimeout(1300)
    expect(await look(page)).toMatchObject({ page: 'next', asks: false })
    // The frame has the first Back at most.
    await inHistory(page)
    if ((await page.evaluate(() => (window as unknown as { app: App }).app.page)) === 'next') await inHistory(page)
    expect(await look(page)).toMatchObject({ page: 'list', asks: false })
    expect(await page.evaluate(() => (history.state as { page?: string } | null)?.page)).toBeUndefined()
  })

  it.each([
    ['Back', true],
    ['the button', true],
    ['Back', false],
    ['the button', false],
  ])('bottom-sheet/web-back: after %s, the page has the Set that the app wrote into the state from the sheet, or the app gets a popstate (Navigation API: %s)', async (way, hasNavigation) => {
    const { page, openSide } = await sideApp(undefined, hasNavigation)
    await page.evaluate(() => history.replaceState({ rows: new Set([1]) }, ''))
    await addGuard(page)
    await openSide()
    await page.evaluate(() => {
      history.replaceState({ ...history.state, rows: new Set([1, 2]) }, '')
      document.querySelector('[role="dialog"]')!.append('Two rows')
    })
    if (way === 'Back') await goBack(page)
    else await close(page)
    await page.waitForTimeout(900)
    const rows = await page.evaluate(() => [...(history.state as { rows: Set<number> }).rows])
    const { steps } = (await look(page)) as { steps: number }
    // With no Navigation API, the module does not know this Back.
    expect({ rows, steps }).toEqual(way === 'Back' && !hasNavigation ? { rows: [1], steps: 1 } : { rows: [1, 2], steps: 0 })
  })

  it.each([true, false])('bottom-sheet/web-back: what the app writes into the state from a sheet stays when Back closes a sheet above it (Navigation API: %s)', async (hasNavigation) => {
    const { page } = await sideApp(['pile'], hasNavigation)
    await addGuard(page)
    const press = async (name: string) => {
      await page.getByRole('button', { name, exact: true }).click()
      await page.waitForTimeout(700)
    }
    await press('First')
    await page.evaluate(() => history.replaceState({ ...history.state, tab: 2 }, ''))
    await press('Second')
    await goBack(page)
    expect(await page.getByRole('dialog').count()).toBe(1)
    await close(page)
    await page.waitForTimeout(900)
    expect(await look(page)).toEqual({ page: 'list', asks: false, steps: 0, tab: 2 })
  })

  it.each([true, false])('bottom-sheet/web-back: a Forward from a closed sheet to the closed sheet above it stays in the app (Navigation API: %s)', async (hasNavigation) => {
    const { page, at, visit } = await sideApp(['pile'], hasNavigation)
    await visit(60)
    for (const name of ['First', 'Second']) {
      await page.getByRole('button', { name, exact: true }).click()
      await page.waitForTimeout(500)
    }
    await page.goBack({ waitUntil: 'commit' })
    await page.waitForTimeout(500)
    await close(page)
    await page.goForward({ waitUntil: 'commit' })
    await page.waitForTimeout(1200)
    expect((await at()).slice(1)).toEqual(['auto', 'next'])
    await page.goBack({ waitUntil: 'commit' })
    await expect.poll(at).toEqual([60, 'auto', 'list'])
  })

  it('bottom-sheet/web-back: a reload goes past the entry of a sheet that the app renders only while it is open', async () => {
    const { page, at, visit, reload } = await sideApp(['brief'])
    await visit(60)
    await page.getByRole('button', { name: 'Brief' }).click()
    await page.getByRole('dialog').waitFor()
    await reload()
    await expect.poll(at).toEqual([0, 'auto', 'next'])
    await page.goBack()
    await expect.poll(at).toEqual([60, 'auto', 'list'])
  })

  it('bottom-sheet/web-back: each page keeps its own scroll mode', async () => {
    const { page, at, openSide, visit } = await sideApp()
    await openSide()
    await visit(30)
    await page.keyboard.press('Escape')
    // This page brings back its position itself.
    await page.evaluate(() => (history.scrollRestoration = 'manual'))
    await page.evaluate(() => (history.pushState({ page: 'third' }, ''), (history.scrollRestoration = 'auto')))
    await page.goBack()
    await page.waitForTimeout(100)
    expect((await at()).slice(1)).toEqual(['manual', 'next'])
  })

  it.each([true, false])('bottom-sheet/web-back: the app writes a tab into the state while a sheet is open, and the user loads the page again: the tab stays (Navigation API: %s)', async (hasNavigation) => {
    const { page, openSide, reload } = await sideApp(undefined, hasNavigation)
    await page.evaluate(() => history.pushState({ page: 'next', index: 1 }, ''))
    await openSide()
    await page.evaluate(() => {
      history.replaceState({ page: 'next', index: 1, tab: 2 }, '')
      document.querySelector('[data-density="touch"]')!.append('Tab 2')
    })
    await reload()
    await page.waitForTimeout(700)
    expect(await page.evaluate(() => history.state as unknown)).toEqual({ page: 'next', index: 1, tab: 2 })
    await goBack(page)
    expect(await page.evaluate(() => history.state as unknown)).toBe(null)
  })

  it('bottom-sheet/web-back: after a reload with an open sheet, one Back goes to the page before, and the mode is auto', async () => {
    const { page, at, openSide, reload } = await sideApp()
    await page.evaluate(() => history.pushState({ page: 'first' }, ''))
    await openSide()
    await reload()
    // The page is at its own entry again, not at the entry of the sheet that is not open now.
    await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).toBe('{"page":"first"}')
    await page.evaluate(() => (scrollTo(0, 900), history.pushState({ page: 'next' }, ''), scrollTo(0, 0)))
    await page.goBack()
    await expect.poll(at).toEqual([900, 'auto', 'first'])
    await page.goBack()
    await expect.poll(async () => (await at())[2]).toBe('list')
  })

  it('bottom-sheet/carousel: a vertical pan of the content stays with the sheet; a horizontal pan and a zoom stay with the browser', async () => {
    const { sheet } = await openSheet('Long')
    expect(await sheet.locator('[data-part="content"]').evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-x pinch-zoom')
  })
})
