// @vitest-environment node
// The browser test of the Timeline in a real Chrome: the marks, the line, the layout, the direction, the motion, and the
// themes. Each test name starts with the id of a clause of ir/contracts/timeline.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Timeline } from '@monorithm/react/components/timeline'
import { misfits } from './fits'
import { box, cell, openPage, style } from './harness'
import { forceColors, styles } from './navigation'
import { asShown, withLargeText } from './text'

let browser: Browser
let page: Page
const html = renderToStaticMarkup(
  <Timeline
    label="Status"
    current={1}
    steps={[
      { label: 'Paid', date: '26 Oct, 09:14' },
      { label: 'Shipped with a long text that does not fit on one line of this list', date: '27 Oct, 08:30', note: 'with the courier' },
      { label: 'Delivered', date: 'Expected 28 Oct' },
    ]}
  />,
)
const words = renderToStaticMarkup(<Timeline label="Status" current={1} steps={[{ label: 'Sent, 1 of 2.', date: '27 Oct, 08:30', note: '2 parcels.' }, { label: 'x'.repeat(80), date: 'y'.repeat(80) }]} />)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', html),
      cell('touch', 'data-density="touch"', html),
      cell('rtl', 'data-density="pointer" dir="rtl"', html),
      cell('light', 'data-theme="light"', html),
      cell('dark', 'data-theme="dark"', html),
      cell('reduced', 'data-motion="reduced"', html),
      cell('words', 'data-density="pointer"', words),
      cell('rtl-words', 'data-density="pointer" dir="rtl"', words),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const part = (id: string, n: number, name: string) => `#${id} [data-part="step"]:nth-child(${n}) [data-part="${name}"]`

describe('Timeline in Chrome', () => {
  it('timeline/state-sign: a check, a dot in a ring of 2 px, and an empty ring of 1 px', async () => {
    expect(await page.locator(`${part('dark', 1, 'mark')} svg`).count()).toBe(1)
    expect((await box(page, `${part('dark', 1, 'mark')} svg`)).width).toBe(12)
    expect(await style(page, part('dark', 1, 'mark'), 'background-color')).toBe('rgb(92, 163, 255)')
    expect((await box(page, `${part('dark', 2, 'mark')} span`)).width).toBe(6)
    expect(await style(page, part('dark', 2, 'mark'), 'box-shadow')).toContain('rgb(92, 163, 255) 0px 0px 0px 2px inset')
    expect(await page.locator(`${part('dark', 3, 'mark')} *`).count()).toBe(0)
    expect(await style(page, part('light', 3, 'mark'), 'box-shadow')).toContain('rgb(196, 196, 196) 0px 0px 0px 1px inset')
  })

  it('timeline/line: 1 px at the center of the marks, from one mark to the next, with none after the last step', async () => {
    const [a, line, b] = [await box(page, part('pointer', 1, 'mark')), await box(page, part('pointer', 1, 'line')), await box(page, part('pointer', 2, 'mark'))]
    expect(line.width).toBe(1)
    expect(line.x + 0.5).toBeCloseTo(a.x + 10, 0)
    expect([line.y, line.y + line.height]).toEqual([a.y + a.height, b.y])
    expect(await page.locator(part('pointer', 3, 'line')).count()).toBe(0)
    expect(await style(page, part('dark', 1, 'line'), 'background-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, part('dark', 2, 'line'), 'background-color')).toBe('rgb(46, 46, 46)')
  })

  it('timeline/layout: a mark of 20 px, a gap of 12 px, the date below the label, and a long text that wraps', async () => {
    const mark = await box(page, part('pointer', 1, 'mark'))
    const label = await box(page, part('pointer', 1, 'label'))
    const date = await box(page, part('pointer', 1, 'date'))
    expect([mark.width, mark.height, label.x - (mark.x + mark.width)]).toEqual([20, 20, 12])
    expect(label.y + label.height / 2).toBeCloseTo(mark.y + mark.height / 2, 0)
    expect(date.y).toBe(label.y + label.height + 2)
    expect((await box(page, part('pointer', 2, 'label'))).height).toBeGreaterThan(label.height)
    expect((await box(page, part('pointer', 2, 'line'))).height).toBeGreaterThan((await box(page, part('pointer', 1, 'line'))).height)
    // A word that is longer than the line also wraps.
    for (const name of ['label', 'date']) expect((await box(page, part('words', 2, name))).height).toBeGreaterThan((await box(page, part('words', 1, name))).height)
    expect(await page.locator('#words ol').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('timeline/layout: with a text of 200 %, the marks are at the center of the first line, and the lines go from mark to mark', async () => {
    await withLargeText(page, async () => {
      for (const id of ['pointer', 'touch']) {
        const [first, next, line] = [await box(page, part(id, 1, 'mark')), await box(page, part(id, 2, 'mark')), await box(page, part(id, 1, 'line'))]
        const label = await box(page, part(id, 1, 'label'))
        expect([id, first.width, first.y + 10 - (label.y + label.height / 2)]).toEqual([id, 20, 0])
        expect([id, line.y, line.y + line.height]).toEqual([id, first.y + 20, next.y])
        expect([id, await misfits(page, `#${id}`)]).toEqual([id, []])
      }
    })
  })

  it('timeline/style: the sizes of the density, and the strong weight on the current label', async () => {
    expect(await style(page, part('pointer', 1, 'label'), 'font-size')).toBe('13px')
    expect(await style(page, part('touch', 1, 'label'), 'font-size')).toBe('14px')
    expect(await style(page, part('touch', 1, 'date'), 'font-size')).toBe('13px')
    expect(await style(page, part('pointer', 1, 'label'), 'font-weight')).toBe('400')
    expect(await style(page, part('pointer', 2, 'label'), 'font-weight')).toBe('500')
    expect(await style(page, part('light', 2, 'label'), 'color')).toBe('rgb(10, 10, 10)')
    expect(await style(page, part('light', 3, 'label'), 'color')).toBe('rgb(82, 82, 82)')
  })

  it('timeline/direction: in right-to-left, the mark and the line are at the right of the text', async () => {
    const mark = await box(page, part('rtl', 1, 'mark'))
    const label = await box(page, part('rtl', 1, 'label'))
    const line = await box(page, part('rtl', 1, 'line'))
    expect(mark.x).toBe(label.x + label.width + 12)
    expect(line.x + 0.5).toBeCloseTo(mark.x + 10, 0)
    expect(await style(page, `${part('rtl', 1, 'mark')} svg`, 'scale')).toBe('none')
    // A label and a date keep their direction.
    expect([await asShown(page, part('rtl-words', 1, 'label')), await asShown(page, part('rtl-words', 1, 'date'))]).toEqual(['Sent, 1 of 2.', '27 Oct, 08:30 \u00b7 2 parcels.'])
  })

  it('timeline/motion: only the colors change in 150 ms, also with reduced motion', async () => {
    for (const id of ['pointer', 'reduced']) {
      expect(await style(page, part(id, 1, 'mark'), 'transition-duration')).toBe('0.15s')
      expect(await style(page, part(id, 1, 'mark'), 'transition-property')).toBe('background-color, box-shadow, color')
    }
  })

  // The last test: it changes the colors of the page.
  it('timeline/forced-colors: system colors show the marks, their rings, the dot, and the lines', async () => {
    const system = await forceColors(page)
    const [done, current, upcoming] = [part('dark', 1, 'mark'), part('dark', 2, 'mark'), part('dark', 3, 'mark')]
    const look = () => styles(page, [done, 'background-color'], [done, 'color'], [`${current} span`, 'background-color'], [part('dark', 1, 'line'), 'background-color'], [part('dark', 2, 'line'), 'background-color'])
    // The colors change in 150 ms.
    await expect.poll(look, { timeout: 10_000 }).toEqual([system.Highlight, system.HighlightText, system.Highlight, system.Highlight, system.CanvasText])
    expect(await styles(page, [current, 'border-top-width'], [current, 'border-top-color'])).toEqual(['2px', system.Highlight])
    expect(await styles(page, [upcoming, 'border-top-width'], [upcoming, 'border-top-color'])).toEqual(['1px', system.CanvasText])
    expect((await box(page, current)).width).toBe(20)
  })
})
