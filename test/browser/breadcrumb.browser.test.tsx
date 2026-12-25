// @vitest-environment node
// The browser test of the Breadcrumb in a real Chrome: the colors, the target, the ellipsis, the focus ring, the
// direction, and the themes. Each test name starts with the id of a clause of ir/contracts/breadcrumb.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconStore } from '@monorithm/react/icons'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page
const html = renderToStaticMarkup(<Breadcrumb items={[{ label: 'Sales', href: '#sales', icon: <IconStore /> }, { label: 'Overview' }]} />)
const long = renderToStaticMarkup(<Breadcrumb items={[{ label: 'An area with a very long name in the header', href: '#a' }, { label: 'The current page' }]} />)
const longPage = renderToStaticMarkup(
  <Breadcrumb items={[{ label: 'Sales', href: '#a' }, { label: 'Orders', href: '#b' }, { label: 'A long name of the current page in the header' }]} />,
)
const action = renderToStaticMarkup(<Breadcrumb items={[{ label: 'Sales', onClick: () => {} }, { label: 'Overview' }]} />)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', html),
      cell('touch', 'data-density="touch"', html),
      cell('rtl', 'data-density="pointer" dir="rtl"', html),
      cell('light', 'data-theme="light"', html),
      cell('dark', 'data-theme="dark"', html),
      cell('long', 'data-density="pointer"', long),
      cell('long-rtl', 'data-density="pointer" dir="rtl"', long),
      cell('action', 'data-density="pointer"', action),
      ...[240, 320, 420].map((width) => `<div id="w${width}" data-density="pointer" style="width:${width}px">${longPage}</div>`),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const current = (id: string) => `#${id} [aria-current="page"]`

/** The first letter of a text is in the box of its element. Thus the ellipsis is at the end of the text. */
const startShows = (selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!
    const range = document.createRange()
    range.setStart(text, 0)
    range.setEnd(text, 1)
    const [letter, edge] = [range.getBoundingClientRect(), text.parentElement!.getBoundingClientRect()]
    return letter.left >= edge.left - 0.5 && letter.right <= edge.right + 0.5
  })

describe('Breadcrumb in Chrome', () => {
  // The first test: the first link of the page gets the focus.
  it('breadcrumb/focus: Tab goes to the link and shows the ring of the language', async () => {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.closest('div[id]')?.id)).toBe('pointer')
    expect(await style(page, '#pointer a', 'outline-width')).toBe('2px')
    expect(await style(page, '#pointer a', 'outline-offset')).toBe('2px')
    expect(await style(page, '#pointer a', 'outline-color')).toBe('rgb(92, 163, 255)')
  })

  it('breadcrumb/style: the body size, the muted color of a level, and the text color of the page', async () => {
    expect(await style(page, '#pointer a', 'font-size')).toBe('14px')
    expect(await style(page, '#touch a', 'font-size')).toBe('16px')
    expect(await style(page, '#dark a', 'color')).toBe('rgb(158, 158, 158)')
    expect(await style(page, current('dark'), 'color')).toBe('rgb(224, 224, 224)')
    expect(await style(page, current('light'), 'color')).toBe('rgb(30, 30, 30)')
    // A level with an action and no URL has the look of a link.
    for (const prop of ['color', 'font-size', 'font-family', 'padding', 'border-width', 'background-color', 'text-align', 'cursor', 'height']) {
      expect([prop, await style(page, '#action button', prop)]).toEqual([prop, await style(page, '#pointer a', prop)])
    }
  })

  it('breadcrumb/separator: 20 px wide, in the faint text color', async () => {
    expect((await box(page, '#pointer [data-part="separator"]')).width).toBe(20)
    expect(await style(page, '#dark [data-part="separator"]', 'color')).toBe('rgb(72, 72, 72)')
  })

  it('breadcrumb/icon: the icon size of the density', async () => {
    expect((await box(page, '#pointer [data-part="icon"]')).width).toBe(16)
    expect((await box(page, '#touch [data-part="icon"]')).width).toBe(20)
  })

  it('breadcrumb/target: 24 px high or more for pointer, 44 px or more for touch', async () => {
    expect((await box(page, '#pointer a')).height).toBeGreaterThanOrEqual(24)
    expect((await box(page, '#touch a')).height).toBeGreaterThanOrEqual(44)
  })

  it('breadcrumb/hover: only a link has the hover fill, in 150 ms', async () => {
    await page.locator('#dark a').hover()
    await page.waitForTimeout(250)
    expect(await style(page, '#dark a', 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await style(page, '#dark a', 'transition-duration')).toBe('0.15s')
    await page.locator(current('dark')).hover()
    expect(await style(page, current('dark'), 'background-color')).toBe('rgba(0, 0, 0, 0)')
  })

  it('breadcrumb/long: one line in a narrow header, and the level becomes shorter before the page', async () => {
    const cut = (s: string) => page.locator(s).first().evaluate((el) => el.scrollWidth > el.clientWidth)
    expect((await box(page, '#long nav')).height).toBe((await box(page, '#pointer nav')).height)
    expect(await cut('#long a [data-part="label"]')).toBe(true)
    expect(await cut(`${current('long')} [data-part="label"]`)).toBe(false)
    expect(await page.locator('#long').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('breadcrumb/long: next to a long page, each level shows the start of its name and nothing overlaps', async () => {
    for (const width of [240, 320, 420]) {
      const items = await page.locator(`#w${width} li`).evaluateAll((list) => list.map((li) => {
        const [item, name] = [li.getBoundingClientRect(), li.querySelector('[data-part="label"]')!.getBoundingClientRect()]
        return { start: item.left, end: item.right, name: name.width, content: Math.max(...[...li.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right)) }
      }))
      expect(items.slice(0, 2).every((item) => item.name >= 24)).toBe(true)
      expect(items.every((item, i) => item.content <= item.end + 0.5 && item.end <= (items[i + 1]?.start ?? Infinity) + 0.5)).toBe(true)
      expect(await page.locator(`#w${width}`).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    }
  })

  it('breadcrumb/direction: in right-to-left, the area is at the right of the page', async () => {
    expect((await box(page, '#rtl a')).x).toBeGreaterThan((await box(page, current('rtl'))).x)
    // A name keeps the direction of its script: the ellipsis does not take the start of a left-to-right name.
    expect(await startShows('#long-rtl a [data-part="label"]')).toBe(true)
  })
})
