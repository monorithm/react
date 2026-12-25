// @vitest-environment node
// The browser test of the Sidebar in a real Chrome: the sizes, the states, the focus ring, the scroll, the direction, and
// the themes. Each test name starts with the id of a clause of ir/contracts/sidebar.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Sidebar } from '@monorithm/react/components/sidebar'
import { IconBox } from '@monorithm/react/icons'
import { box, openPage, style } from './harness'

let browser: Browser
let page: Page
const icon = <IconBox />
const html = renderToStaticMarkup(
  <Sidebar
    label="Main"
    current="overview"
    groups={[
      {
        label: 'Sell',
        destinations: [
          { value: 'overview', label: 'Overview', icon, href: '#a' },
          { value: 'orders', label: 'Orders', icon, href: '#b', count: 12 },
          { value: 'long', label: 'A destination with a very long name', icon, href: '#c', dot: 'New items' },
          { value: 'off', label: 'Off', icon, disabled: true },
        ],
      },
    ]}
  />,
)
const at = (id: string, attrs: string, height = 400) => `<div id="${id}" ${attrs} style="display:flex;height:${height}px;width:600px">${html}<div class="content" style="flex:1"></div></div>`

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      at('pointer', 'data-density="pointer"'),
      at('touch', 'data-density="touch"'),
      at('rtl', 'data-density="pointer" dir="rtl"'),
      at('light', 'data-theme="light"'),
      at('dark', 'data-theme="dark"'),
      at('low', 'data-density="touch"', 150),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const bar = (id: string) => `#${id} nav`
const item = (id: string, n: number) => `#${id} li:nth-child(${n}) a`
const inside = (id: string, n: number, name: string) => `${item(id, n)} [data-part="${name}"]`

describe('Sidebar in Chrome', () => {
  // The first test: the first link of the page gets the focus.
  it('sidebar/keyboard: the focus ring shows on the row, inside the edges of the sidebar', async () => {
    await page.keyboard.press('Tab')
    expect(await style(page, item('pointer', 1), 'outline-width')).toBe('2px')
    expect(await style(page, item('pointer', 1), 'outline-color')).toBe('rgb(92, 163, 255)')
    const [b, a] = [await box(page, bar('pointer')), await box(page, item('pointer', 1))]
    expect(a.x - b.x).toBeGreaterThanOrEqual(4)
    expect(b.x + b.width - 1 - (a.x + a.width)).toBeGreaterThanOrEqual(4)
  })

  it('sidebar/bar: 240 px wide on the background fill, with a line of 1 px at the end side', async () => {
    expect((await box(page, bar('pointer'))).width).toBe(240)
    expect(await style(page, bar('dark'), 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await style(page, bar('light'), 'background-color')).toBe('rgb(250, 250, 250)')
    expect([await style(page, bar('dark'), 'border-right-width'), await style(page, bar('dark'), 'border-left-width')]).toEqual(['1px', '0px'])
    expect(await style(page, bar('dark'), 'border-right-color')).toBe('rgb(37, 37, 37)')
  })

  it('sidebar/group-label: 30 px high, in the caption size and the muted text color', async () => {
    expect((await box(page, '#pointer [data-part="group-label"]')).height).toBe(30)
    expect(await style(page, '#pointer [data-part="group-label"]', 'font-size')).toBe('12px')
    expect(await style(page, '#dark [data-part="group-label"]', 'color')).toBe('rgb(158, 158, 158)')
  })

  it('sidebar/destination: the full width, 36 px high for pointer and 48 px for touch', async () => {
    const a = await box(page, item('pointer', 1))
    expect([a.width, a.height]).toEqual([240 - 32 - 1, 36])
    expect((await box(page, item('touch', 1))).height).toBe(48)
    expect((await box(page, item('pointer', 2))).y - (a.y + a.height)).toBe(4)
  })

  it('sidebar/icon: the icon size of the density, 8 px before the label', async () => {
    const i = await box(page, inside('pointer', 1, 'icon'))
    expect([i.width, (await box(page, inside('pointer', 1, 'label'))).x - (i.x + i.width)]).toEqual([16, 8])
    expect((await box(page, inside('touch', 1, 'icon'))).width).toBe(20)
  })

  it('sidebar/label-long: a long label wraps, and nothing is cut', async () => {
    expect((await box(page, item('touch', 3))).height).toBeGreaterThanOrEqual(48)
    expect((await box(page, inside('touch', 3, 'label'))).height).toBeGreaterThan((await box(page, inside('touch', 1, 'label'))).height)
    expect(await page.locator(bar('touch')).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('sidebar/current: the selected fill, the text color, and the strong weight in each theme', async () => {
    expect(await style(page, item('dark', 1), 'background-color')).toBe('rgb(37, 37, 37)')
    expect(await style(page, item('light', 1), 'background-color')).toBe('rgb(235, 235, 235)')
    expect(await style(page, item('light', 1), 'color')).toBe('rgb(30, 30, 30)')
    expect([await style(page, inside('dark', 1, 'label'), 'font-weight'), await style(page, inside('dark', 2, 'label'), 'font-weight')]).toEqual(['500', '400'])
  })

  it('sidebar/hover: the hover fill in 150 ms, and the current destination keeps the selected fill', async () => {
    await page.locator(item('dark', 2)).hover()
    await page.waitForTimeout(200)
    expect(await style(page, item('dark', 2), 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await style(page, item('dark', 2), 'transition-duration')).toBe('0.15s')
    await page.locator(item('dark', 1)).hover()
    await page.waitForTimeout(200)
    expect(await style(page, item('dark', 1), 'background-color')).toBe('rgb(37, 37, 37)')
  })

  it('sidebar/count: the count and the dot are at the end side of the row', async () => {
    const a = await box(page, item('pointer', 2))
    const c = await box(page, `${item('pointer', 2)} [data-mono="badge"]`)
    expect(c.x + c.width).toBeCloseTo(a.x + a.width - 10, 0)
    expect((await box(page, inside('pointer', 3, 'dot'))).width).toBe(8)
    expect(await style(page, inside('dark', 3, 'dot'), 'background-color')).toBe('rgb(92, 163, 255)')
  })

  it('sidebar/scroll: in a low window, the sidebar scrolls, and its scroll does not go to the page', async () => {
    expect(await page.locator(bar('low')).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
    expect([await style(page, bar('low'), 'overflow-y'), await style(page, bar('low'), 'overscroll-behavior-y')]).toEqual(['auto', 'contain'])
  })

  it('sidebar/direction: in right-to-left, the sidebar is at the right and the count is at the left', async () => {
    expect((await box(page, bar('rtl'))).x).toBeGreaterThan((await box(page, '#rtl .content')).x)
    expect(await style(page, bar('rtl'), 'border-left-width')).toBe('1px')
    const label = await box(page, inside('rtl', 2, 'label'))
    expect((await box(page, inside('rtl', 2, 'icon'))).x).toBeGreaterThan(label.x)
    expect((await box(page, `${item('rtl', 2)} [data-mono="badge"]`)).x).toBeLessThan(label.x)
  })
})
