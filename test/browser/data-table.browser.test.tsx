// @vitest-environment node
// The browser test of the Data table: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

/** A cell with a fixed width. Each cell is below the one before it. */
const wide = (width: number, attrs = 'data-density="pointer"') => `${attrs} style="width:${width}px;margin-bottom:24px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: wide(900),
      narrow: wide(480),
      rtl: wide(480, 'data-density="pointer" dir="rtl"'),
      touch: wide(900, 'data-density="touch"'),
      light: wide(900, 'data-density="pointer" data-theme="light"'),
      loading: wide(900),
      reduced: wide(900, 'data-density="pointer" data-motion="reduced"'),
      list: 'data-density="touch"',
    },
    `
import { DataTable } from '@monorithm/react/components/data-table/data-table'
const rows = Array.from({ length: 60 }, (_, i) => ({ id: 'INV-' + (100 + i), client: ['Harbor Office', 'Garden Studio', 'Green Field School'][i % 3], date: Date.UTC(2026, 0, 1 + i), status: ['paid', 'late'][i % 2], total: { minor: 1000 + i * 950, currency: 'EUR' } }))
const columns = [
  { id: 'number', header: 'Invoice', type: 'text', value: (r) => r.id, href: (r) => '#' + r.id },
  { id: 'client', header: 'Client', type: 'text', value: (r) => r.client, width: '220px' },
  { id: 'date', header: 'Date', type: 'date', value: (r) => r.date, sortable: true, optional: true },
  { id: 'status', header: 'Status', type: 'status', value: (r) => r.status, statuses: [{ value: 'paid', label: 'Paid', variant: 'success' }, { value: 'late', label: 'Late', variant: 'warning' }] },
  { id: 'total', header: 'Total', type: 'amount', value: (r) => r.total, sortable: true },
]
const table = (props) => (
  <DataTable label="Invoices" rows={rows} rowId={(r) => r.id} columns={columns} locale="en-GB" empty={{ title: 'No invoices yet' }}
    defaultView={{ sort: { column: 'date', direction: 'descending' } }} bulkActions={[{ label: 'Export selected', onSelect() {} }]}
    rowActions={() => ({ items: [{ label: 'Copy', onSelect() {} }] })} {...props} />
)
const cells = {
  pointer: table(), narrow: table(), rtl: table(), touch: table(), light: table(),
  loading: table({ state: 'loading' }), reduced: table(), list: table(),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const VIEW = '[data-part="viewport"]'
const ROW = '[data-part="row"]'
const scroll = (page: Page, id: string, left: number, top: number) =>
  page.locator(`#${id} ${VIEW}`).evaluate((el, [x, y]) => el.scrollTo(x as number, y as number), [left, top])
const end = (b: { x: number; width: number }) => b.x + b.width
/** The two colors of an element are the same as those of a token of the role. */
const token = (page: Page, id: string, name: string) =>
  page.locator(`#${id}`).evaluate((el, n) => {
    const probe = el.appendChild(document.createElement('i'))
    probe.style.color = `var(--mono-color-role-${n})`
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, name)

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('DataTable in Chrome', () => {
  it('data-table/header: the header stays at the top, and the identifier stays at the start side with a line at its end', async () => {
    const page = await client.open()
    const view = await box(page, `#narrow ${VIEW}`)
    const cell = `#narrow [data-row="INV-155"] [data-part="identifier"]`
    const before = await box(page, cell)
    expect(await style(page, cell, 'background-color', '::after')).toBe('rgba(0, 0, 0, 0)')
    await scroll(page, 'narrow', 150, 60)
    await page.waitForSelector(`#narrow ${VIEW}[data-scrolled]`)
    const header = await box(page, '#narrow thead th')
    expect(header.y).toBeCloseTo(view.y, 0)
    const after = await box(page, cell)
    expect(after.x).toBeCloseTo(before.x, 0)
    expect(before.y - after.y).toBeCloseTo(60, 0)
    expect(await style(page, cell, 'background-color', '::after')).toBe(await token(page, 'narrow', 'line'))
    // The page does not scroll horizontally: the box of the rows does.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  it('data-table/values: text aligns to the start side, and amounts align to the end side with their header', async () => {
    const page = await client.open()
    const amounts = await page.locator(`#pointer ${ROW} td:nth-child(6) bdi`).evaluateAll((els) => els.slice(0, 5).map((e) => e.getBoundingClientRect().right))
    expect(new Set(amounts.map(Math.round)).size).toBe(1)
    // The label of the header is above the amounts. The arrow is at its other side.
    const label = await page.locator('#pointer th:nth-child(6) button').evaluate((b) => {
      const text = document.createRange()
      text.selectNodeContents(b.firstChild as Node)
      return text.getBoundingClientRect().right
    })
    expect(Math.abs(label - (amounts[0] ?? 0))).toBeLessThanOrEqual(1)
    expect(await style(page, `#pointer ${ROW} td:nth-child(6) span`, 'font-variant-numeric')).toBe('tabular-nums')
    expect(await style(page, `#pointer ${ROW} td:nth-child(3)`, 'text-align')).toBe('start')
  })

  it('data-table/row: a row is 44 px high, and a selected row has the accent tint in the two themes', async () => {
    const page = await client.open()
    for (const id of ['pointer', 'light']) {
      const heights = await page.locator(`#${id} ${ROW}`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
      expect(new Set(heights)).toEqual(new Set([44]))
      const row = `#${id} [data-row="INV-159"]`
      await page.click(`${row} [role="checkbox"]`)
      await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, row)
      expect(await style(page, row, 'background-color')).toBe(await token(page, id, 'accent-soft'))
    }
    // The checkbox, the link, and the menu are separate targets that do not touch.
    const [check, link, more] = await Promise.all(['[role="checkbox"]', 'a', '[data-part="actions"] button'].map((s) => box(page, `#pointer [data-row="INV-159"] ${s}`)))
    expect(end(check as { x: number; width: number })).toBeLessThan((link as { x: number }).x)
    expect(end(link as { x: number; width: number })).toBeLessThan((more as { x: number }).x)
  })

  it('data-table/bulk: the rows do not move when the bulk bar replaces the toolbar', async () => {
    const page = await client.open()
    const before = await box(page, `#pointer ${VIEW}`)
    const toolbar = await box(page, '#pointer [data-part="toolbar"]')
    await page.click('#pointer [data-row="INV-159"] [role="checkbox"]')
    const bar = await box(page, '#pointer [data-part="bulk-bar"]')
    expect(bar).toEqual(toolbar)
    expect((await box(page, `#pointer ${VIEW}`)).y).toBe(before.y)
    expect(await style(page, '#pointer [data-part="toolbar"]', 'visibility')).toBe('hidden')
  })

  it('data-table/states: a skeleton row has the height of a real row', async () => {
    const page = await client.open()
    expect((await box(page, '#loading [data-part="skeleton"]')).height).toBe(44)
    expect((await box(page, '#loading thead')).height).toBe((await box(page, '#pointer thead')).height)
  })

  it('data-table/list: less than 768 px wide, each row is an item, the page does not scroll horizontally, and the chips scroll', async () => {
    const page = await client.open({ width: 767 })
    expect(await page.locator('#list table').count()).toBe(0)
    await page.setViewportSize({ width: 320, height: 720 })
    expect(await page.locator('#list [data-part="item"]').count()).toBe(25)
    const list = await page.locator('#list [data-mono="data-table"]').evaluate((el) => [el.scrollWidth, el.clientWidth])
    expect(list[0]).toBeLessThanOrEqual(list[1] ?? 0)
    // The full item opens the record: its link covers the item.
    await page.locator('#list [data-part="item"]').first().scrollIntoViewIfNeeded()
    const item = await box(page, '#list [data-part="item"]')
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x as number, y as number)?.closest('a')?.textContent, [item.x + 20, item.y + item.height - 4])
    expect(hit).toBe('INV-159')
    await page.setViewportSize({ width: 768, height: 720 })
    await page.waitForSelector('#list table')
  })

  it('data-table/long-press: a touch of 500 ms selects the item and does not open its record', async () => {
    const page = await client.open({ width: 390, hasTouch: true })
    const cdp = await page.context().newCDPSession(page)
    const item = page.locator('#list [data-row="INV-159"]')
    await item.scrollIntoViewIfNeeded()
    const b = await box(page, '#list [data-row="INV-159"]')
    const point = { x: b.x + 40, y: b.y + b.height / 2 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await page.waitForSelector('#list [data-row="INV-159"][data-selected]')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => location.hash)).toBe('')
    expect(await page.locator('#list [data-part="bulk-bar"]').textContent()).toContain('1 selected')
    // While the user selects, the full item is the target of its checkbox.
    await page.touchscreen.tap(point.x, (await box(page, '#list [data-row="INV-158"]')).y + 20)
    await page.waitForSelector('#list [data-row="INV-158"][data-selected]')
  })

  it('data-table/direction: right-to-left, the first column stays at the right, amounts align left, and the arrows mirror', async () => {
    const page = await client.open()
    const cell = '#rtl [data-row="INV-159"] [data-part="identifier"]'
    const before = await box(page, cell)
    const view = await box(page, `#rtl ${VIEW}`)
    // After the checkbox of 44 px.
    expect(end(view) - end(before)).toBeCloseTo(44, 0)
    await scroll(page, 'rtl', -150, 0)
    await page.waitForSelector(`#rtl ${VIEW}[data-scrolled]`)
    expect((await box(page, cell)).x).toBeCloseTo(before.x, 0)
    const amounts = await page.locator(`#rtl ${ROW} td:nth-child(6) bdi`).evaluateAll((els) => els.slice(0, 5).map((e) => Math.round(e.getBoundingClientRect().left)))
    expect(new Set(amounts).size).toBe(1)
    // The previous page is at the right, and its icon points to the right: half a turn and a mirror.
    const [previous, next] = await Promise.all([box(page, '#rtl [aria-label="Previous page"]'), box(page, '#rtl [aria-label="Next page"]')])
    expect(previous.x).toBeGreaterThan(next.x)
    const icon = await page.locator('#rtl [data-part="pager"] svg').evaluateAll((els) => els.map((e) => [getComputedStyle(e).scale, getComputedStyle(e).rotate]))
    const ltr = await page.locator('#narrow [data-part="pager"] svg').evaluateAll((els) => els.map((e) => [getComputedStyle(e).scale, getComputedStyle(e).rotate]))
    expect(icon).not.toEqual(ltr)
  })

  it('data-table/density: a row is 44 px in the two densities, and a target is 24 px for pointer and 44 px for touch', async () => {
    const page = await client.open()
    for (const [id, min] of [['pointer', 24], ['touch', 44]] as const) {
      expect((await box(page, `#${id} ${ROW}`)).height).toBe(44)
      const small = await page.locator(`#${id} [data-mono="data-table"]`).evaluate((table, size) => {
        // The target of a control: its box, or the box of its pseudo-element or of its label.
        const of = (e: Element) => {
          const own = e.getBoundingClientRect()
          const after = getComputedStyle(e, '::after')
          const label = e.closest('label')?.getBoundingClientRect()
          const px = (v: string) => Number.parseFloat(v) || 0
          return [Math.max(own.width, px(after.width), label?.width ?? 0), Math.max(own.height, px(after.height), label?.height ?? 0)]
        }
        return [...table.querySelectorAll('button, [role="checkbox"], input[type="search"]')]
          .filter((e) => e.closest('[data-covered]') === null)
          .flatMap((e) => (of(e).some((v) => v < size - 0.5) ? [`${e.getAttribute('aria-label') ?? e.textContent}: ${of(e).join(' x ')}`] : []))
      }, min)
      expect(small).toEqual([])
    }
  })

  it('data-table/focus: a control has a ring of 2 px at 2 px, and the box of the rows has its ring inside', async () => {
    const page = await client.open()
    await page.locator('#pointer input[type="search"]').focus()
    const rings: Record<string, string[]> = {}
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab')
      const [name, ...ring] = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const s = getComputedStyle(el)
        return [el.dataset.part ?? el.tagName, s.outlineStyle, s.outlineWidth, s.outlineOffset, s.outlineColor]
      })
      rings[name as string] ??= ring
    }
    const ring = await token(page, 'pointer', 'ring')
    expect(rings.sort).toEqual(['solid', '2px', '2px', ring])
    expect(rings.A).toEqual(['solid', '2px', '2px', ring])
    expect(rings.viewport).toEqual(['solid', '2px', '-2px', ring])
    // The arrow keys scroll the box.
    await page.locator(`#pointer ${VIEW}`).focus()
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction((s) => (document.querySelector(s)?.scrollTop ?? 0) > 0, `#pointer ${VIEW}`)
  })

  it('data-table/motion: the fill and the arrow change in 150 ms, and with reduced motion the arrow does not turn', async () => {
    const page = await client.open()
    const arrow = '[data-sorted] [data-part="arrow"]'
    expect([await style(page, `#pointer ${ROW}`, 'transition-property'), await style(page, `#pointer ${ROW}`, 'transition-duration')]).toEqual(['background-color', '0.15s'])
    expect([await style(page, `#pointer ${arrow}`, 'transition-property'), await style(page, `#pointer ${arrow}`, 'transition-duration')]).toEqual(['rotate', '0.15s'])
    expect(await style(page, `#reduced ${arrow}`, 'transition-property')).toBe('none')
    expect(await style(page, `#reduced ${ROW}`, 'transition-property')).toBe('background-color')
    const system = await client.open({ reducedMotion: 'reduce' })
    expect(await style(system, `#pointer ${arrow}`, 'transition-property')).toBe('none')
  })
})
