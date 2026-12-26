// @vitest-environment node
// The browser test of the Document row: the real CSS in the Chrome of the computer. Each test name starts with the id of
// a clause of ir/contracts/document-row.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DocumentList, DocumentRow } from '@monorithm/react/components/document-row'
import { box, openPage, style } from './harness'
import { misfits } from './fits'
import { axeFindings, textSize } from './media.live'

const LONG = 'payout-statement-october-2026.pdf'
/** Names of eight or nine letters: Latin, and two Arabic words. */
const SHORT = ['filling1.pdf', 'illinois.pdf', '\u0627\u0644\u0645\u0628\u064a\u0639\u0627\u062a.pdf', '\u0627\u0644\u0645\u0633\u062a\u0646\u062f\u0627\u062a.pdf']
let browser: Browser
let page: Page

const cell = (id: string, attrs: string, width: number, node: React.ReactNode) => `<div id="${id}" ${attrs} style="width:${width}px">${renderToStaticMarkup(node)}</div>`
const ready = <DocumentRow name={LONG} size={240_000} details="3 pages" locale="en" onView={() => {}} onDownload={() => {}} />
const failed = (name: string) => <DocumentRow name={name} state="failed" onRetry={() => {}} onRemove={() => {}} />
const LINK = 'https://media.test/help/file-types/the-types-that-you-can-use-for-a-statement'
const refused = <DocumentRow name="list.docx" state="refused" error={`Use a type from ${LINK}`} onRemove={() => {}} />
const uploading = <DocumentRow name={LONG} size={240_000} state="uploading" uploaded={96_000} locale="en" onCancel={() => {}} />

beforeAll(async () => {
  const states = [
    ready,
    uploading,
    <DocumentRow key="e" name="photo.jpg" state="examining" />,
    <DocumentRow key="r" name="list.docx" state="refused" error="Use PDF or JPG." onRemove={() => {}} />,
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
      cell('types', 'data-density="pointer"', 560, <>{['a.pdf', 'b.docx', 'c.webp'].map((name) => <DocumentRow key={name} name={name} />)}</>),
      ...SHORT.map((name, i) => cell(`short-${i}`, 'data-density="pointer"', 560, <DocumentRow name={name} />)),
      cell('small-long', 'data-density="touch"', 288, failed('payout-statement-october-2026.pdf')),
      cell('small-short', 'data-density="touch"', 288, failed('photo1234.pdf')),
      cell('small-rtl', 'data-density="touch" dir="rtl"', 288, failed('payout-statement-october-2026.pdf')),
      cell(
        'list',
        'data-density="pointer"',
        560,
        <DocumentList label="Files">
          <DocumentRow key="1" name="a.pdf" />
          <DocumentRow key="2" name="b.pdf" />
        </DocumentList>,
      ),
      // The smallest phone: a row of 320 px, and a row in a card.
      ...[320, 288].flatMap((width) =>
        [...states.slice(0, 3), <DocumentRow key="l" name={LONG} size={240_000} details={LINK} locale="en" onView={() => {}} onDownload={() => {}} />, refused].map((s, i) =>
          cell(`phone-${width}-${i}`, `data-density="touch"${i % 2 ? ' dir="rtl"' : ''}`, width, s),
        ),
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
    const [start, kept, end] = await parts('narrow')
    expect([start?.cut, kept?.cut, kept?.text, end?.cut, end?.text]).toEqual([true, false, '2026', false, '.pdf'])
    const text = await box(page, '#narrow [data-part="text"]')
    expect(end?.right).toBeLessThanOrEqual(text.x + text.width + 0.5)
    expect((await parts('wide')).some((p) => p.cut)).toBe(false)
  })

  it('document-row/name-cut: a short name has no gap, and its letters join', async () => {
    const gaps = await page.locator('[id^=short-] [data-part="name"]').evaluateAll((names) =>
      names.map((name) => {
        // The same text in one element.
        const whole = document.createElement('span')
        whole.style.cssText = 'position:absolute;white-space:pre'
        whole.textContent = name.getAttribute('title')
        name.append(whole)
        const gap = name.getBoundingClientRect().width - whole.getBoundingClientRect().width
        whole.remove()
        return Math.abs(gap) < 1.5
      }),
    )
    expect(gaps).toEqual(SHORT.map(() => true))
  })

  it('document-row/name-cut: at 320 px with the touch density, the dots and the extension of each name stay', async () => {
    // The smallest space: a failed upload has two actions of 44 px.
    for (const id of ['small-long', 'small-short', 'small-rtl']) {
      const all = await parts(id)
      const [start, end] = [all[0], all.at(-1)]
      const text = await box(page, `#${id} [data-part="text"]`)
      expect([id, end?.text, end?.cut, start?.cut]).toEqual([id, '.pdf', false, true])
      // Three digits or more stay before the dots, and the extension is in the row.
      expect((start?.right ?? 0) - (start?.x ?? 0)).toBeGreaterThan(20)
      expect(end?.right).toBeLessThanOrEqual(text.x + text.width + 0.5)
      expect(end?.x).toBeGreaterThanOrEqual(start?.right ?? 0)
    }
  })

  it('document-row/name-cut and document-row/size: with a text of 200 %, each text wraps and the actions go below it', async () => {
    await textSize(page, 200)
    for (const id of ['narrow', 'wide', 'rtl', 'touch', 'up', 'small-long', 'small-rtl', 'list', ...[0, 1, 2, 3, 4].map((i) => `phone-288-${i}`)]) expect([id, await misfits(page, `#${id}`)]).toEqual([id, []])
    const [text, actions, name] = await Promise.all(['text', 'actions', 'name'].map((part) => box(page, `#small-long [data-part="${part}"]`)))
    expect([(actions?.y ?? 0) >= (text?.y ?? 0) + (text?.height ?? 0), (name?.height ?? 0) > 100, text?.width]).toEqual([true, true, 212])
    // With room next to the text, the actions stay there.
    expect((await box(page, '#wide [data-part="actions"]')).y).toBeLessThan((await box(page, '#wide [data-part="details"]')).y)
    await textSize(page, 100)
    expect((await box(page, '#wide [data-mono]')).height).toBe(68)
  })

  it('document-row/page: the type is 9 px, and with a text of 200 % it is 13 px and four letters are in the page', async () => {
    const type = '#types [data-part="page"]'
    expect(await page.locator(type).allInnerTexts()).toEqual(['PDF', 'DOCX', 'WEBP'])
    expect(await style(page, type, 'font-size')).toBe('9px')
    await textSize(page, 200)
    expect([await style(page, type, 'font-size'), await misfits(page, '#types'), (await box(page, type)).width]).toEqual(['13px', [], 36])
    await textSize(page, 100)
  })

  it('document-row/density: the targets of View and Download have 12 px between them', async () => {
    const [view, download] = [await box(page, '#touch button'), await box(page, '#touch button:last-of-type')]
    expect(download.x - view.x - view.width).toBe(12)
  })

  it('document-row/direction: in right-to-left, the page is at the right, and the extension stays at the end of the name', async () => {
    const [row, sheet, actions] = [await box(page, '#rtl [data-mono]'), await box(page, '#rtl [data-part="page"]'), await box(page, '#rtl [data-part="actions"]')]
    expect(row.x + row.width - (sheet.x + sheet.width)).toBe(14)
    expect(actions.x - row.x).toBe(14)
    const all = await parts('rtl')
    expect(all.at(-1)?.x ?? 0).toBeGreaterThan(all[0]?.x ?? 0)
  })

  it('document-row/size: each state has the same height, for pointer and for touch', async () => {
    for (const density of ['pointer', 'touch']) {
      const heights = await Promise.all([0, 1, 2, 3, 4].map(async (i) => (await box(page, `#${density}-${i} [data-mono]`)).height))
      expect(new Set(heights)).toEqual(new Set([68]))
    }
  })

  it('document-row/size: on a phone of 320 px, the details stay on one line, and a long word does not go out of the row', async () => {
    for (const width of [320, 288]) {
      const rows = await page.locator(`[id^="phone-${width}-"] > [data-mono]`).evaluateAll((all) =>
        all.map((row) => {
          const [text, actions] = ['text', 'actions'].map((name) => row.querySelector(`[data-part="${name}"]`)?.getBoundingClientRect() ?? new DOMRect())
          const line = row.querySelector('[data-part="message"]')?.getBoundingClientRect() ?? text
          return { height: row.getBoundingClientRect().height, out: row.scrollWidth > row.clientWidth || (line?.right ?? 0) > (actions?.width ? (actions?.left ?? 0) : 9999) && !row.closest('[dir=rtl]') }
        }),
      )
      expect(rows.slice(0, 4)).toEqual(Array(4).fill({ height: 68, out: false }))
      // Only the message has more lines. No part of it is cut.
      expect([rows[4]?.out, (rows[4]?.height ?? 0) > 68]).toEqual([false, true])
    }
  })

  it('document-row/density: an action is 32 px for pointer and 44 px for touch', async () => {
    expect((await box(page, '#wide button')).width).toBe(32)
    expect((await box(page, '#touch button')).width).toBe(44)
    expect(await style(page, '#wide [data-part="name"]', 'font-size')).toBe('14px')
    expect(await style(page, '#touch [data-part="name"]', 'font-size')).toBe('16px')
  })

  it('document-row/uploading: the bar is 160 x 4 px, the fill grows from the start side, and with reduced motion it jumps to each value', async () => {
    const [bar, fill] = [await box(page, '#up [data-part="bar"]'), await box(page, '#up [data-part="bar"] > *')]
    expect([bar.width, bar.height, Math.round(fill.width), fill.x]).toEqual([160, 4, 64, bar.x])
    const [barRtl, fillRtl] = [await box(page, '#up-rtl [data-part="bar"]'), await box(page, '#up-rtl [data-part="bar"] > *')]
    expect(Math.round(fillRtl.x + fillRtl.width)).toBe(Math.round(barRtl.x + barRtl.width))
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

  it('document-row/action-name: Tab goes to each action, with the focus ring, and axe finds nothing in each state', async () => {
    expect(await axeFindings(page)).toEqual([])
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(`View ${LONG}`)
    expect(await style(page, '#wide button', 'outline-width')).toBe('2px')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(`Download ${LONG}`)
  })
})
