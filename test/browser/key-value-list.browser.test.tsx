// @vitest-environment node
// The browser test of the Key-value list in a real Chrome: the layout, the wrap, the direction, and the themes. Each test
// name starts with the id of a clause of ir/contracts/key-value-list.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import { box, cell, openPage, style } from './harness'
import { asShown, withLargeText } from './text'

let browser: Browser
let page: Page
const html = renderToStaticMarkup(
  <KeyValueList
    items={[
      { label: 'Customer', value: 'Alex Kim' },
      { label: 'Address', value: 'A long address with many words that do not fit on one line of the list' },
      { label: 'Reference', value: 'x'.repeat(80) },
      { label: 'Note' },
      { label: 'Total', value: '120.00', numeric: true, strong: true },
    ]}
  />,
)
const long = 'The total of the delivery costs and the taxes of this order'
/** An empty box on the base line of its text. */
const base = <i style={{ display: 'inline-block' }} />
const words = renderToStaticMarkup(
  <KeyValueList
    items={[
      { label: long, value: '1,234,567,890,123.00 EUR', numeric: true },
      { label: long, value: 'Courier' },
      { label: 'Weight, 2 parcels.', value: '2 x 1.5 kg.' },
      { label: <>Total{base}</>, value: <span style={{ fontSize: 24 }}>120.00{base}</span> },
    ]}
  />,
)

/** In a popover, the box around the list has the width of its content. */
const fit = `<div style="display:inline-block">${html}</div>`

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', html),
      cell('touch', 'data-density="touch"', html),
      cell('rtl', 'data-density="pointer" dir="rtl"', html),
      cell('light', 'data-theme="light"', html),
      cell('dark', 'data-theme="dark"', html),
      cell('words', 'data-density="pointer"', words),
      cell('rtl-words', 'data-density="pointer" dir="rtl"', words),
      cell('fit', 'data-density="pointer"', fit),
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
    // The key and the value are on one base line, also when the value has a different size.
    const bases = await page.locator(`${row('words', 4)} i`).evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().bottom)))
    expect(bases[0]).toBe(bases[1])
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

  it('key-value-list/wrap: a long key has half of the width or less, and it gives its space to a long number', async () => {
    const list = await box(page, '#words dl')
    const [byNumber, byText] = [await box(page, `${row('words', 1)} dt`), await box(page, `${row('words', 2)} dt`)]
    expect(byText.width).toBeCloseTo(list.width / 2, 0)
    expect(byNumber.width).toBeLessThan(byText.width)
    const number = await box(page, `${row('words', 1)} dd`)
    expect(number.x + number.width).toBeCloseTo(list.x + list.width, 0)
  })

  it('key-value-list/large-text: from a text size of 160 %, each value is below its key at the start side', async () => {
    const rows = (id: string, size: string) =>
      page.evaluate(
        ([list, text]) => {
          document.documentElement.style.fontSize = text!
          const all = [...document.querySelectorAll(`#${list} [data-part="row"]`)].map((row) => {
            const [key, value, box] = [row.children[0]!, row.children[1]!, row].map((el) => el!.getBoundingClientRect())
            const start = getComputedStyle(row).direction === 'rtl' ? Math.abs(value!.right - box!.right) : Math.abs(value!.left - box!.left)
            return { below: Math.round(value!.top - key!.bottom), start: start < 1, top: box!.top, bottom: box!.bottom, inside: value!.width <= box!.width + 0.5 }
          })
          document.documentElement.style.fontSize = ''
          return all.map((row, i) => [row.below >= 0 ? row.below : 'next to it', row.start, row.inside, i ? Math.round(row.top - all[i - 1]!.bottom) : 16])
        },
        [id, size],
      )
    for (const id of ['pointer', 'touch', 'rtl', 'words']) {
      for (const row of await rows(id, '150%')) expect([id, row[0], row[1]]).toEqual([id, 'next to it', false])
      for (const size of ['160%', '200%']) for (const row of await rows(id, size)) expect([id, size, ...row]).toEqual([id, size, 2, true, true, 16])
    }
  })

  it('key-value-list/large-text: the list keeps the width of its content in a box that has no width', async () => {
    const width = async () => (await box(page, '#fit dl')).width
    const usual = await width()
    expect(usual).toBeGreaterThan(200)
    expect(await withLargeText(page, width)).toBeGreaterThan(200)
    // The page has the type of the property. Without the type, the rule for a large text does not match.
    expect(await page.evaluate(() => [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule instanceof CSSPropertyRule && rule.name === '--kv-large').length)).toBeGreaterThan(0)
  })

  it('key-value-list/direction: in right-to-left, the key is at the right and the value is at the left', async () => {
    const list = await box(page, '#rtl dl')
    const key = await box(page, `${row('rtl', 1)} dt`)
    const value = await box(page, `${row('rtl', 1)} dd`)
    expect(key.x + key.width).toBeCloseTo(list.x + list.width, 0)
    expect(value.x).toBeCloseTo(list.x, 0)
    // A key and a value keep their direction.
    expect([await asShown(page, `${row('rtl-words', 3)} dt`), await asShown(page, `${row('rtl-words', 3)} dd`)]).toEqual(['Weight, 2 parcels.', '2 x 1.5 kg.'])
  })
})
