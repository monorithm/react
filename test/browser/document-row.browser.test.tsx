// @vitest-environment node
// The browser test of the Document row: the real CSS in the Chrome of the computer. Each test name starts with the id of
// a clause of ir/contracts/document-row.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DocumentList, DocumentRow } from '@monorithm/react/components/document-row'
import { box, openPage, style } from './harness'

const LONG = 'payout-statement-october-2026.pdf'
let browser: Browser
let page: Page

const cell = (id: string, attrs: string, width: number, node: React.ReactNode) => `<div id="${id}" ${attrs} style="width:${width}px">${renderToStaticMarkup(node)}</div>`
const ready = <DocumentRow name={LONG} size={240_000} details="3 pages" locale="en" onView={() => {}} onDownload={() => {}} />
const uploading = <DocumentRow name={LONG} size={240_000} state="uploading" uploaded={96_000} locale="en" onCancel={() => {}} />

beforeAll(async () => {
  const states = [
    ready,
    uploading,
    <DocumentRow key="e" name="photo.jpg" state="examining" />,
    <DocumentRow key="r" name="list.docx" state="refused" message="Use PDF or JPG." onRemove={() => {}} />,
    <DocumentRow key="f" name="scan.pdf" state="failed" onRetry={() => {}} onRemove={() => {}} />,
  ]
  ;({ browser, page } = await openPage(
    [
      cell('wide', 'data-density="pointer"', 560, ready),
      cell('narrow', 'data-density="pointer"', 280, ready),
      cell('rtl', 'data-density="pointer" dir="rtl"', 280, ready),
      cell('touch', 'data-density="touch"', 560, ready),
      cell('up', 'data-density="pointer"', 560, uploading),
      cell('up-rtl', 'data-density="pointer" dir="rtl"', 560, uploading),
      cell('light', 'data-theme="light"', 560, ready),
      cell(
        'list',
        'data-density="pointer"',
        560,
        <DocumentList label="Files">
          <DocumentRow key="1" name="a.pdf" />
          <DocumentRow key="2" name="b.pdf" />
        </DocumentList>,
      ),
      ...(['pointer', 'touch'] as const).flatMap((density) => states.map((s, i) => cell(`${density}-${i}`, `data-density="${density}"`, 560, s))),
    ].join(''),
  ))
}, 60_000)
afterAll(() => browser?.close())

const parts = (id: string) =>
  page.locator(`#${id} [data-part="name"] > [aria-hidden]`).evaluateAll((els) =>
    els.map((el) => ({ text: el.textContent, cut: el.scrollWidth > el.clientWidth, x: el.getBoundingClientRect().x, right: el.getBoundingClientRect().right })),
  )

describe('DocumentRow in Chrome', () => {
  it('document-row/name-cut: in a narrow row, the first part is cut and the end with the extension stays', async () => {
    const [start, end] = await parts('narrow')
    expect([start?.cut, end?.cut, end?.text]).toEqual([true, false, '2026.pdf'])
    const text = await box(page, '#narrow [data-part="text"]')
    expect(end?.right).toBeLessThanOrEqual(text.x + text.width + 0.5)
    expect((await parts('wide')).some((p) => p.cut)).toBe(false)
  })

  it('document-row/direction: in right-to-left, the page is at the right, and the extension stays at the end of the name', async () => {
    const [row, sheet, actions] = [await box(page, '#rtl [data-mono]'), await box(page, '#rtl [data-part="page"]'), await box(page, '#rtl [data-part="actions"]')]
    expect(row.x + row.width - (sheet.x + sheet.width)).toBe(14)
    expect(actions.x - row.x).toBe(14)
    const [start, end] = await parts('rtl')
    expect(end?.x ?? 0).toBeGreaterThan(start?.x ?? 0)
  })

  it('document-row/size: each state has the same height, for pointer and for touch', async () => {
    for (const density of ['pointer', 'touch']) {
      const heights = await Promise.all([0, 1, 2, 3, 4].map(async (i) => (await box(page, `#${density}-${i} [data-mono]`)).height))
      expect(new Set(heights)).toEqual(new Set([68]))
    }
  })

  it('document-row/density: an action is 32 px for pointer and 44 px for touch', async () => {
    expect((await box(page, '#wide button')).width).toBe(32)
    expect((await box(page, '#touch button')).width).toBe(44)
    expect(await style(page, '#wide [data-part="name"]', 'font-size')).toBe('14px')
    expect(await style(page, '#touch [data-part="name"]', 'font-size')).toBe('16px')
  })

  it('document-row/uploading: the bar is 160 x 4 px, and the fill grows from the start side', async () => {
    const [bar, fill] = [await box(page, '#up [data-part="bar"]'), await box(page, '#up [data-part="bar"] > *')]
    expect([bar.width, bar.height, Math.round(fill.width), fill.x]).toEqual([160, 4, 64, bar.x])
    const [barRtl, fillRtl] = [await box(page, '#up-rtl [data-part="bar"]'), await box(page, '#up-rtl [data-part="bar"] > *')]
    expect(Math.round(fillRtl.x + fillRtl.width)).toBe(Math.round(barRtl.x + barRtl.width))
  })

  it('document-row/uploading: with reduced motion, the bar jumps to each value', async () => {
    expect(await style(page, '#up [data-part="bar"] > *', 'transition-duration')).toBe('0.248s')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await style(page, '#up [data-part="bar"] > *', 'transition-property')).toBe('none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })

  it('document-row/details: the page has the colors of the theme and the fold at its top right corner', async () => {
    expect(await style(page, '#wide [data-part="page"]', 'background-color')).toBe('rgb(37, 37, 37)')
    expect(await style(page, '#light [data-part="page"]', 'background-color')).toBe('rgb(235, 235, 235)')
    for (const id of ['wide', 'rtl']) expect(await style(page, `#${id} [data-part="page"]`, 'right', '::before')).toBe('0px')
  })

  it('document-row/role: a line of 1 px is between two rows, and not above the first row', async () => {
    expect(await style(page, '#list li:first-child', 'border-top-width')).toBe('0px')
    expect(await style(page, '#list li:last-child', 'border-top-width')).toBe('1px')
  })

  it('document-row/action-name: Tab goes to each action, with the focus ring', async () => {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(`View ${LONG}`)
    expect(await style(page, '#wide button', 'outline-width')).toBe('2px')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(`Download ${LONG}`)
  })
})
