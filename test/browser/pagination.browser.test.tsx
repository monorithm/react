// @vitest-environment node
// The browser test of the Pagination in a real Chrome: the two layouts, the sizes, the current page, the focus ring, the
// direction, and the themes. Each test name starts with the id of a clause of ir/contracts/pagination.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Pagination } from '@monorithm/react/components/pagination'
import { openClient } from './bundle'
import { box, openPage, style } from './harness'
import { forceColors, styles } from './navigation'
import { asShown } from './text'

let browser: Browser
let page: Page
const html = renderToStaticMarkup(<Pagination page={2} pageCount={120} shown={20} total={2400} />)
const at = (id: string, attrs: string) => `<div id="${id}" ${attrs}>${html}</div>`

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      at('pointer', 'data-density="pointer"'),
      at('touch', 'data-density="touch"'),
      at('rtl', 'data-density="pointer" dir="rtl"'),
      at('light', 'data-theme="light"'),
      at('dark', 'data-theme="dark"'),
      `<div id="more-rtl" dir="rtl">${renderToStaticMarkup(<Pagination layout="load-more" shown={20} total={86} messages={{ count: (shown, total) => `${shown} of ${total} orders` }} />)}</div>`,
    ].join(''),
  ))
  await page.setViewportSize({ width: 1024, height: 800 })
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const page_ = (id: string, n: number) => `#${id} [aria-label="Page ${n}"]`
const part = (id: string, name: string) => `#${id} [data-part="${name}"]`

describe('Pagination in Chrome', () => {
  // The first test: the first control of the page gets the focus.
  it('pagination/focus: Tab goes to each control in sequence and shows the ring of the language', async () => {
    const names: (string | null | undefined)[] = []
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab')
      names.push(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')))
    }
    expect(names).toEqual(['Previous page', 'Page 1', 'Page 2'])
    expect(await style(page, page_('pointer', 2), 'outline-width')).toBe('2px')
    expect(await style(page, page_('pointer', 2), 'outline-color')).toBe('rgb(92, 163, 255)')
  })

  it('pagination/target: 32 px for pointer, 44 px for touch, wider for a long number, with a gap of 4 px', async () => {
    const one = await box(page, page_('pointer', 1))
    const two = await box(page, page_('pointer', 2))
    expect([one.width, one.height, two.x - (one.x + one.width)]).toEqual([32, 32, 4])
    expect((await box(page, page_('pointer', 120))).width).toBeGreaterThan(32)
    const touch = await box(page, page_('touch', 1))
    expect([touch.width, touch.height]).toEqual([44, 44])
  })

  it('pagination/target: the pages start at the start edge, and the arrows have the text color', async () => {
    for (const id of ['pointer', 'rtl']) {
      const [area, first] = [await box(page, `#${id}`), await box(page, part(id, 'previous'))]
      expect(id === 'rtl' ? area.x + area.width - (first.x + first.width) : first.x - area.x).toBe(0)
    }
    expect([await style(page, part('dark', 'next'), 'color'), await style(page, page_('dark', 1), 'color')]).toEqual(['rgb(224, 224, 224)', 'rgb(176, 176, 176)'])
    expect([await style(page, part('light', 'next'), 'color'), await style(page, page_('light', 1), 'color')]).toEqual(['rgb(30, 30, 30)', 'rgb(82, 82, 82)'])
  })

  it('pagination/current: the selected fill, a border of 1 px, and the strong weight', async () => {
    expect(await style(page, page_('dark', 2), 'background-color')).toBe('rgb(37, 37, 37)')
    expect(await style(page, page_('dark', 2), 'box-shadow')).toContain('rgb(46, 46, 46) 0px 0px 0px 1px inset')
    expect(await style(page, page_('light', 2), 'color')).toBe('rgb(10, 10, 10)')
    expect(await style(page, page_('light', 2), 'font-weight')).toBe('500')
    expect(await style(page, page_('light', 1), 'font-weight')).toBe('400')
  })

  it('pagination/direction: in right-to-left, the first page is at the right and the arrows mirror', async () => {
    expect((await box(page, page_('rtl', 1))).x).toBeGreaterThan((await box(page, page_('rtl', 3))).x)
    expect((await box(page, part('rtl', 'previous'))).x).toBeGreaterThan((await box(page, page_('rtl', 1))).x)
    expect(await style(page, `${part('rtl', 'next')} svg`, 'scale')).toBe('-1 1')
    expect(await style(page, `${part('pointer', 'next')} svg`, 'scale')).toBe('none')
    expect(await style(page, `${part('pointer', 'previous')} span`, 'rotate')).toBe('180deg')
    // The count keeps its direction.
    expect(await asShown(page, part('more-rtl', 'count'))).toBe('20 of 86 orders')
  })

  it('pagination/layouts: the pages from 768 px, the count and Load more below 768 px', async () => {
    const shows = async () => [await page.locator(part('pointer', 'pages')).isVisible(), await page.locator(part('pointer', 'more')).isVisible()]
    await page.setViewportSize({ width: 768, height: 800 })
    expect(await shows()).toEqual([true, false])
    await page.setViewportSize({ width: 767, height: 800 })
    expect(await shows()).toEqual([false, true])
    await page.setViewportSize({ width: 320, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    expect(await page.locator(`${part('pointer', 'more')} button`).innerText()).toContain('Load more')
  })

  it('pagination/focus-stays: when the window crosses 768 px, the focus goes to the part that shows, and a focus ring comes into view', async () => {
    const client = await openClient({ list: '' }, `
import { Pagination } from '@monorithm/react/components/pagination'
const space = <div style={{ height: 1500 }} />
const cells = { list: <>{space}<Pagination page={2} pageCount={12} shown={20} total={240} /><button>After</button>{space}</> }`)
    const live = await client.open({ width: 800 })
    /** The control with the focus, and if it is fully in the window. */
    const focused = () =>
      live.evaluate(() => {
        const control = document.activeElement as HTMLElement
        const { top, bottom } = control.getBoundingClientRect()
        return [control.getAttribute('aria-label') ?? control.dataset.part, top >= 0 && bottom <= innerHeight]
      })
    /** Puts the pagination at the bottom of a window of 720 px. */
    const atTheBottom = () => live.evaluate(() => document.querySelector('[data-mono="pagination"]')!.scrollIntoView({ block: 'end' }))
    // The user of a keyboard: the new window is so low that the place of the pagination is out of it.
    await live.keyboard.press('Shift')
    await live.getByRole('button', { name: 'Next page' }).focus()
    await atTheBottom()
    await live.setViewportSize({ width: 700, height: 300 })
    await expect.poll(focused, { timeout: 5_000 }).toEqual(['count', true])
    await live.setViewportSize({ width: 700, height: 720 })
    await live.getByRole('button', { name: 'Load more' }).focus()
    await atTheBottom()
    await live.setViewportSize({ width: 800, height: 300 })
    await expect.poll(focused, { timeout: 5_000 }).toEqual(['Page 2', true])
    // After a press with a pointer, the user reads the top of the page. The page stays there, also when the focus came from a key.
    await live.setViewportSize({ width: 700, height: 720 })
    await live.getByRole('button', { name: 'Load more' }).focus()
    await live.getByRole('button', { name: 'Load more' }).click()
    await live.evaluate(() => window.scrollTo({ top: 0 }) as unknown as undefined)
    await live.setViewportSize({ width: 800, height: 300 })
    await expect.poll(focused, { timeout: 5_000 }).toEqual(['Page 2', false])
    expect(await live.evaluate(() => scrollY)).toBe(0)
    await client.browser.close()
  })

  // The last test: it changes the colors of the page.
  it('pagination/forced-colors: system colors show the current page and its focus ring', async () => {
    await page.setViewportSize({ width: 1024, height: 800 })
    const system = await forceColors(page)
    const current = page_('dark', 2)
    // The last key was Tab, thus the control shows its ring.
    await page.locator(current).focus()
    const look = () => styles(page, [current, 'background-color'], [current, 'color'], [current, 'outline-style'], [current, 'outline-color'])
    // The colors change in 150 ms.
    await expect.poll(look, { timeout: 10_000 }).toEqual([system.Highlight, system.HighlightText, 'solid', system.CanvasText])
  })
})
