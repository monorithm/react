// @vitest-environment node
// The browser test of the Key-value list in a real Chrome: the layout, the wrap, the direction, and the themes. Each test
// name starts with the id of a clause of ir/contracts/key-value-list.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page
const html = renderToStaticMarkup(
  <KeyValueList
    items={[
      { label: 'Customer', value: 'Ama Mensah' },
      { label: 'Address', value: 'A long address with many words that do not fit on one line of the list' },
      { label: 'Reference', value: 'x'.repeat(80) },
      { label: 'Note' },
      { label: 'Total', value: '120.00', numeric: true, strong: true },
    ]}
  />,
)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', html),
      cell('touch', 'data-density="touch"', html),
      cell('rtl', 'data-density="pointer" dir="rtl"', html),
      cell('light', 'data-theme="light"', html),
      cell('dark', 'data-theme="dark"', html),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const row = (id: string, n: number) => `#${id} [data-part="row"]:nth-child(${n})`

describe('Key-value list in Chrome', () => {
  it('key-value-list/layout: the key at the start, the value at the end, and a gap of 8 px between the rows', async () => {
    const list = await box(page, '#pointer dl')
    const key = await box(page, `${row('pointer', 1)} dt`)
    const value = await box(page, `${row('pointer', 1)} dd`)
    expect(key.x).toBe(list.x)
    expect(value.x + value.width).toBeCloseTo(list.x + list.width, 0)
    const [a, b] = [await box(page, row('pointer', 4)), await box(page, row('pointer', 5))]
    expect(b.y - (a.y + a.height)).toBe(8)
  })

  it('key-value-list/style: the small size of the density and the colors of each theme', async () => {
    expect(await style(page, `${row('pointer', 1)} dt`, 'font-size')).toBe('13px')
    expect(await style(page, `${row('touch', 1)} dd`, 'font-size')).toBe('14px')
    expect(await style(page, `${row('dark', 1)} dt`, 'color')).toBe('rgb(176, 176, 176)')
    expect(await style(page, `${row('light', 1)} dd`, 'color')).toBe('rgb(30, 30, 30)')
    expect(await style(page, `${row('light', 5)} dd`, 'color')).toBe('rgb(10, 10, 10)')
  })

  it('key-value-list/wrap: a long value wraps and does not cover its key', async () => {
    for (const n of [2, 3]) {
      const key = await box(page, `${row('pointer', n)} dt`)
      const value = await box(page, `${row('pointer', n)} dd`)
      expect(value.height).toBeGreaterThan(key.height)
      expect(value.x).toBeGreaterThanOrEqual(key.x + key.width + 16)
    }
    expect(await page.locator('#pointer dl').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('key-value-list/direction: in right-to-left, the key is at the right and the value is at the left', async () => {
    const list = await box(page, '#rtl dl')
    const key = await box(page, `${row('rtl', 1)} dt`)
    const value = await box(page, `${row('rtl', 1)} dd`)
    expect(key.x + key.width).toBeCloseTo(list.x + list.width, 0)
    expect(value.x).toBeCloseTo(list.x, 0)
  })
})
