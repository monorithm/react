// @vitest-environment node
// The browser test of the Data table: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'
import { forceColors } from './navigation'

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
      long: wide(440),
      removes: wide(900),
      code: wide(900),
      list: 'data-density="touch"',
      bulk: wide(460),
      picture: wide(900),
      space: wide(700),
      heads: wide(440),
      many: wide(480),
      loads: wide(700),
      late: wide(480),
      picks: wide(900),
      notes: wide(900),
      fields: wide(600),
      labels: wide(520),
      refresh: wide(390),
      name: wide(390),
      state: wide(390),
      detail: wide(390),
      tablet: wide(850),
      tabletTouch: wide(850, 'data-density="touch"'),
      tabletNarrow: wide(420),
      tabletRtl: wide(420, 'data-density="pointer" dir="rtl"'),
      tabletLoads: wide(850),
      marks: wide(850),
      marksLight: wide(850, 'data-density="pointer" data-theme="light"'),
      years: wide(850),
      minus: wide(700),
      minusList: wide(390, 'data-density="touch"'),
      minusTablet: wide(850),
      statusRows: wide(850),
      statusRowsTouch: wide(850, 'data-density="touch"'),
    },
    `
import { useEffect, useState } from 'react'
import { Button } from '@monorithm/react/components/button/button'
import { DataTable } from '@monorithm/react/components/data-table/data-table'
import { Dialog } from '@monorithm/react/components/dialog/dialog'
import { Menu } from '@monorithm/react/components/menu/menu'
import { Popover } from '@monorithm/react/components/popover/popover'
import { Switch } from '@monorithm/react/components/switch/switch'
// The dates are in the current year, thus the text of a date has the same width in each year (data-table/current-year).
const YEAR = new Date().getFullYear()
const rows = Array.from({ length: 60 }, (_, i) => ({ id: 'INV-' + (100 + i), client: ['Harbor Office', 'Garden Studio', 'Green Field School'][i % 3], date: Date.UTC(YEAR, 0, 1 + i, 12), status: ['paid', 'late'][i % 2], total: { minor: 1000 + i * 950, currency: 'EUR' } }))
const columns = [
  { id: 'number', header: 'Invoice', type: 'text', value: (r) => r.id, href: (r) => '#' + r.id },
  { id: 'client', header: 'Client', type: 'text', value: (r) => r.client, width: '220px' },
  { id: 'date', header: 'Date', type: 'date', value: (r) => r.date, sortable: true, optional: true },
  { id: 'status', header: 'Status', type: 'status', value: (r) => r.status, statuses: [{ value: 'paid', label: 'Paid', tone: 'success' }, { value: 'late', label: 'Late', tone: 'warning' }] },
  { id: 'total', header: 'Total', type: 'amount', value: (r) => r.total, sortable: true },
]
const table = (props) => (
  <DataTable label="Invoices" rows={rows} rowId={(r) => r.id} columns={columns} locale="en-GB" empty={{ title: 'No invoices yet' }}
    defaultView={{ sort: { column: 'date', direction: 'descending' } }} bulkActions={[{ label: 'Export selected', onSelect() {} }]}
    rowActions={() => ({ items: [{ label: 'Copy', onSelect() {} }] })} {...props} />
)
// The names of files are long identifiers. The last one is short.
const files = rows.slice(0, 5).map((r, i) => ({ ...r, id: i === 0 ? 'Note.txt' : 'Report ' + i + ' of the regional office with the notes of the team and the plan for the next year, final version.pdf' }))
// The first action of a row removes the row at once.
const Removes = () => {
  const [left, setLeft] = useState(rows.slice(0, 6))
  return table({ rows: left, footer: true, rowActions: (r) => ({ items: [{ label: 'Remove', onSelect: () => setLeft(left.filter((o) => o !== r)) }, { label: 'Copy', onSelect() {} }] }) })
}
// The test starts and stops the load of each of these tables.
const Loads = (props) => {
  const [state, setState] = useState('ready')
  useEffect(() => void window.addEventListener('load-state', (event) => setState(event.detail)), [])
  return table({ ...props, state })
}
// A menu, a popover, and a dialog of the toolbar select two rows. The first button of the popover does not close it.
const Picks = () => {
  const [selected, setSelected] = useState([])
  const two = () => setSelected(['INV-104', 'INV-105'])
  const toolbar = (
    <>
      <Menu label="Pick" items={[{ label: 'Two rows', onSelect: two }]} />
      <Popover trigger={<Button>Rule</Button>} title="Select by a rule">
        {({ close }) => (
          <>
            <Button onClick={two}>Preview</Button>
            <Button onClick={() => [two(), close()]}>Apply</Button>
          </>
        )}
      </Popover>
      <Dialog trigger={<Button>Ask</Button>} title="Select two rows?" description="The last two rows." confirmLabel="Confirm" cancelLabel="Cancel" onConfirm={two} />
    </>
  )
  return table({ rows: rows.slice(0, 6), selected, onSelectedChange: setSelected, toolbar })
}
// The label of the first action changes while the export runs.
const Labels = () => {
  const [label, setLabel] = useState('Export 0 %')
  useEffect(() => void Object.assign(window, { label: setLabel }), [])
  return table({ defaultSelected: ['INV-159'], bulkActions: [{ label, onSelect() {} }, ...three.slice(1)] })
}
const custom = (id, cell) => ({ id, header: id, type: 'custom', cell })
const fields = [
  custom('On', (r) => <Switch label={'On ' + r.id} />),
  custom('Note', (r) => <input aria-label={'Note ' + r.id} size={6} />),
  custom('Text', (r) => <textarea aria-label={'Text ' + r.id} rows={1} cols={6} />),
  custom('Type', (r) => <select aria-label={'Type ' + r.id}><option>One</option></select>),
]
const note = <span style={{ whiteSpace: 'normal' }}>The client asked for a new invoice with the correct address of the office, and the team sends it on Monday.</span>
// The test shows the table, and it reads each frame.
const Late = () => {
  const [on, setOn] = useState(false)
  useEffect(() => void Object.assign(window, { show: () => setOn(true) }), [])
  return on && table({ rows: files })
}
const many = rows.slice(0, 25).map((r) => ({ ...r, id: r.id + ' of the regional office with the notes of the team' }))
const named = [{ ...columns[0], header: 'Document number of the supplier', sortable: true }, ...columns.slice(1)]
/**
 * Waits until a new size is in the page. The browser measures it in a frame, and React renders the result after that. On a
 * slow computer, two frames can come before this render, but the page is idle only after it. The new layout can change the
 * size one more time.
 */
// A page on a computer with much work has no idle time, thus the wait has a limit.
const idle = (next) => (window.requestIdleCallback ? window.requestIdleCallback(next, { timeout: 200 }) : setTimeout(next, 50))
async function settled() {
  for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(() => idle(next)))
}
Object.assign(window, { settled })
const coded = [{ ...columns[0], code: true }, ...columns.slice(1)]
// In the tablet layout, the date is below the identifier, and the client has no place.
const placed = columns.map((c) => (c.id === 'date' ? { ...c, place: { tablet: 'below' } } : c.id === 'client' ? { ...c, place: { tablet: 'none' } } : c))
const compact = (props) => table({ rows: rows.slice(0, 6), columns: placed, ...props })
// The narrow tables scroll horizontally, thus the layout comes from the app.
const wideStatus = placed.map((c) => (c.id === 'status' ? { ...c, width: '320px' } : c))
// The fee has a place of its own, in the details of an item and below the identifier.
const debts = (many = 1) => rows.slice(0, 12).map((r, i) => ({ ...r, client: '5 \u2212 3 boxes', items: -4, fee: { minor: -(900 + i * 9950) * many, currency: i % 2 ? 'EUR' : 'USD' } }))
const fee = { id: 'fee', header: 'Fee', type: 'amount', value: (r) => r.fee, place: { list: 'detail', tablet: 'below' } }
const items = { id: 'items', header: 'Items', type: 'number', value: (r) => r.items }
const inLines = [columns[0], { ...columns[1], place: { tablet: 'below' } }, fee, { ...columns[4], place: 'value' }]
const minus = (props) => table({ rows: debts(), columns: inLines, locale: 'en-US', maxHeight: 'none', footer: false, ...props })
const withStatus = columns.map((c) => (c.id === 'status' ? { ...c, place: { tablet: 'below' } } : c))
const three = ['Export selected', 'Change the status', 'Delete'].map((label) => ({ label, destructive: label === 'Delete', onSelect: (ids) => Object.assign(window, { done: label + ' ' + ids.length }) }))
const cells = {
  long: table({ rows: files }), removes: <Removes />, code: table({ rows: rows.slice(0, 3), columns: coded, footer: false }),
  pointer: table(), narrow: table(), rtl: table(), touch: table(), light: table(),
  loading: table({ state: 'loading' }), reduced: table(), list: table({ bulkActions: three }), bulk: table({ bulkActions: three }),
  picture: table({ rows: rows.slice(0, 3), columns: [{ ...columns[0], cell: (r) => <span style={{ display: 'flex' }}><i style={{ width: 40, height: 40 }} />{r.id}</span> }, ...columns.slice(1)] }),
  // The first row has no name.
  space: table({
    rows: [...files.map((r, i) => ({ ...r, id: i === 1 ? 'The plan of the regional office for the next year, with the notes.pdf' : r.id })), { ...rows[9], id: 'none' }],
    columns: [{ ...columns[0], value: (r) => (r.id === 'none' ? null : r.id) }, columns[4]],
  }),
  heads: table({ rows: rows.slice(0, 3), columns: named }), loads: <Loads rows={files} maxHeight="none" footer />, late: <Late />,
  many: table({ rows: many, bulkActions: three }),
  picks: <Picks />, notes: table({ rows: files, columns: [columns[0], custom('Note', () => note), columns[4]] }),
  fields: table({ rows: rows.slice(0, 25), columns: [columns[0], ...fields] }), labels: <Labels />,
  refresh: <Loads layout="list" />, name: <Loads layout="list" rows={rows.slice(0, 3)} columns={[columns[0]]} rowActions={undefined} />,
  state: <Loads layout="list" rows={rows.slice(0, 3)} columns={[columns[0], columns[3]]} />, detail: <Loads layout="list" rows={rows.slice(0, 3)} columns={[columns[0], columns[1]]} />,
  tablet: compact(), tabletTouch: compact(), tabletNarrow: compact({ layout: 'tablet', columns: wideStatus }), tabletRtl: compact({ layout: 'tablet', columns: wideStatus }),
  tabletLoads: <Loads rows={rows.slice(0, 6)} columns={placed} maxHeight="none" footer />,
  marks: table({ rows: rows.slice(0, 6) }), marksLight: table({ rows: rows.slice(0, 6) }),
  minus: minus({ rows: debts().slice(0, 2), columns: [columns[0], columns[1], items, fee] }),
  minusList: <><div>{minus({ layout: 'list' })}</div><div>{minus({ rows: debts(999999), layout: 'list' })}</div></>,
  // The five wide columns make the table wider than its box. The identifier then has 40 percent of the box.
  minusTablet: minus({ layout: 'tablet', columns: [...inLines, ...three.map(({ label }) => custom(label, () => 'A text of the app')), custom('Region', () => 'A text of the app'), custom('Department', () => 'A text of the app')] }),
  statusRows: <Loads rows={rows.slice(0, 6)} columns={withStatus} maxHeight="none" footer />, statusRowsTouch: <Loads rows={rows.slice(0, 6)} columns={withStatus} maxHeight="none" footer />,
  years: table({ rows: [rows[0], { ...rows[1], date: Date.UTC(YEAR - 1, 0, 1, 12) }] }),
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

/** The function of the page that waits until a new size is in the page. */
type Settled = { settled: () => Promise<void> }

/** Starts or stops the load of the tables that have a state. */
const load = (page: Page, state: 'loading' | 'ready') => page.evaluate((detail) => void window.dispatchEvent(new CustomEvent('load-state', { detail })), state)

// A computer with much other work is slow. The usual limit of one second is then too short.
const SLOW = { timeout: 10_000, interval: 50 }

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('DataTable in Chrome', () => {
  it('data-table/header: the header stays at the top, and the identifier stays at the start side with a line at its end', async () => {
    const page = await client.open({ only: ['narrow'] })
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

  it('data-table/header: a long identifier wraps, and the user can scroll to each other column', async () => {
    const page = await client.open({ only: ['long'] })
    await page.locator('#long').scrollIntoViewIfNeeded()
    const look = (width: number) =>
      page.locator('#long').evaluate(async (cell, w) => {
        const frame = () => new Promise(requestAnimationFrame)
        cell.style.width = `${w}px`
        await (window as unknown as Settled).settled()
        const view = cell.querySelector('[data-part="viewport"]') as HTMLElement
        const all = [...cell.querySelectorAll<HTMLTableRowElement>('[data-part="row"]')]
        const [short, long] = [/Note/, /Report 4/].map((name) => all.find((row) => name.test(row.textContent)))
        const seen = new Set<number>()
        for (let x = 0; x <= view.scrollWidth - view.clientWidth + 20; x += 20) {
          view.scrollLeft = x
          await frame()
          for (const [i, td] of [...long!.cells].entries()) {
            const b = (td.querySelector('bdi, button, [data-mono="badge"]') ?? td).getBoundingClientRect()
            if (td.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) seen.add(i)
          }
        }
        view.scrollLeft = 0
        const name = long!.cells[1]!
        const [column, text] = [name, name.querySelector('bdi')!].map((e) => e.getBoundingClientRect()) as [DOMRect, DOMRect]
        return { seen: seen.size, scrolls: view.scrollWidth > view.clientWidth, share: text.width / view.clientWidth, inside: text.left >= column.left && text.right <= column.right && text.height < column.height, short: short!.offsetHeight, long: long!.offsetHeight }
      }, width)
    const width = await page.locator('#long').evaluate((cell) => (cell as HTMLElement).offsetWidth)
    for (const [w, scrolls] of [[width, true], [800, true], [1240, false]] as const) {
      const now = await look(w)
      expect(now, `${w} px`).toMatchObject({ seen: 7, inside: true, short: 44, scrolls })
      expect(now.share <= 0.4, `${w} px`).toBe(scrolls)
      expect(now.long > 44, `${w} px`).toBe(scrolls)
    }
  })

  it('data-table/header: in a table with free space, a long identifier uses it, and the header of the identifier wraps too', async () => {
    const page = await client.open({ only: ['space', 'heads', 'late', 'notes'] })
    const look = (id: string) =>
      page.locator(`#${id}`).evaluate((cell) => {
        const view = cell.querySelector('[data-part="viewport"]')!
        return { rows: [...cell.querySelectorAll<HTMLElement>('[data-row]')].map((r) => r.offsetHeight).sort((a, b) => a - b), scrolls: view.scrollWidth > view.clientWidth, share: cell.querySelector<HTMLElement>('th')!.offsetWidth / view.clientWidth }
      })
    const { rows, scrolls, share } = await look('space')
    // Two names have one line: one of them is wider than 40 percent of the box. The others are longer than the space. The
    // first row has no name, and that changes nothing.
    expect([scrolls, share > 0.6, rows.map((height) => height > 44)]).toEqual([false, true, [false, false, false, true, true, true]])
    // A text of the app that wraps gets its part of the space. Thus the rows do not become very high.
    const notes = await look('notes')
    expect([notes.scrolls, notes.share < 0.6, Math.max(...notes.rows) < 120]).toEqual([false, true, true])
    const heads = await look('heads')
    expect([heads.scrolls, heads.share <= 0.4, heads.rows]).toEqual([true, true, [44, 44, 44]])
    // The first frame has the final height.
    const frames = await page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const heights: number[] = []
          const read = () => {
            const table = document.querySelector<HTMLElement>('#late [data-mono]')
            if (table) heights.push(table.offsetHeight)
            if (heights.length < 4) requestAnimationFrame(read)
            else done(heights)
          }
          requestAnimationFrame(read)
          ;(window as unknown as { show: () => void }).show()
        }),
    )
    expect(new Set(frames).size).toBe(1)
  })

  it('data-table/states: the footer does not move while the next rows load, in the table and in the list', async ({ expect }) => {
    const page = await client.open({ only: ['loads', 'refresh', 'name', 'state', 'detail'] })
    /** The height of the table without its footer, the number of skeletons, and the height of a row or of a skeleton. */
    const read = (id: string) => () =>
      page.locator(`#${id}`).evaluate((cell) => {
        const top = (part: string) => cell.querySelector(`[data-part="${part}"]`)?.getBoundingClientRect().top ?? 0
        const row = cell.querySelector<HTMLElement>('[data-row], [data-part="skeleton"]')!
        return { rows: (top('footer') || top('load-more') || cell.getBoundingClientRect().bottom) - cell.getBoundingClientRect().top, skeletons: cell.querySelectorAll('[data-part="skeleton"]').length, row: row.getBoundingClientRect().height }
      })
    // The list has two pages after Load more.
    await page.locator('#refresh').getByRole('button', { name: 'Load more' }).click()
    await page.waitForSelector('#refresh [data-row]:nth-child(50)')
    // An item with only a name, or with a name and a status, has one line. An item with a detail has two lines. The menu of an
    // item can be higher than one line. The first list has no menu.
    const all = [['loads', 5], ['refresh', 50], ['name', 3], ['state', 3], ['detail', 3]] as const
    const before = await Promise.all(all.map(([id]) => read(id)()))
    await load(page, 'loading')
    // In the table, a row with a long name is higher than a skeleton row. The box keeps its height.
    for (const [i, [id, skeletons]] of all.entries()) await expect.poll(read(id), { ...SLOW, message: id }).toEqual({ ...before[i], skeletons, ...(id === 'loads' && { row: 44 }) })
    await load(page, 'ready')
    for (const [i, [id]] of all.entries()) await expect.poll(read(id), { ...SLOW, message: id }).toEqual({ ...before[i], skeletons: 0 })
    // A new search, status, sort, or number of rows gives the first page.
    await page.locator('#refresh').getByRole('button', { name: 'Load more' }).click()
    await page.waitForSelector('#refresh [data-row]:nth-child(50)')
    await load(page, 'loading')
    await page.locator('#refresh').getByRole('button', { name: /^Paid/ }).click()
    await expect.poll(async () => (await read('refresh')()).skeletons, SLOW).toBe(25)
  })

  /**
   * Goes back through the controls with Shift+Tab. The result has the controls that are below something else. The point is near
   * the start of the control: in WebKit, the scroll bar shows over the end side of the box.
   */
  const walk = async (page: Page, steps: number) => {
    const hidden: string[] = []
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press('Shift+Tab')
      const covered = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement
        const place = 'td, th, li, [data-part="chips"] button, [data-part="load-more"]'
        const r = e.getBoundingClientRect()
        const top = document.elementFromPoint(r.left + r.width / 4, r.top + r.height / 2)
        return e.closest(place) && e.closest(place) !== top?.closest(place) ? e.outerHTML.slice(0, 90) : null
      })
      if (covered) hidden.push(covered)
    }
    return hidden
  }

  it('data-table/focus: a control that gets the focus is not under the header or the identifier', async () => {
    const page = await client.open({ only: ['many'] })
    const cell = page.locator('#many')
    await cell.locator('[data-row]:nth-child(14) [data-part="actions"] button').focus()
    expect(await walk(page, 40)).toEqual([])
    // The box shows its last columns. The header of a column in the middle is then behind the identifier.
    await cell.getByRole('button', { name: 'Total' }).focus()
    await scroll(page, 'many', 9999, 0)
    expect(await walk(page, 2)).toEqual([])
    // The browser does not scroll to a control that shows a small part. The table does: the control shows in full.
    for (const part of [2, 20, 40]) {
      await cell.getByRole('button', { name: 'Total' }).focus()
      /** The space between the identifier and the header Date. With a number, the box first scrolls: this part of Date shows. */
      const space = (shows?: number) =>
        cell.evaluate((c, px) => {
          const edge = c.querySelector('thead th')!.getBoundingClientRect().right
          const date = [...c.querySelectorAll('thead button')].find((b) => b.textContent === 'Date')!
          if (px !== undefined) c.querySelector('[data-part="viewport"]')!.scrollLeft += date.getBoundingClientRect().right - edge - px
          return date.getBoundingClientRect().left - edge
        }, shows)
      expect(await space(part), `${part} px`).toBeLessThan(0)
      await page.keyboard.press('Shift+Tab')
      expect(await page.evaluate(() => document.activeElement?.textContent), `${part} px`).toBe('Date')
      expect(await space(), `${part} px`).toBeGreaterThanOrEqual(0)
    }
    // A control that is already in view does not scroll the box.
    const at = (selector: string) =>
      cell.evaluate((c, s) => {
        const view = c.querySelector('[data-part="viewport"]')!
        view.scrollTo(120, 300)
        c.querySelector<HTMLElement>(s)!.focus()
        return [view.scrollLeft, view.scrollTop]
      }, selector)
    expect(await at('thead [role="checkbox"]')).toEqual([120, 300])
    expect(await at('thead th:nth-child(4) button')).toEqual([120, 300])
    expect(await at('[data-row]:nth-child(10) a')).toEqual([120, 300])
  })

  it('data-table/focus: a control of the app in a cell is not under the header', async () => {
    const page = await client.open({ only: ['fields'] })
    // A row has six controls: the checkbox, the link, a switch, an input, a text area, and a select. A row of 11 is in view.
    await page.locator('#fields [data-row]:nth-child(14) select').focus()
    expect(await walk(page, 50)).toEqual([])
  })

  it('data-table/focus: in the list, a control that gets the focus is not under the bulk bar', async () => {
    const page = await client.open({ width: 390, only: ['list', 'bulk'] })
    const cell = page.locator('#list')
    await cell.getByRole('button', { name: 'Select', exact: true }).click()
    await cell.locator('[data-part="item"]').first().click()
    // From an item to the chips.
    await cell.locator('[data-part="item"]:nth-child(14) [role="checkbox"]').focus()
    expect(await walk(page, 18)).toEqual([])
    expect(await page.evaluate(() => document.activeElement?.closest('[data-part="chips"]') !== null)).toBe(true)
    // From the next part of the page to Load more. Only the end of the list is in the window.
    await cell.evaluate((c) => {
      window.scrollTo(0, c.getBoundingClientRect().bottom + window.scrollY - 60)
      c.nextElementSibling!.querySelector('input')!.focus({ preventScroll: true })
    })
    expect(await walk(page, 1)).toEqual([])
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('load-more')
  })

  it('data-table/focus-stays: the menu of a row removes the row, and the rows have the focus, in the table and in the list', async () => {
    for (const width of [1280, 390]) {
      const page = await client.open({ width, only: ['removes'] })
      const active = (s: string) => document.activeElement === document.querySelector(s)
      /** The focus goes to the table, and it is still there after the menu is away. */
      const focusArrives = async () => {
        await page.waitForFunction(active, `#removes ${VIEW}`)
        await page.waitForTimeout(400)
        expect(await page.evaluate(active, `#removes ${VIEW}`)).toBe(true)
      }
      const open = (id: string) => page.locator(`#removes [data-row="${id}"] [data-part="actions"] button`)
      const remove = page.locator('[data-trigger]').getByText('Remove', { exact: true })
      await open('INV-104').focus()
      await page.keyboard.press('Enter')
      await remove.waitFor()
      await page.waitForFunction(() => document.activeElement?.closest('[data-trigger]'))
      if (width === 390) await page.locator('[data-trigger] button', { hasText: 'Remove' }).focus()
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => !document.querySelector('#removes [data-row="INV-104"]'))
      await focusArrives()
      // With a mouse, the trigger does not get the focus in each browser.
      await open('INV-103').evaluate((b) => b.addEventListener('mousedown', (event) => event.preventDefault()))
      await open('INV-103').click()
      await remove.click()
      await page.waitForFunction(() => !document.querySelector('#removes [data-row="INV-103"]'))
      await focusArrives()
    }
  })

  it('data-table/focus-stays: a popup of the toolbar selects rows, and the rows have the focus when it closes', async ({ expect }) => {
    for (const width of [1280, 390]) {
      const page = await client.open({ width, only: ['picks', 'notes'] })
      const cell = page.locator('#picks')
      const now = () =>
        page.evaluate((view) => ({ rows: document.activeElement === document.querySelector(view), toolbar: getComputedStyle(document.querySelector('#picks [data-part="toolbar"]')!).visibility }), `#picks ${VIEW}`)
      /** Opens the popup and presses its control, with the keyboard. */
      const press = async (trigger: string, action: string) => {
        await cell.getByRole('button', { name: trigger, exact: true }).focus()
        await page.keyboard.press('Enter')
        await page.getByRole('menuitem', { name: action }).or(page.getByRole('button', { name: action })).focus()
        await page.keyboard.press('Enter')
        await cell.locator('[data-part="bulk-bar"]').waitFor()
      }
      for (const [trigger, action] of [['Pick', 'Two rows'], ['Rule', 'Apply'], ['Ask', 'Confirm']] as const) {
        await press(trigger, action)
        await expect.poll(now, { ...SLOW, message: `${trigger}, ${width} px` }).toEqual({ rows: true, toolbar: 'hidden' })
        // The focus is still there after the end of the exit.
        await page.waitForTimeout(400)
        expect(await now(), `${trigger}, ${width} px`).toEqual({ rows: true, toolbar: 'hidden' })
        await cell.getByRole('button', { name: 'Clear selection' }).click()
      }
      if (width === 390) continue
      // The popover can stay open, and then the focus stays in it. A press on a different part of the page closes it.
      await press('Rule', 'Preview')
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Preview')
      await page.locator('#picks + div input').first().click()
      await expect.poll(now, SLOW).toEqual({ rows: false, toolbar: 'hidden' })
    }
  })

  it('data-table/values: text aligns to the start side, and amounts align to the end side with their header', async () => {
    const page = await client.open({ only: ['pointer', 'code'] })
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
    // A code has the font of the code, also as the link of the row. The row keeps its height.
    const code = `#code ${ROW} a [data-part="code"]`
    expect([await style(page, code, 'font-size'), await style(page, code, 'font-weight'), await style(page, code, 'color')]).toEqual(['12px', '400', await token(page, 'code', 'fg')])
    expect(await style(page, code, 'font-family')).not.toBe(await style(page, `#pointer ${ROW} a`, 'font-family'))
    expect((await box(page, `#code ${ROW}`)).height).toBe(44)
    // The smaller text is on the baseline of the other texts of the row.
    const baseline = (selector: string) =>
      page.locator(selector).first().evaluate((e) => {
        const probe = e.insertBefore(document.createElement('i'), e.firstChild)
        probe.style.display = 'inline-block'
        const { bottom } = probe.getBoundingClientRect()
        probe.remove()
        return bottom
      })
    expect(await baseline(code)).toBeCloseTo(await baseline(`#code ${ROW} td:nth-child(3) bdi`), 0)
  })

  it('data-table/row: a row is 44 px high, and a selected row has the accent tint in the two themes', async () => {
    const page = await client.open({ only: ['pointer', 'light', 'loading'] })
    for (const id of ['pointer', 'light']) {
      const heights = await page.locator(`#${id} ${ROW}`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
      expect(new Set(heights)).toEqual(new Set([44]))
      const row = `#${id} [data-row="INV-159"]`
      await page.click(`${row} [role="checkbox"]`)
      await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, row)
      expect(await style(page, row, 'background-color')).toBe(await token(page, id, 'accent-soft'))
      // A soft badge has the surface below its own fill. Thus its text keeps its contrast in a selected row.
      expect(await style(page, `${row} [data-mono="badge"]`, 'background-color')).toBe(await token(page, id, 'surface'))
    }
    // The checkbox, the link, and the menu are separate targets that do not touch.
    const [check, link, more] = await Promise.all(['[role="checkbox"]', 'a', '[data-part="actions"] button'].map((s) => box(page, `#pointer [data-row="INV-159"] ${s}`)))
    expect(end(check as { x: number; width: number })).toBeLessThan((link as { x: number }).x)
    expect(end(link as { x: number; width: number })).toBeLessThan((more as { x: number }).x)
    expect(more).toMatchObject({ width: 32, height: 32 })
    // data-table/states: a skeleton row has the height of a real row.
    expect((await box(page, '#loading [data-part="skeleton"]')).height).toBe(44)
    expect((await box(page, '#loading thead')).height).toBe((await box(page, '#pointer thead')).height)
  })

  it('data-table/pages: on paper, all the rows and the columns of the page show, and no row breaks', async () => {
    const page = await client.open({ only: ['pointer', 'narrow'] })
    /** True when rows are below the box, and true when the box or the container cuts columns. */
    const hidden = (id: string) =>
      page.locator(`#${id} ${VIEW}`).evaluate((box) => {
        const [table, view] = [box.querySelector('table')!.getBoundingClientRect(), box.getBoundingClientRect()]
        const cuts = [box, box.parentElement!].some((e) => getComputedStyle(e).overflowX !== 'visible')
        return [table.bottom > view.bottom + 1, cuts && table.right > view.right + 1]
      })
    expect([await hidden('pointer'), await hidden('narrow')]).toEqual([[true, false], [true, true]])
    await page.emulateMedia({ media: 'print' })
    expect([await hidden('pointer'), await hidden('narrow')]).toEqual([[false, false], [false, false]])
    expect(await style(page, `#pointer ${ROW}`, 'break-inside')).toBe('avoid')
    const phone = await client.open({ width: 390, height: 844, only: ['list'] })
    expect(await style(phone, '#list li[data-row]', 'break-inside')).toBe('avoid')
  })

  it('data-table/forced-colors: a line shows below the header and each row, a mark shows each column, and a row is 44 px', async ({ expect }) => {
    const page = await client.open({ only: ['pointer', 'touch', 'narrow', 'code'] })
    const system = await forceColors(page)
    /** The lines of the cells of one row: the place, the height, and the color, each value one time. A line is in its cell. */
    const lines = (row: string) =>
      page.locator(`${row} > *`).evaluateAll((cells) => {
        const looks = cells.map((cell) => {
          const { content, height, bottom, backgroundColor } = getComputedStyle(cell, '::before')
          const isInCell = getComputedStyle(cell).position !== 'static'
          return content !== 'none' && isInCell ? [height, bottom, backgroundColor].join(' ') : 'none'
        })
        return [...new Set(looks)]
      })
    for (const id of ['pointer', 'touch']) {
      // The color of a cell that stays in view changes in 150 ms.
      for (const row of ['thead tr', 'tbody tr:first-child', 'tbody tr:last-child']) await expect.poll(() => lines(`#${id} ${row}`), SLOW).toEqual([`1px 0px ${system.CanvasText}`])
      expect(await page.locator(`#${id} tbody tr`).evaluateAll((rows) => [...new Set(rows.map((r) => r.getBoundingClientRect().height))]), id).toEqual([44])
    }
    // With no footer, the line of the container is also the line below the last row.
    await expect.poll(() => lines('#code tbody tr:last-child'), SLOW).toEqual([`0px 0px ${system.CanvasText}`])
    // The line at the end of the identifier, when the table scrolls horizontally.
    const edge = () => style(page, `#narrow ${ROW} > :nth-child(2)`, 'background-color', '::after')
    expect(await edge()).not.toBe(system.CanvasText)
    await scroll(page, 'narrow', 60, 0)
    await expect.poll(edge, SLOW).toBe(system.CanvasText)
    await page.locator('#pointer').getByRole('button', { name: 'Columns' }).click()
    await expect.poll(() => style(page, '[data-part="menu"] [role="menuitemcheckbox"] svg', 'color'), SLOW).toBe(system.CanvasText)
  })

  it('data-table/bulk: the rows do not move when the bulk bar replaces the toolbar', async () => {
    const page = await client.open({ only: ['pointer'] })
    const before = await box(page, `#pointer ${VIEW}`)
    const toolbar = await box(page, '#pointer [data-part="toolbar"]')
    await page.click('#pointer [data-row="INV-159"] [role="checkbox"]')
    const bar = await box(page, '#pointer [data-part="bulk-bar"]')
    expect(bar).toEqual(toolbar)
    expect((await box(page, `#pointer ${VIEW}`)).y).toBe(before.y)
    expect(await style(page, '#pointer [data-part="toolbar"]', 'visibility')).toBe('hidden')
  })

  it('data-table/bulk: the bar has one row, and the actions with no space in it go into one menu', async ({ expect }) => {
    /** The parts of the bar that the user sees in full, and the place of the bar. */
    const read = (page: Page, id: string) =>
      page.locator(`#${id}`).evaluate((cell) => {
        const at = (part: string) => cell.querySelector(`[data-part="${part}"]`)?.getBoundingClientRect()
        const [bar, toolbar, chips] = ['bulk-bar', 'toolbar', 'chips'].map(at)
        const seen = [...cell.querySelectorAll('[data-part="bulk-bar"] button')].filter((button) => {
          const r = button.getBoundingClientRect()
          return r.left >= bar!.left && r.right <= bar!.right && [r.left + 2, r.right - 2].every((x) => button.contains(document.elementFromPoint(x, r.top + r.height / 2)))
        })
        return {
          names: seen.map((button) => button.getAttribute('aria-label') ?? button.textContent),
          covers: bar!.height > toolbar!.height || (chips !== undefined && bar!.bottom > chips.top),
        }
      })
    for (const [width, first] of [[390, ['Export selected']], [320, []]] as const) {
      const page = await client.open({ width, hasTouch: true, only: ['list', 'bulk'] })
      await page.locator('#list').getByRole('button', { name: 'Select', exact: true }).click()
      await page.locator('#list [data-part="item"]').first().click()
      await expect.poll(() => read(page, 'list'), { ...SLOW, message: `${width} px` }).toEqual({ names: [...first, 'More actions', 'Clear selection'], covers: false })
      await page.locator('#list').getByRole('button', { name: 'More actions' }).click()
      await page.getByRole('menuitem', { name: 'Delete' }).or(page.getByRole('dialog').getByRole('button', { name: 'Delete' })).click()
      expect(await page.evaluate(() => (window as unknown as { done: string }).done)).toBe('Delete 1')
    }
    // The table layout: a wider box shows more actions, and all of them when they fit.
    const page = await client.open({ only: ['list', 'bulk'] })
    await page.locator('#bulk [role="checkbox"]').nth(1).click()
    const resize = (width: number) => page.locator('#bulk').evaluate((cell, w) => void (cell.style.width = `${w}px`), width)
    await expect.poll(() => read(page, 'bulk'), SLOW).toEqual({ names: ['Export selected', 'More actions', 'Clear selection'], covers: false })
    await resize(760)
    await expect.poll(() => read(page, 'bulk'), SLOW).toEqual({ names: ['Export selected', 'Change the status', 'Delete', 'Clear selection'], covers: false })
    await resize(460)
    await expect.poll(() => read(page, 'bulk'), SLOW).toEqual({ names: ['Export selected', 'More actions', 'Clear selection'], covers: false })
    // New sizes, for example for touch, give a new measurement.
    await resize(600)
    await expect.poll(async () => (await read(page, 'bulk')).names, SLOW).toHaveLength(4)
    // data-table/focus-stays: the action with the focus goes into the menu, and then the open menu goes away.
    const active = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent)
    await page.locator('#bulk').getByRole('button', { name: 'Delete' }).focus()
    await page.locator('#bulk').evaluate((cell) => void (cell.dataset.density = 'touch'))
    await expect.poll(() => read(page, 'bulk'), SLOW).toEqual({ names: ['Export selected', 'More actions', 'Clear selection'], covers: false })
    expect(await active()).toBe('More actions')
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: 'Delete' }).waitFor()
    await resize(760)
    await expect.poll(async () => (await read(page, 'bulk')).names, SLOW).toHaveLength(4)
    await expect.poll(active, SLOW).toBe('Delete')
  })

  it('data-table/bulk: a new label does not close the menu of the actions, and a smaller density shows more actions', async ({ expect }) => {
    const page = await client.open({ only: ['labels', 'bulk'] })
    const names = (id: string) =>
      page.locator(`#${id} [data-part="bulk-bar"] button`).evaluateAll((all) => all.filter((b) => getComputedStyle(b).visibility === 'visible').map((b) => b.getAttribute('aria-label') ?? b.textContent))
    await expect.poll(() => names('labels'), SLOW).toEqual(['Export 0 %', 'More actions', 'Clear selection'])
    await page.locator('#labels').getByRole('button', { name: 'More actions' }).click()
    const item = page.getByRole('menuitem', { name: 'Delete' })
    await item.focus()
    await page.evaluate(() => (window as unknown as { label: (text: string) => void }).label('Export 10 %'))
    await expect.poll(() => names('labels'), SLOW).toEqual(['Export 10 %', 'More actions', 'Clear selection'])
    expect(await item.evaluate((e) => e.isConnected && e === document.activeElement)).toBe(true)
    await page.keyboard.press('Escape')
    // In each width, the bar has the same actions before a change of the density and after it.
    await page.locator('#bulk [role="checkbox"]').nth(1).click()
    for (const width of [410, 420, 430, 440, 450]) {
      const change = (set: { width?: string; density?: string }) =>
        page.locator('#bulk').evaluate(async (cell, { width: w, density }) => {
          if (w) cell.style.width = w
          if (density) cell.dataset.density = density
          await (window as unknown as Settled).settled()
        }, set)
      await change({ width: `${width}px` })
      const before = await names('bulk')
      await change({ density: 'touch' })
      await change({ density: 'pointer' })
      expect(await names('bulk'), `${width} px`).toEqual(before)
    }
  })

  it('data-table/bulk: with a text of two times the size, no part of the bar is cut or below another part', async ({ expect }) => {
    const page = await client.open({ only: ['bulk'] })
    await page.evaluate(() => void (document.documentElement.style.fontSize = '200%'))
    await page.locator('#bulk [role="checkbox"]').nth(1).click()
    const widths = Array.from({ length: 30 }, (_, i) => 320 + 15 * i)
    const bad = await page.locator('#bulk').evaluate(async (cell, all) => {
      const found: string[] = []
      for (const width of all) {
        cell.style.width = `${width}px`
        await (window as unknown as Settled).settled()
        const bar = cell.querySelector('[data-part="bulk-bar"]')!
        const outer = bar.getBoundingClientRect()
        const parts = [bar.firstElementChild!, ...bar.querySelectorAll('button')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.getBoundingClientRect())
        if (parts.length < 3) found.push(`${width} px: ${parts.length} parts`)
        if (parts.some((r) => r.left < outer.left || r.right > outer.right + 0.5 || r.bottom > outer.bottom + 0.5)) found.push(`${width} px: cut`)
        if (parts.some((a, i) => parts.some((b, j) => i < j && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5))) found.push(`${width} px: covers`)
      }
      return found
    }, widths)
    expect(bad).toEqual([])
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
    // data-table/states: a skeleton item has the height of a real item.
    for (const density of ['pointer', 'touch']) {
      await page.evaluate((d) => document.querySelectorAll('#loading, #removes').forEach((cell) => cell.setAttribute('data-density', d)), density)
      const heights = await Promise.all(['#loading [data-part="skeleton"]', '#removes [data-part="item"]'].map(async (s) => (await box(page, s)).height))
      expect(heights[0], density).toBeCloseTo(heights[1] ?? 0, 1)
    }
    await page.setViewportSize({ width: 768, height: 720 })
    await page.waitForSelector('#list table')
  })

  it('data-table/long-press: a touch of 500 ms selects the item and does not open its record', async () => {
    const page = await client.open({ width: 390, hasTouch: true, only: ['list'] })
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

  it('data-table/long-press: Done has the place and the size of Select, thus the toolbar does not move', async () => {
    // With reduced motion, the button does not become smaller at the press.
    const page = await client.open({ width: 390, hasTouch: true, reducedMotion: 'reduce', only: ['list'] })
    page.setDefaultTimeout(5_000)
    const button = (name: string) => page.locator('#list').getByRole('button', { name, exact: true })
    const places = async (name: string) => [await button(name).boundingBox(), await box(page, '#list [data-part="toolbar"]'), (await box(page, '#list [data-row="INV-159"]')).y]
    /** Each word: if the user sees it, and if its letters are at the center of the button. */
    const words = (name: string) =>
      button(name).evaluate((own) => {
        const middle = (element: Element) => {
          const letters = document.createRange()
          letters.selectNodeContents(element)
          const { left, right } = (element === own ? own : letters).getBoundingClientRect()
          return (left + right) / 2
        }
        return ['Select', 'Done'].map((word) => {
          const text = [...own.querySelectorAll('span')].find((span) => !span.childElementCount && span.textContent === word)!
          return [word, text.checkVisibility({ visibilityProperty: true }), Math.abs(middle(text) - middle(own)) < 1]
        })
      })
    const before = await places('Select')
    expect(await words('Select')).toEqual([['Select', true, true], ['Done', false, true]])
    await button('Select').tap()
    expect(await places('Done')).toEqual(before)
    expect(await words('Done')).toEqual([['Select', false, true], ['Done', true, true]])
    await button('Done').tap()
    expect(await places('Select')).toEqual(before)
  })

  it('data-table/row: in the list, a press at the center of the checkbox gets the checkbox, and not the target of the item', async () => {
    const page = await client.open({ width: 390, hasTouch: true, only: ['list'] })
    await page.locator('#list').getByRole('button', { name: 'Select', exact: true }).click()
    const checkbox = page.locator('#list').getByRole('checkbox', { name: 'Select INV-158' })
    // The press waits for the checkbox itself. It fails when a different element is there.
    for (const on of ['true', 'false', 'true']) {
      await checkbox.click({ timeout: 5_000 })
      expect(await checkbox.getAttribute('aria-checked')).toBe(on)
    }
    expect(await page.evaluate(() => location.hash)).toBe('')
  })

  it('data-table/tablet: at 768 px to 1023 px, the date is below the identifier, a row stays 44 px, and touch opens the record in the full height', async ({ expect }) => {
    const page = await client.open({ width: 900, only: ['tablet', 'tabletTouch', 'tabletLoads'] })
    for (const [id, min] of [['tablet', 24], ['tabletTouch', 44]] as const) {
      expect(await page.locator(`#${id} thead th`).allTextContents(), id).toEqual(['Invoice', 'Status', 'Total', 'Actions'])
      const link = await box(page, `#${id} ${ROW} a`)
      const below = await box(page, `#${id} ${ROW} [data-part="below"]`)
      expect([below.y >= link.y + link.height, below.x], id).toEqual([true, link.x])
      expect(await style(page, `#${id} [data-part="below"]`, 'color')).toBe(await token(page, id, 'fg-2'))
      // The text of the line is smaller than the identifier.
      const size = async (selector: string) => Number.parseFloat(await style(page, selector, 'font-size'))
      expect(await size(`#${id} [data-part="below"] time`)).toBeLessThan(await size(`#${id} ${ROW} a`))
      expect(await page.locator(`#${id} ${ROW}`).evaluateAll((rows) => [...new Set(rows.map((r) => r.getBoundingClientRect().height))]), id).toEqual([44])
      // Count each px of the height of the second row that opens the record.
      const second = page.locator(`#${id} ${ROW} a`).nth(1)
      await second.scrollIntoViewIfNeeded()
      const hits = await second.evaluate((a) => {
        const cell = (a.closest('th') as Element).getBoundingClientRect()
        const x = a.getBoundingClientRect().left + 5
        return Array.from({ length: cell.height }, (_, y) => a.contains(document.elementFromPoint(x, cell.top + y + 0.5))).filter(Boolean).length
      })
      expect(hits, id).toBeGreaterThanOrEqual(min - 1)
    }
    // The skeleton of a row has the height of the row.
    await load(page, 'loading')
    await page.waitForSelector('#tabletLoads [data-part="skeleton"]')
    expect(await page.locator('#tabletLoads [data-part="skeleton"]').evaluateAll((rows) => [...new Set(rows.map((r) => r.getBoundingClientRect().height))])).toEqual([44])
    // A wider window has a column for each value, and the page did not load again.
    await page.setViewportSize({ width: 1024, height: 720 })
    await expect.poll(() => page.locator('#tablet thead th').allTextContents(), SLOW).toEqual(['Invoice', 'Client', 'Date', 'Status', 'Total', 'Actions'])
    expect(await page.locator('#tablet [data-part="below"]').count()).toBe(0)
  })

  it('data-table/tablet: the line below the identifier stays at the start side when the table scrolls, also right to left', async () => {
    const page = await client.open({ width: 900, only: ['tabletNarrow', 'tabletRtl'] })
    for (const [id, left] of [['tabletNarrow', 120], ['tabletRtl', -120]] as const) {
      const line = `#${id} ${ROW} [data-part="below"]`
      const before = await box(page, line)
      const link = await box(page, `#${id} ${ROW} a`)
      // The two lines start at the same edge.
      if (left > 0) expect(before.x).toBeCloseTo(link.x, 0)
      else expect(end(before)).toBeCloseTo(end(link), 0)
      await scroll(page, id, left, 0)
      expect(await page.locator(`#${id} ${VIEW}`).evaluate((el) => el.scrollLeft)).toBe(left)
      expect((await box(page, line)).x, id).toBeCloseTo(before.x, 0)
    }
  })

  it('data-table/tablet: with a text of two times the size, no line is cut or over another line', async () => {
    const page = await client.open({ width: 900, only: ['tablet'] })
    await page.addStyleTag({ content: '#tablet [data-part="identifier"] * { font-size: 28px !important; line-height: 40px !important }' })
    const cell = await box(page, `#tablet ${ROW} [data-part="identifier"]`)
    const link = await box(page, `#tablet ${ROW} a`)
    const below = await box(page, `#tablet ${ROW} [data-part="below"]`)
    expect([link.y >= cell.y, below.y >= link.y + link.height, below.y + below.height <= cell.y + cell.height, end(below) <= end(cell)]).toEqual([true, true, true, true])
  })

  it('data-table/tablet: on paper, all the columns show, and the table goes back to the tablet layout', async ({ expect }) => {
    // The app gives the tablet layout to the second table.
    const page = await client.open({ width: 900, only: ['tablet', 'tabletNarrow'] })
    for (const id of ['tablet', 'tabletNarrow']) {
      const headers = () => page.locator(`#${id} thead th`).allTextContents()
      expect(await headers(), id).not.toContain('Date')
      await page.emulateMedia({ media: 'print' })
      await expect.poll(headers, SLOW).toEqual(['Invoice', 'Client', 'Date', 'Status', 'Total', 'Actions'])
      expect(await page.locator(`#${id} [data-part="below"]`).count(), id).toBe(0)
      await page.emulateMedia({ media: 'screen' })
      await expect.poll(headers, SLOW).not.toContain('Date')
    }
  })

  it('data-table/tablet: the link of a row keeps the focus when the tablet turns, and after a print', async ({ expect }) => {
    const page = await client.open({ width: 900, only: ['tablet'] })
    const link = page.locator(`#tablet ${ROW}`).nth(2).locator('a')
    const below = () => page.locator('#tablet [data-part="below"]').count()
    const focused = () => link.evaluate((a) => a === document.activeElement)
    await link.focus()
    for (const [change, back] of [
      [() => page.setViewportSize({ width: 1180, height: 720 }), () => page.setViewportSize({ width: 900, height: 720 })],
      [() => page.emulateMedia({ media: 'print' }), () => page.emulateMedia({ media: 'screen' })],
    ] as const) {
      await change()
      await expect.poll(below, SLOW).toBe(0)
      expect(await focused()).toBe(true)
      await back()
      await expect.poll(below, SLOW).toBe(6)
      expect(await focused()).toBe(true)
    }
  })

  it('data-table/tablet: a status below the identifier keeps the size of its badge, and the skeleton has the height of the row', async () => {
    const page = await client.open({ width: 900, only: ['statusRows', 'statusRowsTouch'] })
    const heights = (id: string, part: string) => page.locator(`#${id} [data-part="${part}"]`).evaluateAll((all) => [...new Set(all.map((e) => e.getBoundingClientRect().height))])
    const before = [await heights('statusRows', 'row'), await heights('statusRowsTouch', 'row')]
    for (const [i, id] of (['statusRows', 'statusRowsTouch'] as const).entries()) {
      expect((await box(page, `#${id} [data-part="below"] [data-mono="badge"]`)).height).toBe([22, 26][i])
      expect(before[i]).toHaveLength(1)
      expect(before[i]?.[0]).toBeGreaterThan(44)
    }
    await load(page, 'loading')
    await page.waitForSelector('#statusRowsTouch [data-part="skeleton"]')
    expect([await heights('statusRows', 'skeleton'), await heights('statusRowsTouch', 'skeleton')]).toEqual(before)
  })

  it('data-table/tablet-sort: with the keyboard, the Sort menu sorts by the date that has no header', async ({ expect }) => {
    const page = await client.open({ width: 900, only: ['tablet'] })
    const first = () => page.locator(`#tablet ${ROW} a`).first().textContent()
    expect(await first()).toBe('INV-105')
    const button = page.locator('#tablet').getByRole('button', { name: 'Sort' })
    await button.focus()
    await page.keyboard.press('Enter')
    const item = page.getByRole('menuitem', { name: 'Date, ascending' })
    await item.waitFor()
    await item.focus()
    await page.keyboard.press('Enter')
    await expect.poll(first, SLOW).toBe('INV-100')
    await expect.poll(() => button.evaluate((el) => el === document.activeElement), SLOW).toBe(true)
  })

  it('data-table/match-sign: the mark has a fill and a line, a selected row keeps it, and the columns keep their width', async () => {
    const page = await client.open({ only: ['marks', 'marksLight'] })
    for (const id of ['marks', 'marksLight']) {
      const widths = () => page.locator(`#${id} thead th`).evaluateAll((cells) => cells.map((c) => c.getBoundingClientRect().width))
      const before = await widths()
      await page.locator(`#${id} input[type="search"]`).fill('inv')
      const mark = `#${id} ${ROW} [data-part="match"]`
      await page.waitForSelector(mark)
      // The browser has no kerning between the two parts of a text: the difference is 1 px or less.
      for (const [i, width] of (await widths()).entries()) expect(Math.abs(width - (before[i] as number)), id).toBeLessThanOrEqual(1)
      const accent = await token(page, id, 'accent')
      expect([await style(page, mark, 'background-color'), await style(page, mark, 'color'), await style(page, mark, 'font-weight')]).toEqual([
        await token(page, id, 'accent-soft'), await token(page, id, 'fg-strong'), await style(page, `#${id} ${ROW} a`, 'font-weight'),
      ])
      expect(await style(page, mark, 'box-shadow')).toContain(`${accent} 0px -2px 0px 0px inset`)
      // On a selected row, the fill of the row is on the same surface. The line still shows.
      await page.locator(`#${id} ${ROW} [role="checkbox"]`).first().click()
      await page.waitForSelector(`#${id} ${ROW}[data-selected]`)
      expect(await style(page, `#${id} ${ROW}[data-selected] [data-part="match"]`, 'box-shadow')).toContain(`${accent} 0px -2px`)
    }
  })

  it('data-table/match-sign: with forced colors, the mark has the colors of the system', async () => {
    const page = await client.open({ only: ['marks'] })
    await page.locator('#marks input[type="search"]').fill('inv')
    await page.waitForSelector('#marks [data-part="match"]')
    await forceColors(page)
    const system = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.cssText = 'color:MarkText;background-color:Mark'
      const { color, backgroundColor } = getComputedStyle(probe)
      return [color, backgroundColor]
    })
    expect([await style(page, '#marks [data-part="match"]', 'color'), await style(page, '#marks [data-part="match"]', 'background-color')]).toEqual(system)
  })

  it('data-table/minus: the sign is on the line of its number, in the list and below the identifier, also for a number that is wider than its line', async () => {
    const page = await client.open({ width: 1000, only: ['minusList', 'minusTablet'] })
    for (const [id, widths, amounts] of [['minusList', [240, 300, 330, 360, 375, 390, 412], 24], ['minusTablet', [420, 560, 640, 700, 768, 820, 850], 12]] as const) {
      const found = await page.locator(`#${id}`).evaluate(async (root, all) => {
        const top = (node: Text, at: number) => {
          const range = document.createRange()
          range.setStart(node, at)
          range.setEnd(node, at + 1)
          return range.getBoundingClientRect().top
        }
        const wrong: string[] = []
        let count = 0
        for (const width of all) {
          root.style.width = `${width}px`
          await (window as unknown as Settled).settled()
          for (const bdi of root.querySelectorAll('bdi bdi')) {
            const node = bdi.firstChild as Text
            if (!/^\u2212[$\u20ac]/.test(node.data)) continue
            count += 1
            const line = bdi.parentElement?.closest('bdi')?.parentElement as Element
            const isOut = bdi.getBoundingClientRect().right > line.getBoundingClientRect().right + 1
            if (top(node, 0) !== top(node, 1) || isOut) wrong.push(`${width}: ${node.data}`)
          }
        }
        return { wrong, count }
      }, widths)
      expect(found, id).toEqual({ wrong: [], count: amounts * widths.length })
    }
  })

  it('data-table/minus: a copy of the rows has a hyphen as the sign of each number, also from above the table, as a text and as cells, and the screen keeps its sign', async ({ expect }) => {
    const page = await client.open({ only: ['minus'] })
    await page.evaluate(() => {
      const sink = document.body.appendChild(document.createElement('textarea'))
      sink.id = 'sink'
      sink.addEventListener('paste', ({ clipboardData }) => {
        const cells = new DOMParser().parseFromString(clipboardData?.getData('text/html') ?? '', 'text/html').querySelectorAll('th, td')
        Object.assign(window, { pasted: [clipboardData?.getData('text/plain').trim(), [...cells].map((cell) => cell.textContent)] })
      })
    })
    const texts = () => page.locator(`#minus ${ROW} bdi`).allTextContents()
    const shown = ['INV-100', '5 \u2212 3 boxes', '\u22124', '\u2212$9.00', 'INV-101', '5 \u2212 3 boxes', '\u22124', '\u2212\u20ac108.50']
    expect(await texts()).toEqual(shown)
    /** Selects from the start of a text to a place in the last amount, and copies it. */
    const copy = async (from: number, end: number) => {
      const before = await page.evaluate(([first, at]) => {
        ;(document.activeElement as HTMLElement).blur()
        const all = [...document.querySelectorAll('#minus tbody bdi')].map((bdi) => bdi.firstChild as Text)
        getSelection()?.setBaseAndExtent(all.at(first) as Text, 0, all.at(-1) as Text, at)
        return getSelection()?.toString()
      }, [from, end] as const)
      await page.keyboard.press('ControlOrMeta+c')
      await expect.poll(texts, SLOW).toEqual(shown)
      expect(await page.evaluate(() => getSelection()?.toString())).toBe(before)
      await page.locator('#sink').click()
      await page.keyboard.press('ControlOrMeta+v')
      return page.evaluate(() => (window as unknown as { pasted: [string, string[]] }).pasted)
    }
    // The sign of the subtraction is a text of the app: it stays.
    const [text, cells] = await copy(4, 8)
    expect(text).toBe('INV-101\t5 \u2212 3 boxes\t-4\t-\u20ac108.50')
    expect(cells.filter(Boolean)).toEqual(['INV-101', '5 \u2212 3 boxes', '-4', '-\u20ac108.50'])
    // A part of one number.
    expect((await copy(7, 5))[0]).toBe('-\u20ac108')
    // The selection starts above the table: a drag from the title, and Select all.
    await page.evaluate(() => document.querySelector('#minus')?.insertAdjacentHTML('beforebegin', '<h2 id="title">Refunds</h2>'))
    for (const way of ['drag', 'all']) {
      await page.fill('#sink', '')
      await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      if (way === 'all') await page.keyboard.press('ControlOrMeta+a')
      else {
        const [start, end] = [await box(page, '#title'), await box(page, `#minus ${ROW}:last-child td:last-child`)]
        await page.mouse.move(start.x + 1, start.y + start.height / 2)
        await page.mouse.down()
        await page.mouse.move(end.x + end.width - 3, end.y + end.height / 2, { steps: 10 })
        await page.mouse.up()
      }
      await page.keyboard.press('ControlOrMeta+c')
      await expect.poll(texts, SLOW).toEqual(shown)
      await page.locator('#sink').click()
      await page.keyboard.press('ControlOrMeta+v')
      const [all] = await page.evaluate(() => (window as unknown as { pasted: [string] }).pasted)
      expect([way, all.includes('Refunds'), all.split(/\s+/).filter((word) => /^\W+\d/.test(word))]).toEqual([way, true, ['-4', '-$9.00', '-4', '-\u20ac108.50']])
    }
  })

  it('data-table/minus: a copy changes no text of an editor in a cell, also of a disabled one, and the table can be in an editor', async ({ expect }) => {
    const page = await client.open({ only: ['minus'] })
    const during = await page.evaluate(() => {
      const amount = [...document.querySelectorAll('#minus tbody bdi')].at(-1) as HTMLElement
      const cell = amount.closest('td') as HTMLElement
      cell.insertAdjacentHTML('beforeend', '<div contenteditable>\u22125</div><div contenteditable="false">\u22126</div>')
      // An editor gives this attribute to a table that is a part of its text.
      document.querySelector('#minus')?.setAttribute('contenteditable', 'false')
      getSelection()?.selectAllChildren(cell)
      // Only the event: the other tests use the clipboard.
      cell.dispatchEvent(new ClipboardEvent('copy', { bubbles: true }))
      return [amount.textContent, ...[...cell.querySelectorAll('[contenteditable]')].map((editor) => editor.textContent)]
    })
    expect(during).toEqual(['-\u20ac108.50', '\u22125', '\u22126'])
  })

  it('data-table/current-year: on paper, a date of the current year has its year, one time', async () => {
    const page = await client.open({ only: ['years'] })
    const year = new Date().getFullYear()
    expect(await page.locator('#years time').allTextContents()).toEqual(['1 Jan', `1 Jan ${year - 1}`])
    /** The text that shows: the text of the page, or the full date of the paper. */
    const shown = () =>
      page.locator('#years time bdi').evaluateAll((dates) =>
        dates.map((date) => {
          const paper = getComputedStyle(date, '::before').content
          return (paper === 'none' ? '' : paper.slice(1, -1)) + (date as HTMLElement).innerText
        }),
      )
    expect(await shown()).toEqual(['1 Jan', `1 Jan ${year - 1}`])
    await page.emulateMedia({ media: 'print' })
    expect(await shown()).toEqual([`1 Jan ${year}`, `1 Jan ${year - 1}`])
  })

  it('data-table/pages: with no footer, the container has the only line below the last row', async () => {
    const page = await client.open({ only: ['removes', 'code'] })
    const none = 'rgba(0, 0, 0, 0)'
    /** The color of the line of each row, in the cell of the date. */
    const lines = (id: string) => page.locator(`#${id} ${ROW} td:nth-child(4)`).evaluateAll((all) => all.map((e) => getComputedStyle(e).boxShadow.match(/rgba?\([^)]*\)/g)?.at(-1)))
    const subtle = await token(page, 'code', 'line-subtle')
    expect(await lines('code')).toEqual([subtle, subtle, none])
    expect(await lines('removes')).toEqual(Array.from({ length: 6 }, () => subtle))
    // The fill of a selected row then goes to the line of the container, also in the cells that stay at the start side.
    const gap = (row: number) => page.locator(`#code ${ROW} [data-part="identifier"], #code ${ROW}[data-part="identifier"]`).nth(row).evaluate((e) => getComputedStyle(e, '::before').bottom)
    expect([await gap(1), await gap(2)]).toEqual(['1px', '0px'])
    await page.setViewportSize({ width: 390, height: 800 })
    await page.waitForSelector('#code [data-layout="list"]')
    expect(await page.locator('#code [data-part="item"]').evaluateAll((all) => all.map((e) => getComputedStyle(e).borderBottomColor))).toEqual([subtle, subtle, none])
  })

  it('data-table/direction: right-to-left, the first column stays at the right, amounts align left, and the arrows mirror', async () => {
    const page = await client.open({ only: ['narrow', 'rtl'] })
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
    const page = await client.open({ only: ['pointer', 'touch', 'picture'] })
    // A picture of 40 px in the first column does not make its row higher.
    expect((await box(page, `#picture ${ROW}`)).height).toBe(44)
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
        return [...table.querySelectorAll('button, a[href], [role="checkbox"], input[type="search"]')]
          .filter((e) => e.closest('[data-covered]') === null)
          .flatMap((e) => (of(e).some((v) => v < size - 0.5) ? [`${e.getAttribute('aria-label') ?? e.textContent}: ${of(e).join(' x ')}`] : []))
      }, min)
      expect(small).toEqual([])
      // The target of a link is not only its text: count each px of the height of the cell that opens the record.
      const first = page.locator(`#${id} ${ROW} a`).first()
      await first.scrollIntoViewIfNeeded()
      const hits = await first.evaluate((a) => {
        const cell = (a.closest('th') as Element).getBoundingClientRect()
        const x = a.getBoundingClientRect().left + 5
        return Array.from({ length: cell.height }, (_, y) => a.contains(document.elementFromPoint(x, cell.top + y + 0.5))).filter(Boolean).length
      })
      // The place of the cell can be between two px.
      expect(hits).toBeGreaterThanOrEqual(min - 1)
    }
  })

  it('data-table/focus: a control has a ring of 2 px at 2 px, and the box of the rows has its ring inside', async ({ expect }) => {
    const page = await client.open({ only: ['pointer'] })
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
    // The arrow keys scroll the box. In WebKit, the first key after a call of focus has no effect, also on a plain box.
    const view = page.locator(`#pointer ${VIEW}`)
    await view.focus()
    const down = async () => {
      await page.keyboard.press('ArrowDown')
      return view.evaluate((el) => el.scrollTop)
    }
    await expect.poll(down, SLOW).toBeGreaterThan(0)
  })

  it('data-table/motion: the fill and the arrow change in 150 ms, and with reduced motion the arrow does not turn', async () => {
    const page = await client.open({ only: ['pointer', 'reduced'] })
    const arrow = '[data-sorted] [data-part="arrow"]'
    expect([await style(page, `#pointer ${ROW}`, 'transition-property'), await style(page, `#pointer ${ROW}`, 'transition-duration')]).toEqual(['background-color', '0.15s'])
    expect([await style(page, `#pointer ${arrow}`, 'transition-property'), await style(page, `#pointer ${arrow}`, 'transition-duration')]).toEqual(['rotate', '0.15s'])
    expect(await style(page, `#reduced ${arrow}`, 'transition-property')).toBe('none')
    expect(await style(page, `#reduced ${ROW}`, 'transition-property')).toBe('background-color')
    const system = await client.open({ reducedMotion: 'reduce', only: ['pointer', 'reduced'] })
    expect(await style(system, `#pointer ${arrow}`, 'transition-property')).toBe('none')
  })
})
