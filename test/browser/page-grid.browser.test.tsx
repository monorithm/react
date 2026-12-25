// @vitest-environment node
// The utility mono-grid in a real Chrome: the columns and the gutter of the page at each window width.
import type { Browser, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openPage } from './harness'

let browser: Browser
let page: Page

beforeAll(async () => {
  ;({ browser, page } = await openPage(`<div class="mono-grid">${'<span>1</span>'.repeat(12)}</div>`))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

describe('The page grid in Chrome', () => {
  it.each([
    [320, 4, '12px'],
    [767, 4, '12px'],
    [768, 8, '16px'],
    [1023, 8, '16px'],
    [1024, 12, '16px'],
  ])('in a window of %i px, the page has %i columns with a gutter of %s', async (width, columns, gutter) => {
    await page.setViewportSize({ width, height: 600 })
    const look = await page.locator('.mono-grid').evaluate((el) => {
      const css = getComputedStyle(el)
      const widths = css.gridTemplateColumns.split(' ').map(Number.parseFloat)
      return { columns: widths.length, same: Math.max(...widths) - Math.min(...widths) < 0.1, gaps: [css.columnGap, css.rowGap], over: el.scrollWidth - el.clientWidth }
    })
    expect(look).toEqual({ columns, same: true, gaps: [gutter, gutter], over: 0 })
  })
})
