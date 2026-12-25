// @vitest-environment node
// The browser test of the Breadcrumb in a real Chrome: the colors, the target, the ellipsis, the focus ring, the
// direction, and the themes. Each test name starts with the id of a clause of ir/contracts/breadcrumb.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconStore } from '@monorithm/react/icons'
import { box, cell, openPage, style } from './harness'
import { startShows, withLargeText } from './text'

let browser: Browser
let page: Page
const html = renderToStaticMarkup(<Breadcrumb items={[{ label: 'Sales', href: '#sales', icon: <IconStore /> }, { label: 'Overview' }]} />)
const long = renderToStaticMarkup(<Breadcrumb items={[{ label: 'An area with a very long name in the header', href: '#a' }, { label: 'The current page' }]} />)
const longPage = renderToStaticMarkup(
  <Breadcrumb items={[{ label: 'Sales', href: '#a' }, { label: 'Orders', href: '#b' }, { label: 'A long name of the current page in the header' }]} />,
)
const short = renderToStaticMarkup(<Breadcrumb items={[{ label: 'Sales', href: '#a' }, { label: 'Overview' }]} />)
const icon = renderToStaticMarkup(<Breadcrumb items={[{ label: 'An area with a long name', href: '#a', icon: <IconStore /> }, { label: 'The current page of the area' }]} />)
const names = renderToStaticMarkup(<Breadcrumb items={[{ label: 'HR', href: '#a', icon: <IconStore /> }, { label: 'EU', href: '#b' }, { label: 'IT' }]} />)
const three = renderToStaticMarkup(<Breadcrumb items={[{ label: 'Sales', href: '#a' }, { label: 'Orders', href: '#b' }, { label: 'Order 1047' }]} />)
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
      `<div id="large" data-density="pointer" style="width:640px">${short}</div>`,
      `<div id="large-touch" data-density="touch" style="width:640px">${short}</div>`,
      `<div id="large-icon" data-density="pointer" style="width:320px">${icon}</div>`,
      ...['pointer', 'touch'].map((density) => `<div id="names-${density}" data-density="${density}" style="width:640px">${names}</div>`),
      // The space next to a mark, a button, and an avatar in a window of 320 px.
      `<div id="narrow" data-density="touch" style="width:188px">${three}</div>`,
      `<div id="too-narrow" data-density="touch" style="width:140px">${three}</div>`,
      ...[240, 320, 420].map((width) => `<div id="w${width}" data-density="pointer" style="width:${width}px">${longPage}</div>`),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const current = (id: string) => `#${id} [aria-current="page"]`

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
    // The second page needs more than one half of the space. It gets it before the level gets more than the start of its name.
    for (const id of ['long', 'large-icon']) {
      expect([id, await cut(`#${id} a [data-part="label"]`), await cut(`${current(id)} [data-part="label"]`)]).toEqual([id, true, false])
      expect([id, await page.locator(`#${id}`).evaluate((el) => el.scrollWidth - el.clientWidth)]).toEqual([id, 0])
    }
  })

  it('breadcrumb/long: next to a long page, each level shows the start of its name and nothing overlaps', async () => {
    for (const width of [240, 320, 420]) {
      const items = await page.locator(`#w${width} li`).evaluateAll((list) => list.map((li) => {
        const [item, name] = [li.getBoundingClientRect(), li.querySelector('[data-part="label"]')!.getBoundingClientRect()]
        return { start: item.left, end: item.right, name: name.width, content: Math.max(...[...li.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right)) }
      }))
      expect(items.every((item) => item.name >= 24)).toBe(true)
      expect(items.every((item, i) => item.content <= item.end + 0.5 && item.end <= (items[i + 1]?.start ?? Infinity) + 0.5)).toBe(true)
      expect(await page.locator(`#w${width}`).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    }
  })

  it('breadcrumb/long: a short name has no space after it; with a text of 200 %, each name shows its start', async () => {
    /** The space between two names, and the width of each name that its text does not need. */
    const free = (id: string) => page.locator(`#${id} nav`).evaluate((nav) => {
      const boxes = [...nav.querySelectorAll(':is(a, [aria-current])')].map((el) => el.getBoundingClientRect())
      const rests = [...nav.querySelectorAll<HTMLElement>('[data-part="label"]')].map((el) => el.scrollWidth - Math.ceil(el.getBoundingClientRect().width))
      return [...new Set([...boxes.slice(1).map((box, i) => Math.round(box.left - boxes[i]!.right)), ...rests.map((rest) => (rest > 0 ? 'cut' : 20))])]
    })
    const wide = ['large', 'large-touch', 'names-pointer', 'names-touch']
    expect(await Promise.all(wide.map(free))).toEqual(wide.map(() => [20]))
    // Without the space for the three starts, each name is a little shorter, also the current page. Nothing goes out.
    expect(await startShows(page, `${current('too-narrow')} [data-part="label"]`)).toBe(true)
    expect(await page.locator('#too-narrow').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await withLargeText(page, async () => {
      expect(await Promise.all(wide.map(free))).toEqual(wide.map(() => [20]))
      for (const id of ['large-icon', 'narrow']) {
        for (const item of ['li:first-child', 'li:nth-last-child(2)', 'li:last-child']) expect([id, item, await startShows(page, `#${id} ${item} [data-part="label"]`)]).toEqual([id, item, true])
        expect([id, await page.locator(`#${id}`).evaluate((el) => el.scrollWidth - el.clientWidth)]).toEqual([id, 0])
      }
    })
  })

  it('breadcrumb/direction: in right-to-left, the area is at the right of the page', async () => {
    expect((await box(page, '#rtl a')).x).toBeGreaterThan((await box(page, current('rtl'))).x)
    // A name keeps the direction of its script: the ellipsis does not take the start of a left-to-right name.
    expect(await startShows(page, '#long-rtl a [data-part="label"]')).toBe(true)
  })
})
