// @vitest-environment node
// The browser test of the List row in a real Chrome: the sizes, the fills with their contrast, the focus ring, long texts,
// and the direction. Each test name starts with the id of a clause of ir/contracts/list-row.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge } from '@monorithm/react/components/badge'
import { List, ListRow } from '@monorithm/react/components/list-row'
import { IconTruck } from '@monorithm/react/icons'
import { contrast } from './contrast'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page
const order = { start: <Avatar decorative name="Sam Rivera" />, title: 'Sam Rivera', text: '#1048 \u00b7 2 items', code: true, value: '48.00' }
const signals = ['info', 'highlight', 'danger', 'success', 'warning', 'neutral'] as const
const set = renderToStaticMarkup(
  <>
    <List label="Orders">
      {signals.map((signal) => (
        <ListRow key={signal} className={signal} {...order} badge={<Badge tone={signal}>Status</Badge>} href={`#${signal}`} />
      ))}
    </List>
    <List label="Settings">
      <ListRow className="outline" variant="outline" start={<IconTruck />} title="Delivery" text="1 to 2 days" />
      <ListRow className="second" variant="outline" title="Payment" />
    </List>
  </>,
)
const long = renderToStaticMarkup(
  <List label="Orders">
    <ListRow start={<Avatar decorative name="Sam Rivera" />} title="A long name of a customer that needs more lines" text={'number'.repeat(12)} value="12,480.00" badge={<Badge>Status</Badge>} chevron />
  </List>,
)
/** End parts that need more than two thirds of the space of a narrow row, two that do not, then one that is wider than the row. */
const ends = [
  { value: '1,240.00', badge: 'Payment is not complete', chevron: true },
  { value: '1,240.00', badge: 'Authentication necessary', chevron: false },
  { value: 'EUR 12,480,000.00', badge: 'Status', chevron: true },
  { value: '1,240.00', badge: 'Paid', chevron: true },
  { value: '1,240.00', badge: 'Ready for pickup', chevron: false },
  { value: '1,240.00', badge: 'The customer must confirm the payment in the app', chevron: false },
]
const wraps = renderToStaticMarkup(
  <List label="Orders">
    {ends.map(({ badge, ...end }) => (
      <ListRow key={badge} start={<Avatar decorative name="Alexandra Rivera" />} title="Alexandra Rivera" text="#1048" code {...end} badge={<Badge>{badge}</Badge>} />
    ))}
  </List>,
)
const edges = renderToStaticMarkup(
  <List label="Orders" style={{ marginInline: -8 }}>
    <ListRow className="info" {...order} />
  </List>,
)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', set),
      cell('touch', 'data-density="touch"', set),
      cell('rtl', 'data-density="touch" dir="rtl"', set),
      cell('light', 'data-theme="light"', `<div style="background:var(--mono-color-role-bg)">${set}</div>`),
      cell('dark', 'data-theme="dark"', `<div style="background:var(--mono-color-role-bg)">${set}</div>`),
      cell('long', 'data-density="touch"', long),
      cell('edges', 'data-density="touch"', edges),
      `<div id="wraps" data-density="touch" style="width:320px">${wraps}</div>`,
      `<div id="wraps-rtl" data-density="touch" dir="rtl" style="width:320px">${wraps}</div>`,
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const part = (id: string, cls: string, name: string) => `#${id} .${cls} [data-part="${name}"]`
/** The texts of a row with a contrast of less than 4.5 to 1, with the colors that show at this time. */
const tooLow = async (row: string) => {
  const found: string[] = []
  for (const text of ['title', 'text', 'value', 'label']) {
    const ratio = await contrast(page, `${row} [data-part="${text}"]`)
    if (ratio < 4.5) found.push(`${row} ${text} ${ratio.toFixed(2)}`)
  }
  return found
}

describe('List row in Chrome', () => {
  // The first test: the first row of the page gets the focus.
  it('list-row/focus: Tab shows the ring of 2 px, on the inner side of a plain row', async () => {
    await page.keyboard.press('Tab')
    const row = '#pointer .info'
    expect([await style(page, row, 'outline-width'), await style(page, row, 'outline-offset'), await style(page, row, 'outline-color')]).toEqual(['2px', '-2px', 'rgb(92, 163, 255)'])
    for (let i = 0; i < signals.length; i++) await page.keyboard.press('Tab')
    expect([await style(page, '#pointer .outline', 'outline-width'), await style(page, '#pointer .outline', 'outline-offset')]).toEqual(['2px', '2px'])
  })

  it('list-row/layout: the gaps of 12 px, the badge below the value, and the heights of the two variants', async () => {
    for (const id of ['pointer', 'touch']) {
      const row = await box(page, `#${id} .info`)
      const start = await box(page, part(id, 'info', 'start'))
      const title = await box(page, part(id, 'info', 'title'))
      const value = await box(page, part(id, 'info', 'value'))
      const badge = await box(page, `#${id} .info [data-mono="badge"]`)
      expect([row.height, start.x - row.x, title.x - (start.x + start.width)]).toEqual([72, 16, 12])
      expect(badge.y - (value.y + value.height)).toBeCloseTo(4, 0)
      expect(row.x + row.width - (badge.x + badge.width)).toBeCloseTo(16, 0)
      expect(value.x + value.width).toBeCloseTo(badge.x + badge.width, 0)
      expect((await box(page, `#${id} .outline`)).height).toBe(56)
    }
  })

  it('list-row/one-target: the row has the width of its list and a height of 44 px or more', async () => {
    const list = await box(page, '#pointer [data-part="list"]')
    for (const cls of ['info', 'outline', 'second']) {
      const row = await box(page, `#pointer .${cls}`)
      expect([row.x, row.width]).toEqual([list.x, list.width])
      expect(row.height).toBeGreaterThanOrEqual(44)
    }
  })

  it('list-row/list: no line and no gap between two plain rows, and 8 px between two outline rows', async () => {
    const [first, second] = [await box(page, '#dark .info'), await box(page, '#dark .highlight')]
    expect(second.y - (first.y + first.height)).toBe(0)
    const a = await box(page, '#dark .outline')
    expect((await box(page, '#dark .second')).y - (a.y + a.height)).toBe(8)
    // A list with a negative margin goes to the two edges of the screen, thus the fill of its rows also does.
    const [screen, row] = [await box(page, '#edges'), await box(page, '#edges .info')]
    expect([row.x, row.width]).toEqual([screen.x, screen.width])
  })

  it('list-row/style: the sizes of the density, the weights, and the colors of each theme', async () => {
    const font = (id: string, name: string) => Promise.all(['font-size', 'font-weight', 'color'].map((p) => style(page, part(id, 'info', name), p)))
    expect(await font('dark', 'title')).toEqual(['14px', '400', await style(page, '#dark .info', 'color')])
    expect(await font('dark', 'text')).toEqual(['12px', '400', 'rgb(158, 158, 158)'])
    expect(await font('light', 'text')).toEqual(['12px', '400', 'rgb(107, 107, 107)'])
    expect((await font('touch', 'title'))[0]).toBe('16px')
    expect((await font('touch', 'text'))[0]).toBe('13px')
    expect((await font('touch', 'value')).slice(0, 2)).toEqual(['16px', '500'])
    expect(await style(page, part('touch', 'info', 'text'), 'font-family')).toContain('Mono')
    expect((await box(page, `${part('touch', 'outline', 'start')} svg`)).width).toBe(24)
  })

  it('list-row/outline: the surface fill, the border of 1 px, the large radius, and the chevron of 18 px at the end side', async () => {
    const row = '#touch .outline'
    expect(await style(page, row, 'background-color')).toBe('rgb(20, 20, 20)')
    expect(await style(page, row, 'box-shadow')).toContain('rgb(46, 46, 46) 0px 0px 0px 1px inset')
    expect(await style(page, row, 'border-radius')).toBe('14px')
    const chevron = await box(page, part('touch', 'outline', 'chevron'))
    const outer = await box(page, row)
    expect([chevron.width, outer.x + outer.width - (chevron.x + chevron.width)]).toEqual([18, 14])
  })

  it('list-row/fill: the hover fill and the pressed fill, with a sufficient contrast of each text', async () => {
    for (const [id, over, down] of [['light', 'rgb(245, 245, 245)', 'rgb(224, 224, 224)'], ['dark', 'rgb(30, 30, 30)', 'rgb(46, 46, 46)']] as const) {
      for (const signal of signals) {
        const row = page.locator(`#${id} .${signal}`)
        const fill = () => row.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => getComputedStyle(el).backgroundColor))
        await page.mouse.move(0, 0)
        expect(await fill()).toBe('rgba(0, 0, 0, 0)')
        expect(await tooLow(`#${id} .${signal}`)).toEqual([])
        await row.hover()
        expect(await fill()).toBe(over)
        expect(await tooLow(`#${id} .${signal}`)).toEqual([])
        await page.mouse.down()
        expect(await fill()).toBe(down)
        expect(await tooLow(`#${id} .${signal}`)).toEqual([])
        await page.mouse.up()
      }
    }
    await page.mouse.move(0, 0)
    // A phone has no hover: only the pressed state gives the fill.
    const device = await page.context().newCDPSession(page)
    await device.send('DOM.enable')
    await device.send('CSS.enable')
    const { root } = await device.send('DOM.getDocument')
    for (const id of ['light', 'dark']) {
      for (const signal of signals) {
        const { nodeId } = await device.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${id} .${signal}` })
        await device.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] })
        await page.locator(`#${id} .${signal}`).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
        expect(await style(page, `#${id} .${signal}`, 'background-color')).toBe(id === 'light' ? 'rgb(224, 224, 224)' : 'rgb(46, 46, 46)')
        expect(await tooLow(`#${id} .${signal}`)).toEqual([])
      }
    }
    await device.detach()
  })

  it('list-row/long: the texts go to more lines, the value stays on one line, and no text is cut', async () => {
    const row = await box(page, '#long [data-part="row"]')
    expect(row.height).toBeGreaterThan(72)
    expect(row.width).toBeLessThanOrEqual(304)
    for (const name of ['title', 'text', 'value']) {
      const [cut, overflow] = await page.locator(`#long [data-part="${name}"]`).evaluate((el) => [el.scrollWidth > Math.ceil(el.getBoundingClientRect().width), getComputedStyle(el).overflow])
      expect([name, cut, overflow]).toEqual([name, false, 'visible'])
    }
    const title = await box(page, '#long [data-part="title"]')
    const end = await box(page, '#long [data-part="end"]')
    expect(title.x + title.width).toBeLessThanOrEqual(end.x - 11)
    expect((await box(page, '#long [data-part="value"]')).height).toBeLessThanOrEqual(24)
  })

  it('list-row/long: an end part that leaves less than one third of the space for the texts goes below them, at the end side', async () => {
    for (const id of ['wraps', 'wraps-rtl']) {
      const rows = await page.locator(`#${id} [data-part="row"]`).evaluateAll((all) =>
        all.map((row) => {
          const rect = (name: string) => row.querySelector(`[data-part="${name}"]`)!.getBoundingClientRect()
          const [outer, title, text, end, last] = [row.getBoundingClientRect(), rect('title'), rect('text'), rect('end'), row.querySelector('[data-part="chevron"]')?.getBoundingClientRect()]
          const rtl = getComputedStyle(row).direction === 'rtl'
          const edge = last ? (rtl ? last.right + 12 : last.left - 12) : rtl ? outer.left + 16 : outer.right - 16
          return { below: end.top >= text.bottom, words: title.height <= 48, room: Math.max(title.width, text.width) >= 60, atEnd: Math.abs((rtl ? end.left : end.right) - edge) < 1, fits: row.scrollWidth <= row.clientWidth, height: outer.height }
        }),
      )
      expect(rows.map((r) => r.below)).toEqual([true, true, true, false, false, true])
      for (const row of rows) {
        expect(row).toMatchObject({ words: true, room: true, atEnd: true, fits: true })
        expect(row.height).toBeLessThanOrEqual(124)
      }
    }
  })

  it('list-row/direction: in right-to-left, the start part is at the right and the chevron points to the left', async () => {
    const row = await box(page, '#rtl .info')
    const start = await box(page, part('rtl', 'info', 'start'))
    const value = await box(page, part('rtl', 'info', 'value'))
    expect(row.x + row.width - (start.x + start.width)).toBe(16)
    expect(value.x + value.width).toBeLessThan(start.x)
    expect(await style(page, part('rtl', 'outline', 'chevron'), 'scale')).toBe('-1 1')
    // The hash stays at the start of the identifier.
    expect(await page.locator(part('rtl', 'info', 'text')).evaluate((el) => getComputedStyle(el).unicodeBidi)).toBe('isolate')
  })
})
