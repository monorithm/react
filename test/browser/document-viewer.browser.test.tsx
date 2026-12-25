// @vitest-environment node
// The browser test of the Document viewer: the real scroll, the real gestures, and the real CSS in the Chrome of the
// computer. Each test name starts with the id of a clause of ir/contracts/document-viewer.json.
import type { CDPSession, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { misfits } from './fits'
import { axeFindings, giveImage, live, type Live, type LiveOptions, longWord, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `import { createElement as h } from 'react'
import { DocumentViewer } from '${ROOT}/src/components/document-viewer'
${SHOW}
const text = Array.from({ length: 40 }, (_, i) => 'word' + i).join(' ')
const kinds = {
  images: Array.from({ length: 3 }, (_, i) => ({ src: '/' + (i + 1) + '.svg', width: 600, height: 900 })),
  // The same images with new addresses.
  fresh: Array.from({ length: 3 }, (_, i) => ({ src: '/' + (i + 1) + '.svg#new', width: 600, height: 900 })),
  slides: Array.from({ length: 6 }, () => ({ src: '/slide.svg', width: 1600, height: 900 })),
  rendered: [{ render: h('p', { id: 'text', style: { margin: 0, padding: 20 } }, text) }],
  long: [{ render: h('p', { style: { margin: 0, padding: 20 } }, Array(6).fill(text).join(' ')) }],
}
window.mount = (kind, name) => show(
  h(DocumentViewer, { name, pages: kinds[kind], locale: 'en', onDownload: () => {}, onShare: () => {}, trigger: h('button', { id: 'view' }, 'View') }))`

const files = { ...Object.fromEntries(['#a33', '#3a3', '#33a'].map((color, i) => [`/${i + 1}.svg`, giveImage(color, 600, 900)])), '/slide.svg': giveImage('#a3a', 1600, 900) }
let env: Live
let page: Page

const WIDE: LiveOptions = { viewport: { width: 1280, height: 800 } }
const PHONE: LiveOptions = { viewport: { width: 390, height: 760 }, touch: true }

interface Setup {
  attrs?: Record<string, string>
  kind?: 'images' | 'slides' | 'rendered' | 'long'
  name?: string
  /** Opens the viewer with the keyboard. */
  keyboard?: boolean
}
const open = async (options: LiveOptions, { attrs = {}, kind = 'images', name = 'yearly-statement-2026.pdf', keyboard }: Setup = {}) => {
  page = await env.open(options, files)
  await page.evaluate(
    ([a, k, n]) => {
      for (const [key, value] of Object.entries(a as Record<string, string>)) document.documentElement.setAttribute(key, value)
      ;(window as unknown as { mount: (kind: string, name: string) => void }).mount(k as string, n as string)
    },
    [attrs, kind, name] as const,
  )
  if (keyboard) {
    // A key does not wait for the first render.
    await page.locator('#view').waitFor()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
  } else await page.locator('#view').click()
  await page.locator('[data-mono="document-viewer"]:not([data-starting-style])').waitFor()
  // The entrance is at its end: a scale would change the boxes.
  await page.locator('[data-mono="document-viewer"]').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  if (kind === 'images' || kind === 'slides') await page.locator('[data-part="page"][data-phase="loaded"]').first().waitFor()
}
const part = (name: string) => page.locator(`[data-part="${name}"]`)
const box = async (selector: string) => {
  const b = await page.locator(selector).first().boundingBox()
  if (!b) throw new Error(`No ${selector}`)
  return [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 10) / 10) as [number, number, number, number]
}
const css = (selector: string, property: string, pseudo?: string) =>
  page.locator(selector).first().evaluate((el, [p, s]) => getComputedStyle(el, s).getPropertyValue(p as string), [property, pseudo] as const)
const zoom = () => part('pages').evaluate((el) => Number(el.style.getPropertyValue('--viewer-zoom') || 1))
const percent = () => part('percent').textContent()
const counter = () => part('counter').textContent()

/** The place at a point of the window: the page, and the parts of its width and of its height. */
const placeAt = (x: number, y: number) =>
  page.evaluate(
    ([px, py]) => {
      const pages = [...document.querySelectorAll('[data-part="page"]')]
      const index = pages.findIndex((p) => p.getBoundingClientRect().bottom >= py)
      const b = (pages[index] as Element).getBoundingClientRect()
      return [index, (px - b.x) / b.width, (py - b.y) / b.height] as const
    },
    [x, y] as const,
  )
/** The two places are the same, with a tolerance of a small part of the page. */
const same = (a: readonly number[], b: readonly number[]) => a.every((value, i) => Math.abs(value - (b[i] ?? Number.NaN)) < 0.004)

/** Real touches of the browser, thus the browser decides between a scroll and a gesture. */
type Finger = [number, number]
const touches = async () => {
  const cdp: CDPSession = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Finger[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  /** Moves the fingers from their first points to their last points. */
  const move = async (from: Finger[], to: Finger[]) => {
    await send('touchStart', from)
    for (let i = 1; i <= 10; i++) await send('touchMove', from.map(([x, y], f) => [x + (((to[f]?.[0] ?? x) - x) * i) / 10, y + (((to[f]?.[1] ?? y) - y) * i) / 10]))
  }
  return { move, end: () => send('touchEnd', []) }
}

beforeAll(async () => {
  env = await live(ENTRY)
}, 120_000)
afterAll(() => env?.browser.close())

describe('DocumentViewer in Chrome', () => {
  it('document-viewer/form: a dialog of 960 px, a header of 48 px, and pages of 720 px', async () => {
    await open(WIDE)
    expect(await box('[data-mono="document-viewer"]')).toEqual([160, 24, 960, 752])
    expect([await css('[data-mono="document-viewer"]', 'border-top-left-radius'), (await box('[data-part="header"]'))[3]]).toEqual(['12px', 48])
    const [x, y, width, height] = await box('[data-part="page"]')
    expect([x, y, width, height]).toEqual([280, 24 + 48 + 16, 720, 1080])
    const [closeX, , size] = await box('[data-part="close"]')
    expect([closeX + size, size]).toEqual([1120 - 8, 32])
    expect(await Promise.all(['download', 'share', 'counter'].map((name) => part(name).isVisible()))).toEqual([true, false, true])
    expect(await axeFindings(page, '[data-mono="document-viewer"]')).toEqual([])
    // In a small window, the dialog has 24 px to each edge.
    await page.setViewportSize({ width: 800, height: 600 })
    expect(await box('[data-mono="document-viewer"]')).toEqual([24, 24, 752, 552])
  })

  it('document-viewer/form: the full screen has Close at the start side, and the counter at the bottom center', async () => {
    await open(PHONE, { attrs: { 'data-density': 'touch' } })
    expect([await box('[data-mono="document-viewer"]'), (await box('[data-part="header"]'))[3]]).toEqual([[0, 0, 390, 760], 52])
    expect([await box('[data-part="close"]'), await box('[data-part="share"]')]).toEqual([[4, 3.5, 44, 44], [342, 3.5, 44, 44]])
    expect(await part('download').count()).toBe(0)
    expect((await box('[data-part="page"]')).slice(0, 3)).toEqual([14, 52 + 14, 390 - 28])
    const [x, y, width, height] = await box('[data-part="counter"]')
    expect([Math.abs(x + width / 2 - 195) < 0.6, y + height, height, await counter()]).toEqual([true, 760 - 14, 22, '1 / 3'])
    // The counter does not cover the end of the last page.
    await part('pages').evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await expect.poll(counter).toBe('3 / 3')
    const last = await part('page').last().boundingBox()
    expect(y - (last?.y ?? 0) - (last?.height ?? 0)).toBeCloseTo(14, 0)
  })

  it('document-viewer/keys: the arrow keys scroll, and Page Down goes to the start of the next page', async () => {
    await open(WIDE, { keyboard: true })
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => part('pages').evaluate((el) => el.scrollTop)).toBeGreaterThan(20)
    await page.keyboard.press('PageDown')
    // The end of the scroll of the arrow key can come after Page Down. It does not delete the page of the key.
    await part('pages').evaluate((el) => el.dispatchEvent(new Event('scrollend')))
    await page.keyboard.press('PageDown')
    const top = async (n: number) => Math.round((await part('page').nth(n).boundingBox())?.y ?? 0)
    await expect.poll(() => top(2)).toBe(24 + 48 + 16)
    expect(await counter()).toBe('3 / 3')
    await page.keyboard.press('PageUp')
    await expect.poll(() => top(1)).toBe(24 + 48 + 16)
    await expect.poll(counter).toBe('2 / 3')
    // Two of these pages are in the area. The counter gives the page at the middle, but each key goes one page.
    await open({ viewport: { width: 1920, height: 1000 } }, { kind: 'slides', keyboard: true })
    const place = async () => [await part('page').evaluateAll((all) => 1 + all.findIndex((el) => Math.abs(el.getBoundingClientRect().top - 88) < 1)), await part('spoken').textContent()]
    for (const [key, to] of [['PageDown', 2], ['PageDown', 3], ['PageUp', 2], ['PageUp', 1]] as const) {
      await page.keyboard.press(key)
      await expect.poll(place).toEqual([to, `Page ${to} of 6`])
    }
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('PageDown')
      await page.waitForTimeout(80)
    }
    await expect.poll(place).toEqual([4, 'Page 4 of 6'])
    // A scroll with no key and no pointer: the next key counts from the page that shows.
    await part('pages').evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await expect.poll(place).toEqual([0, ''])
    await page.keyboard.press('PageUp')
    await expect.poll(place).toEqual([0, 'Page 5 of 6'])
  })

  it('document-viewer/zoom: the place at the pointer and the place at the center stay', async () => {
    await open(WIDE)
    await part('pages').evaluate((el) => el.scrollTo(0, 700))
    const before = await placeAt(600, 500)
    await page.mouse.move(600, 500)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -40)
    await expect.poll(zoom).toBeCloseTo(Math.exp(0.4), 5)
    await page.keyboard.up('Control')
    expect(same(await placeAt(600, 500), before)).toBe(true)
    // The spring has more than one frame, and the center stays in each frame.
    const center = await placeAt(640, 424)
    const frames = await page.evaluate(async () => {
      const area = document.querySelector('[data-part="pages"]') as HTMLElement
      const seen = new Set<string>()
      ;(document.querySelector('[aria-label="Zoom in"]') as HTMLElement).click()
      for (let i = 0; i < 40; i++) {
        seen.add(area.style.getPropertyValue('--viewer-zoom'))
        await new Promise(requestAnimationFrame)
      }
      return seen.size
    })
    expect(frames).toBeGreaterThan(4)
    await expect.poll(zoom).toBeCloseTo(Math.exp(0.4) * 1.5, 5)
    expect([same(await placeAt(640, 424), center), await percent()]).toEqual([true, '224%'])
  })

  it('document-viewer/pages: a rendered page is as high as its content, and with zoom it keeps its lines', async () => {
    await open({ viewport: { width: 320, height: 640 }, touch: true }, { attrs: { 'data-density': 'touch' }, kind: 'long' })
    const [height, content, ratio] = await part('page').evaluate((el) => [(el as HTMLElement).offsetHeight, el.scrollHeight, (el.clientWidth * 5) / 4] as const)
    expect([height, height > ratio * 1.2]).toEqual([content, true])
    expect(await longWord(page, '[data-part="page"] p')).toBe(0)
    await open(WIDE, { kind: 'rendered' })
    const text = () => page.locator('#text').evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const rects = [...range.getClientRects()]
      return { lines: rects.length, height: rects[0]?.height ?? 0 }
    })
    const before = await text()
    await page.keyboard.press('+')
    await expect.poll(zoom).toBe(1.5)
    const after = await text()
    expect([after.lines, after.height / before.height > 1.4]).toEqual([before.lines, true])
    expect((await box('[data-part="page"]'))[2]).toBe(1080)
  })

  it('document-viewer/zoom: a pinch follows the fingers, and a release goes back into the limits', async () => {
    await open(PHONE, { attrs: { 'data-density': 'touch' } })
    const { move, end } = await touches()
    const before = await placeAt(200, 400)
    // From 100 px to 200 px between the fingers, and 30 px down.
    await move([[200, 350], [200, 450]], [[200, 330], [200, 530]])
    expect(await zoom()).toBeCloseTo(2, 2)
    expect(same(await placeAt(200, 430), before)).toBe(true)
    await end()
    expect(await percent()).toBe('200%')
    // Past the limit, the zoom follows the fingers with a third of the distance.
    await move([[200, 370], [200, 430]], [[200, 250], [200, 550]])
    expect(await zoom()).toBeCloseTo(4 + (10 - 4) / 3, 1)
    await end()
    await expect.poll(zoom).toBe(4)
    await move([[200, 200], [200, 600]], [[200, 380], [200, 420]])
    await end()
    await expect.poll(zoom).toBe(1)
    expect(await percent()).toBe('100%')
  })

  it('document-viewer/zoom: a double tap goes to 200 % and back, and one finger scrolls the page', async () => {
    await open(PHONE, { attrs: { 'data-density': 'touch' } })
    const before = await placeAt(120, 300)
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(120, 300)
    await expect.poll(zoom).toBe(2)
    expect(same(await placeAt(120, 300), before)).toBe(true)
    const { move, end } = await touches()
    const scroll = () => part('pages').evaluate((el) => [el.scrollLeft, el.scrollTop] as const)
    const [left, top] = await scroll()
    await move([[250, 500]], [[130, 380]])
    await expect.poll(async () => (await scroll()).map((n, i) => n - (i ? top : left) > 60)).toEqual([true, true])
    await end()
    // One tap has no effect.
    await page.waitForTimeout(400)
    await page.touchscreen.tap(200, 400)
    await page.waitForTimeout(400)
    expect(await zoom()).toBe(2)
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(200, 400)
    await expect.poll(zoom).toBe(1)
  })

  it('document-viewer/direction: the header has a mirror, and the zoom keeps the place', async () => {
    await open(PHONE, { attrs: { dir: 'rtl', 'data-density': 'touch' } })
    expect([(await box('[data-part="close"]'))[0], (await box('[data-part="share"]'))[0]]).toEqual([342, 4])
    const before = await placeAt(100, 300)
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(100, 300)
    await expect.poll(zoom).toBe(2)
    expect([same(await placeAt(100, 300), before), await part('pages').evaluate((el) => el.scrollLeft < 0)]).toEqual([true, true])
    // The page has the direction of its own text.
    await open(WIDE, { attrs: { dir: 'rtl' }, kind: 'rendered' })
    expect([await css('[data-part="header"]', 'direction'), await css('#text', 'direction')]).toEqual(['rtl', 'ltr'])
    // Safari gives each list item the alignment of the layout.
    await part('pages').evaluate((el) => el.querySelectorAll('li').forEach((item) => (item.style.textAlign = 'right')))
    expect(await css('#text', 'text-align')).toBe('start')
  })

  it('document-viewer/zoom-actions: with the keyboard, the area has a ring, and the actions show in the full screen', async () => {
    await open({ viewport: PHONE.viewport }, { keyboard: true })
    const ring = () => css('[data-part="pages"] >> xpath=..', 'outline-style', '::after')
    expect([await ring(), await css('[data-part="pages"] >> xpath=..', 'outline-width', '::after')]).toEqual(['solid', '2px'])
    const width = async () => (await box('[data-part="zoom"]'))[2]
    expect(await width()).toBe(1)
    // The Tab key follows the sequence that shows. Base UI moves the focus from the end to the start in the next frame.
    const stops: (string | null)[] = []
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null)
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab')
      await expect.poll(focused).not.toBeNull()
      stops.push(await focused())
      if (i === 1) expect([(await width()) > 90, await ring()]).toEqual([true, 'none'])
    }
    expect([stops, await width()]).toEqual([['Close', 'Zoom out', 'Zoom in', 'Share', 'Pages'], 1])
    await open(WIDE)
    expect(await ring()).toBe('none')
  })

  it('document-viewer/motion: with reduced motion, there is only a fade, and a new zoom shows immediately', async () => {
    const look = async () => [await css('[data-mono="document-viewer"]', '--viewer-from'), await css('[data-mono="document-viewer"]', 'transition-duration')]
    await open(WIDE)
    expect(await look()).toEqual(['0.96', '0.2s'])
    await open({ ...WIDE, reducedMotion: true })
    expect(await look()).toEqual(['1', '0.15s'])
    const shown = () => page.evaluate(() => {
      ;(document.querySelector('[aria-label="Zoom in"]') as HTMLElement).click()
      return (document.querySelector('[data-part="pages"]') as HTMLElement).style.getPropertyValue('--viewer-zoom')
    })
    expect(await shown()).toBe('1.5')
    await open(WIDE, { attrs: { 'data-motion': 'reduced' } })
    expect([await look(), await shown()]).toEqual([['1', '0.15s'], '1.5'])
  })

  it('document-viewer/form: a turn of the phone keeps the place, and the two themes have their colors', async () => {
    await open(PHONE, { attrs: { 'data-density': 'touch', 'data-theme': 'light' } })
    await part('pages').evaluate((el) => el.scrollTo(0, 690))
    await expect.poll(counter).toBe('2 / 3')
    const [index, , y] = await placeAt(195, 52)
    const keeps = async () => {
      const place = await placeAt(100, 52)
      return [(await box('[data-part="page"]'))[2], place[0], Math.abs(place[2] - y) < 0.02] as const
    }
    const [, , narrow] = await box('[data-part="page"]')
    await page.setViewportSize({ width: 760, height: 390 })
    await expect.poll(keeps).toEqual([720, index, true])
    // The app gives new addresses, thus the pages are new elements. The next turn keeps the place too.
    await page.evaluate(() => (window as unknown as { mount: (kind: string, name: string) => void }).mount('fresh', 'yearly-statement-2026.pdf'))
    await page.setViewportSize({ width: 390, height: 760 })
    await expect.poll(keeps).toEqual([narrow, index, true])
    await page.setViewportSize({ width: 760, height: 390 })
    await expect.poll(keeps).toEqual([720, index, true])
    // The width changes while the area scrolls: the scroll event of the last 10 px comes after the new width.
    await part('pages').evaluate((el) => {
      el.scrollBy(0, 10)
      ;(el.closest('[data-mono]') as HTMLElement).style.width = '328px'
    })
    await expect.poll(keeps).toEqual([300, index, true])
    const colors = async () => [await css('[data-mono="document-viewer"]', 'background-color'), await css('[data-part="pages"]', 'background-color'), await css('[data-part="page"]', 'background-color')]
    const light = await colors()
    await open(WIDE, { attrs: { 'data-theme': 'dark' } })
    const dark = await colors()
    expect([new Set(light).size, new Set(dark).size, light.filter((color) => dark.includes(color))]).toEqual([3, 3, []])
  })

  it('document-viewer/close: a press on the scrim and Escape close it, and a long name keeps its extension', async () => {
    await open(PHONE, { name: 'statement-of-the-complete-year-with-all-the-months-2026.pdf' })
    const [start, end] = [part('name').locator('[aria-hidden]').first(), part('name').locator('[aria-hidden]').last()]
    expect(await start.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    const [x, , width] = await box('[data-part="name"] [aria-hidden]:last-child')
    expect([await end.textContent(), x + width <= (await box('[data-part="share"]'))[0]]).toEqual(['.pdf', true])
    // A copy of the name gives the full name. The event has its own data, thus the test does not change the clipboard.
    const copy = () =>
      page.evaluate(() => {
        const event = new ClipboardEvent('copy', { clipboardData: new DataTransfer(), bubbles: true, cancelable: true })
        getSelection()?.getRangeAt(0).startContainer.parentElement?.dispatchEvent(event)
        return event.clipboardData?.getData('text/plain')
      })
    const [nameX, nameY, nameWidth, nameHeight] = await box('[data-part="name"]')
    await page.mouse.move(nameX + 1, nameY + nameHeight / 2)
    await page.mouse.down()
    await page.mouse.move(nameX + nameWidth - 1, nameY + nameHeight / 2, { steps: 6 })
    await page.mouse.up()
    const full = 'statement-of-the-complete-year-with-all-the-months-2026.pdf'
    expect(await copy()).toBe(full)
    await page.mouse.click(nameX + 20, nameY + nameHeight / 2, { clickCount: 3 })
    expect(await copy()).toBe(full)
    // With a text size of 200 %, the name wraps in the header.
    const inHeader = async () => {
      const [[, top, , height], [, nameTop, , size]] = [await box('[data-part="header"]'), await box('[data-part="name"]')]
      return [size > 48, nameTop >= top, nameTop + size <= top + height]
    }
    await textSize(page, 200)
    expect([await misfits(page, '[data-part="header"]'), await inHeader(), (await box('[data-part="name"]'))[3] > 100]).toEqual([[], [true, true, true], true])
    // The wide window has a header of a different height, and the name has fewer lines.
    await page.setViewportSize({ width: 800, height: 760 })
    await expect.poll(inHeader).toEqual([true, true, true])
    const closed = async () => {
      await expect.poll(() => page.locator('[data-mono="document-viewer"]').count()).toBe(0)
      return page.evaluate(() => document.activeElement?.id)
    }
    await open(WIDE)
    await page.mouse.click(80, 400)
    expect(await closed()).toBe('view')
    await open(WIDE, { keyboard: true })
    await page.keyboard.press('Escape')
    expect(await closed()).toBe('view')
  })
})
