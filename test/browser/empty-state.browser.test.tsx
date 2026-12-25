// @vitest-environment node
// The browser test of the Empty state in a real Chrome: the icon, the layout, the text, and the themes. Each test name
// starts with the id of a clause of ir/contracts/empty-state.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { IconBox } from '@monorithm/react/icons'
import { box, openPage, style } from './harness'

let browser: Browser
let page: Page
const text = 'When a customer orders an item, the order shows here. Share the link of the page to find customers.'
const html = renderToStaticMarkup(<EmptyState title="No orders at this time" text={text} icon={<IconBox />} action={{ label: 'Share the page' }} />)
const at = (id: string, attrs: string, width: number) => `<div id="${id}" ${attrs} style="width:${width}px">${html}</div>`

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      at('pointer', 'data-density="pointer"', 600),
      at('touch', 'data-density="touch"', 600),
      at('narrow', 'data-density="touch" dir="rtl"', 240),
      at('light', 'data-theme="light"', 600),
      at('dark', 'data-theme="dark"', 600),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const part = (id: string, name: string) => `#${id} [data-part="${name}"]`

describe('Empty state in Chrome', () => {
  it('empty-state/icon: an icon of 22 px on a round fill of 48 px', async () => {
    const mark = await box(page, part('pointer', 'icon'))
    const icon = await box(page, `${part('pointer', 'icon')} svg`)
    expect([mark.width, mark.height, icon.width, icon.height]).toEqual([48, 48, 22, 22])
    expect(await style(page, part('dark', 'icon'), 'background-color')).toBe('rgb(37, 37, 37)')
    expect(await style(page, part('light', 'icon'), 'background-color')).toBe('rgb(235, 235, 235)')
  })

  it('empty-state/layout: one column at the center, with a maximum width of 300 px', async () => {
    const root = await box(page, '#pointer [data-mono="empty-state"]')
    const p = await box(page, part('pointer', 'text'))
    const button = await box(page, '#pointer button')
    expect(p.width).toBe(300)
    expect(p.x + p.width / 2).toBeCloseTo(root.x + root.width / 2, 0)
    expect(button.x + button.width / 2).toBeCloseTo(root.x + root.width / 2, 0)
    expect(button.y).toBeGreaterThan(p.y + p.height)
  })

  it('empty-state/layout: in a narrow right-to-left container, the text wraps and nothing is cut', async () => {
    const overflow = await page.locator('#narrow').evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow).toBe(0)
  })

  it('empty-state/style: the title-3 size and the small size of the density', async () => {
    expect(await style(page, part('pointer', 'title'), 'font-size')).toBe('16px')
    expect(await style(page, part('touch', 'title'), 'font-size')).toBe('17px')
    expect(await style(page, part('pointer', 'title'), 'font-weight')).toBe('500')
    expect(await style(page, part('pointer', 'text'), 'font-size')).toBe('13px')
    expect(Math.round(parseFloat(await style(page, part('pointer', 'text'), 'line-height')))).toBe(19)
    expect(Math.round(parseFloat(await style(page, part('touch', 'text'), 'line-height')))).toBe(20)
    expect(await style(page, part('light', 'title'), 'color')).toBe('rgb(10, 10, 10)')
    expect(await style(page, part('light', 'text'), 'color')).toBe('rgb(82, 82, 82)')
  })
})
