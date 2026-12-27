// The tests of the Data table. Each name starts with the id of a clause of ir/contracts/data-table.json. The browser test
// (test/browser/data-table.browser.test.tsx) measures the clauses that jsdom cannot compute.
import fs from 'node:fs'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type MouseEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { DataTable, type DataTableAmount, type DataTableColumn, type DataTableMessages, type DataTableProps, dataTableParams, dataTableView } from '.'
import { formatAmount, formatDate, formatNumber, yearOf } from './data-table.format'
import { sortRows } from './data-table.model'

const contract = loadContract('data-table')
const sources = ['src/components/data-table/data-table.test.tsx', 'test/browser/data-table.browser.test.tsx']
  .map((f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''))
  .join('\n')

interface Invoice {
  id: string
  client: string | null
  date: string | null
  status: string
  items: number | null
  total: DataTableAmount | null
}

const CLIENTS = ['Harbor Office', 'Caf\u00e9 Central', 'Garden Studio', 'Lake Hotel']
const STATUSES = ['paid', 'sent', 'open']

/** INV-100 is the oldest and the smallest one. */
const invoices = (count: number): Invoice[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `INV-${100 + i}`,
    client: CLIENTS[i % 4] ?? null,
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    status: STATUSES[i % 3] ?? 'open',
    items: (i * 7) % 12,
    total: { minor: 1000 + i * 950, currency: 'EUR' },
  }))

const columns: DataTableColumn<Invoice>[] = [
  { id: 'number', header: 'Invoice', type: 'text', value: (r) => r.id, href: (r) => `#${r.id}` },
  { id: 'client', header: 'Client', type: 'text', value: (r) => r.client },
  { id: 'date', header: 'Date', type: 'date', value: (r) => r.date, sortable: true, optional: true },
  {
    id: 'status',
    header: 'Status',
    type: 'status',
    value: (r) => r.status,
    statuses: [
      { value: 'paid', label: 'Paid', tone: 'success' },
      { value: 'sent', label: 'Sent', tone: 'highlight' },
      { value: 'open', label: 'Open', tone: 'info' },
    ],
  },
  { id: 'items', header: 'Items', type: 'number', value: (r) => r.items, optional: true },
  { id: 'total', header: 'Total', type: 'amount', value: (r) => r.total, sortable: true },
]

const empty = { title: 'No invoices yet', text: 'Your invoices show here.', action: { label: 'Add an invoice', onClick: () => undefined } }

/** A table of 60 invoices, the newest first. */
const Invoices = (props: Partial<DataTableProps<Invoice>>) => (
  <DataTable
    label="Invoices"
    rows={sixty}
    rowId={(r) => r.id}
    columns={columns}
    locale="en-GB"
    empty={empty}
    defaultView={{ sort: { column: 'date', direction: 'descending' } }}
    {...props}
  />
)
const sixty = invoices(60)
const bulkActions = [{ label: 'Export selected', onSelect: () => undefined }]

const part = (name: string, root: ParentNode = document) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)
const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)]
const keys = () => [...document.querySelectorAll<HTMLElement>('[data-row]')].map((e) => e.dataset.row)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const chip = (name: RegExp) => within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name })
const checkbox = (name: string) => screen.getByRole('checkbox', { name })
const search = () => screen.getByRole('searchbox', { name: 'Search' })
const announced = () => part('announcer')?.textContent
/** The text of the footer: "1-25 of 60" with an en dash. */
const range = () => part('range')?.textContent?.replace('\u2013', '-')
const column = (index: number) => [...document.querySelectorAll('tbody tr')].map((tr) => tr.children[index]?.textContent)

beforeEach(() => {
  window.localStorage.clear()
  // Only the clock stops. The timers operate as usual.
  vi.setSystemTime('2026-10-28T12:00:00Z')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('DataTable', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('data-table/role: a table with a name, a caption that tells the sort, and headers; axe finds no violation', async () => {
    const { container } = render(
      <Invoices rows={invoices(4)} selectable bulkActions={bulkActions} rowActions={() => ({ items: [{ label: 'Copy', onSelect: () => undefined }] })} />,
    )
    const table = screen.getByRole('table', { name: 'Invoices. Sorted by Date, descending' })
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Invoice', 'Client', 'Date', 'Status', 'Items', 'Total', 'Actions'])
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['INV-103', 'INV-102', 'INV-101', 'INV-100'])
    expect(await violations(container)).toEqual([])
  })

  it('data-table/role: the caption tells the sort also when the user hides the sorted column', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Invoices rows={invoices(3)} />)
    await user.click(button('Columns'))
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Date' }))
    expect(document.querySelector('caption')?.textContent).toBe('Invoices. Sorted by Date, descending')
    expect(document.querySelectorAll('thead th')).toHaveLength(5)
    expect(keys()).toEqual(['INV-102', 'INV-101', 'INV-100'])
    // The list layout has no caption: the text is the description of the Sort menu.
    unmount()
    render(<Invoices rows={invoices(3)} layout="list" defaultView={{ sort: { column: 'date', direction: 'descending' }, hidden: ['date'] }} />)
    expect(document.getElementById(button('Sort').getAttribute('aria-describedby') ?? '')?.textContent).toBe('Sorted by Date, descending')
  })

  it('data-table/role: the list layout is a list, and each value has its name', async () => {
    const { container } = render(<Invoices rows={invoices(3)} layout="list" />)
    expect(screen.queryByRole('table')).toBeNull()
    const items = within(screen.getByRole('list', { name: 'Invoices' })).getAllByRole('listitem')
    expect(items.map((i) => i.textContent)).toContain('INV-101Status: SentClient: Caf\u00e9 Central \u00b7 Date: 2 Jan \u00b7 Items: 7Total: \u20ac19.50')
    expect(await violations(container)).toEqual([])
  })

  it('data-table/role: a header that does not show still has its name, and its column can align to the end side', async () => {
    const step: DataTableColumn<Invoice> = { id: 'step', header: 'Next step', hideHeader: true, align: 'end', type: 'custom', cell: () => <button type="button">Send</button> }
    const { container } = render(<Invoices rows={invoices(1)} columns={[...columns, step]} />)
    const header = screen.getByRole('columnheader', { name: 'Next step' })
    expect([header.className.includes('text-end'), header.querySelector('.sr-only')?.textContent]).toEqual([true, 'Next step'])
    expect(button(/Send/).closest('td')?.className).toContain('text-end')
    expect(await violations(container)).toEqual([])
  })

  it('data-table/keyboard: in the list, the row of the chips scrolls, and it is not a stop of Tab', () => {
    const { container } = render(<Invoices layout="list" />)
    // Firefox makes a box that scrolls a stop of the Tab key, if it has no other value.
    expect(container.querySelector('[data-part="chips"]')?.getAttribute('tabindex')).toBe('-1')
  })

  it('data-table/keyboard: Tab goes through the toolbar, the headers, and the rows; Enter and Space operate the controls', async () => {
    const user = userEvent.setup()
    const onRowOpen = vi.fn()
    const { container } = render(<Invoices rows={invoices(2)} selectable toolbar={<button type="button">Export</button>} onRowOpen={onRowOpen} />)
    // With its default setting, Safari goes past a native button with no tabindex.
    const headers = [...container.querySelectorAll('[data-part="sort"]')]
    expect(headers.map((header) => header.getAttribute('tabindex'))).toEqual(headers.map(() => '0'))
    expect(headers.length).toBeGreaterThan(1)
    const stops: string[] = []
    for (let i = 0; i < 30; i++) {
      await user.tab()
      const el = document.activeElement as HTMLElement
      if (el === document.body) break
      stops.push(el.getAttribute('aria-label') ?? el.textContent ?? '')
    }
    const at = (name: RegExp) => stops.findIndex((s) => name.test(s))
    expect(at(/Search/)).toBe(0)
    expect(at(/Export/)).toBeGreaterThan(at(/All/))
    expect(at(/Columns/)).toBeGreaterThan(at(/Export/))
    expect(at(/Date/)).toBeGreaterThan(at(/Columns/))
    expect(at(/Total/)).toBeGreaterThan(at(/Date/))
    expect(at(/INV-101/)).toBeGreaterThan(at(/Total/))
    expect(at(/INV-100/)).toBeGreaterThan(at(/INV-101/))

    button('Date').focus()
    await user.keyboard('{Enter}')
    expect(keys()).toEqual(['INV-100', 'INV-101'])
    screen.getByRole('link', { name: 'INV-100' }).focus()
    await user.keyboard('{Enter}')
    expect(onRowOpen.mock.calls[0]?.[0]).toMatchObject({ id: 'INV-100' })
    checkbox('Select INV-100').focus()
    await user.keyboard(' ')
    expect(checkbox('Select INV-100').getAttribute('aria-checked')).toBe('true')
  })

  it('data-table/focus-stays: after Clear selection, the rows have the focus; after Load more, the first new row has it', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Invoices bulkActions={bulkActions} />)
    await user.click(checkbox('Select INV-159'))
    await user.click(button('Clear selection'))
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Invoices' }))
    unmount()
    render(<Invoices layout="list" />)
    await user.click(button('Load more'))
    expect(keys()).toHaveLength(50)
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'INV-134' }))
  })

  it('data-table/focus-stays: after Try again and Remove the filters, the rows have the focus', async () => {
    const user = userEvent.setup()
    const App = () => {
      const [state, setState] = useState<'error' | 'ready'>('error')
      return <Invoices state={state} onRetry={() => setState('ready')} />
    }
    render(<App />)
    await user.click(button('Try again'))
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Invoices' }))
    await user.type(search(), 'nothing')
    await user.click(button('Remove the filters'))
    expect(keys()).toHaveLength(25)
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Invoices' }))
  })

  it.each(['table', 'list'] as const)('data-table/focus-stays: in the %s layout, the menu of a row removes the row or itself, and the rows have the focus', async (layout) => {
    const user = userEvent.setup()
    const App = () => {
      const [rows, setRows] = useState(invoices(4))
      const [done, setDone] = useState<string[]>([])
      const remove = (row: Invoice) => setRows(rows.filter((r) => r !== row))
      const items = (row: Invoice) => [
        { label: 'Close', onSelect: () => setDone([...done, row.id]) },
        { label: 'Remove', onSelect: () => remove(row) },
      ]
      return <Invoices rows={rows} layout={layout} rowActions={(row) => (done.includes(row.id) ? null : { items: items(row) })} />
    }
    render(<App />)
    /** Opens the menu of a row and starts an item, with the keyboard only. */
    const choose = async (row: string, name: string) => {
      button(`Actions for ${row}`).focus()
      await user.keyboard('{Enter}')
      const items = await screen.findAllByRole('menuitem')
      await waitFor(() => expect(document.activeElement).toBe(items[0]))
      while (document.activeElement?.textContent !== name) await user.keyboard('{ArrowDown}')
      await user.keyboard('{Enter}')
    }
    await choose('INV-102', 'Remove')
    expect(keys()).toEqual(['INV-103', 'INV-101', 'INV-100'])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Invoices' })))
    await choose('INV-101', 'Close')
    expect(screen.queryByRole('button', { name: 'Actions for INV-101' })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Invoices' })))
    // A menu that closes with no change gives the focus back to its trigger.
    button('Actions for INV-100').focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(button('Actions for INV-100')))
  })

  it('data-table/focus-stays: a popup of the app in a cell removes its row, and the rows have the focus', async () => {
    const user = userEvent.setup()
    const Close = ({ id, onClose }: { id: string; onClose: () => void }) => {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>{`Close ${id}`}</button>
          {open ? createPortal(<button type="button" autoFocus onClick={onClose}>Yes</button>, document.body) : null}
        </>
      )
    }
    const App = () => {
      const [rows, setRows] = useState(invoices(3))
      const close = (row: Invoice) => <Close id={row.id} onClose={() => setRows(rows.filter((r) => r !== row))} />
      return <Invoices rows={rows} columns={[...columns.slice(0, 1), { id: 'close', header: 'Close', type: 'custom', cell: close }]} />
    }
    render(<App />)
    button('Close INV-101').focus()
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(button('Yes'))
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('button', { name: 'Close INV-101' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Invoices' }))
  })

  it('data-table/focus-stays: the user goes to a different control while the next rows load, and the focus stays there', async () => {
    const user = userEvent.setup()
    const at = (count: number) => <Invoices rows={sixty.slice(0, count)} layout="list" remote={{ total: 60 }} onLoadMore={() => undefined} />
    const { rerender } = render(at(20))
    await user.click(button('Load more'))
    search().focus()
    rerender(at(40))
    expect(document.activeElement).toBe(search())
    await user.click(button('Load more'))
    rerender(at(60))
    expect(document.activeElement?.closest('[data-row]')).toBe(document.querySelectorAll('[data-row]')[40])
  })

  it('data-table/focus-stays: a control of the toolbar selects rows, and the rows have the focus', async () => {
    const user = userEvent.setup()
    const Late = ({ layout }: { layout: 'table' | 'list' }) => {
      const [selected, setSelected] = useState<readonly string[]>([])
      const select = (
        <button type="button" onClick={() => setSelected(['INV-159'])}>
          Select the last one
        </button>
      )
      return <Invoices layout={layout} selected={selected} onSelectedChange={setSelected} bulkActions={bulkActions} toolbar={select} />
    }
    for (const layout of ['table', 'list'] as const) {
      const { unmount } = render(<Late layout={layout} />)
      button('Select the last one').focus()
      await user.keyboard('{Enter}')
      expect(document.activeElement, layout).toBe(part('viewport'))
      unmount()
    }
  })

  it('data-table/sort: the first press sorts down, the second one up, and only the sorted column tells its direction', async () => {
    const user = userEvent.setup()
    render(<Invoices rows={invoices(3)} defaultView={{}} />)
    const header = (name: string) => screen.getByRole('columnheader', { name })
    const sorts = () => screen.getAllByRole('columnheader').map((h) => h.getAttribute('aria-sort')).filter(Boolean)
    // A column that users do not compare has no button.
    expect(within(header('Client')).queryByRole('button')).toBeNull()
    expect(sorts()).toEqual([])
    await user.click(button('Total'))
    expect(keys()).toEqual(['INV-102', 'INV-101', 'INV-100'])
    expect(header('Total').getAttribute('aria-sort')).toBe('descending')
    await user.click(button('Total'))
    expect(keys()).toEqual(['INV-100', 'INV-101', 'INV-102'])
    expect(sorts()).toEqual(['ascending'])
    expect(parts('sort').filter((b) => b.dataset.sorted).map((b) => b.textContent)).toEqual(['Total'])
    await user.click(button('Date'))
    expect(header('Date').getAttribute('aria-sort')).toBe('descending')
    expect(sorts()).toEqual(['descending'])
  })

  it('data-table/sort-value: the sort compares values, and a row with no value comes last in the two directions', () => {
    const base = invoices(1)[0] as Invoice
    const by = (id: string, direction: 'ascending' | 'descending', rows: Partial<Invoice>[], locale = 'en') =>
      sortRows(rows.map((r, i) => ({ ...base, id: String(i), ...r })), columns.map((c) => ({ ...c, sortable: true }) as DataTableColumn<Invoice>), { column: id, direction }, locale).map((r) => r.id)
    // As texts, 9 comes after 10.
    expect(by('items', 'ascending', [{ items: 10 }, { items: null }, { items: 9 }])).toEqual(['2', '0', '1'])
    expect(by('items', 'descending', [{ items: 10 }, { items: null }, { items: 9 }])).toEqual(['0', '2', '1'])
    expect(by('date', 'descending', [{ date: '2025-12-31' }, { date: null }, { date: '2026-01-02' }])).toEqual(['2', '0', '1'])
    const euros = (minor: number) => ({ total: { minor, currency: 'EUR' } })
    expect(by('total', 'ascending', [euros(10000), { total: null }, euros(900)])).toEqual(['2', '0', '1'])
    // The sequence of the letters is the sequence of the locale: in Swedish, the letter with the ring comes after z.
    const names = [{ client: 'Zebra' }, { client: '\u00c5land' }, { client: 'Alba' }]
    expect(by('client', 'ascending', names, 'en')).toEqual(['1', '2', '0'])
    expect(by('client', 'ascending', names, 'sv')).toEqual(['2', '0', '1'])
    // A status sorts in the sequence of its list.
    expect(by('status', 'ascending', [{ status: 'open' }, { status: 'paid' }, { status: 'sent' }])).toEqual(['1', '2', '0'])
  })

  it('data-table/filter: the search and one status operate together, and each chip counts its rows in the search', async () => {
    const user = userEvent.setup()
    render(<Invoices rows={invoices(12)} />)
    const counts = () => within(screen.getByRole('group', { name: 'Status' })).getAllByRole('button').map((b) => b.textContent)
    expect(counts()).toEqual(['All 12', 'Paid 4', 'Sent 4', 'Open 4'])
    await user.type(search(), 'harbor')
    expect(counts()).toEqual(['All 3', 'Paid 1', 'Sent 1', 'Open 1'])
    await user.click(chip(/Sent/))
    expect(keys()).toEqual(['INV-104'])
    // The counts of the other statuses stay: they tell the result of the search.
    expect(counts()).toEqual(['All 3', 'Paid 1', 'Sent 1', 'Open 1'])
    await user.click(chip(/Paid/))
    expect([chip(/Sent/), chip(/Paid/)].map((c) => c.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    // A second press removes the status, as All does.
    await user.click(chip(/Paid/))
    expect(chip(/All/).getAttribute('aria-pressed')).toBe('true')
    expect(keys()).toHaveLength(3)
  })

  it('data-table/filter: the app can show no chips, and the badges stay', () => {
    render(<Invoices rows={invoices(3)} filterable={false} />)
    expect(screen.queryByRole('group', { name: 'Status' })).toBeNull()
    expect(column(3)).toEqual(['Open', 'Sent', 'Paid'])
  })

  it('data-table/search: the search ignores the case and the accents', async () => {
    const user = userEvent.setup()
    render(<Invoices rows={invoices(4)} />)
    await user.type(search(), 'CAFE')
    expect(keys()).toEqual(['INV-101'])
    await user.clear(search())
    await user.type(search(), 'caf\u00e9')
    expect(keys()).toEqual(['INV-101'])
  })

  it('data-table/search: a letter with a stroke, and two letters in one, match their plain letters', async () => {
    const user = userEvent.setup()
    const names = ['\u0141\u00f3d\u017a', 'S\u00f8rby', 'Weststra\u00dfe', 'Harbor']
    render(<Invoices rows={invoices(4).map((r, i) => ({ ...r, client: names[i] ?? null }))} />)
    for (const [query, key] of [['lodz', 'INV-100'], ['SORBY', 'INV-101'], ['strasse', 'INV-102'], ['\u0142\u00d3dz', 'INV-100']]) {
      await user.clear(search())
      await user.type(search(), query as string)
      expect(keys(), query).toEqual([key])
    }
  })

  it.each(['table', 'list'] as const)('data-table/match-sign: in the %s layout, a mark shows the part that the search finds, in the original text', async (layout) => {
    const user = userEvent.setup()
    const status = (r: Invoice) => <b>{`${r.client} office`}</b>
    const own: DataTableColumn<Invoice>[] = [
      { ...(columns[0] as DataTableColumn<Invoice>), code: true } as DataTableColumn<Invoice>,
      ...columns.slice(1, 2),
      { id: 'cell', header: 'Cell', type: 'text', value: (r) => r.client, cell: status },
      { id: 'other', header: 'Other', type: 'text', value: (r) => r.client, searchable: false },
    ]
    const { container } = render(<Invoices rows={invoices(4)} columns={own} layout={layout} />)
    const marks = () => parts('match').map((e) => [e.closest<HTMLElement>('[data-row]')?.dataset.row, e.localName, e.textContent])
    expect(marks()).toEqual([])
    await user.type(search(), 'cafe')
    // The cell of the app, and the column that the search does not read, have no mark.
    expect(marks()).toEqual([['INV-101', 'mark', 'Caf\u00e9']])
    expect(document.querySelector('[data-row="INV-101"]')?.textContent).toContain('Caf\u00e9 Central')
    // The identifier has a mark too, and its link keeps its name.
    await user.clear(search())
    await user.type(search(), 'inv-10')
    expect(marks()).toHaveLength(4)
    expect(screen.getByRole('link', { name: 'INV-102' })).toBeTruthy()
    // The search finds the full query, thus one word of it has no mark.
    await user.clear(search())
    await user.type(search(), 'lake hotel')
    expect(marks()).toEqual([['INV-103', 'mark', 'Lake Hotel']])
    expect(await violations(container)).toEqual([])
  })

  it('data-table/match-sign: with remote, the server finds the rows, and each word of the query has a mark', () => {
    render(<Invoices rows={invoices(2)} remote={{ total: 2 }} defaultView={{ search: 'office 100' }} />)
    expect(parts('match').map((e) => e.textContent)).toEqual(['100', 'Office'])
  })

  it('data-table/first-page: a change of the search, the status, the sort, or the page size gives the first page', async () => {
    const user = userEvent.setup()
    render(<Invoices />)
    const second = async () => {
      await user.click(button('Next page'))
      expect(range()).toMatch(/^26-/)
    }
    await second()
    await user.type(search(), 'INV')
    expect(range()).toBe('1-25 of 60')
    await second()
    await user.click(button('Date'))
    expect(range()).toBe('1-25 of 60')
    await second()
    await user.click(button('Rows per page: 25'))
    await user.click(await screen.findByRole('menuitem', { name: '50' }))
    expect(range()).toBe('1-50 of 60')
    await user.click(button('Next page'))
    await user.click(chip(/Paid/))
    // All these rows are on one page, thus the table has no footer.
    expect(announced()?.replace('\u2013', '-')).toBe('1-20 of 20')
  })

  it('data-table/selection: the header selects the page, it can be mixed, and the selection stays across the views', async () => {
    const user = userEvent.setup()
    const onSelectedChange = vi.fn()
    render(<Invoices bulkActions={bulkActions} onSelectedChange={onSelectedChange} />)
    const all = () => checkbox('Select all rows on this page')
    await user.click(checkbox('Select INV-159'))
    expect(all().getAttribute('aria-checked')).toBe('mixed')
    await user.click(all())
    expect(all().getAttribute('aria-checked')).toBe('true')
    expect(onSelectedChange.mock.lastCall?.[0]).toHaveLength(25)
    await user.click(button('Next page'))
    expect(all().getAttribute('aria-checked')).toBe('false')
    await user.click(checkbox('Select INV-134'))
    expect(screen.getByRole('region', { name: 'Bulk actions' }).textContent).toContain('26 selected')
    await user.click(button('Date'))
    fireEvent.change(document.querySelector('input[type="search"]') as HTMLElement, { target: { value: 'INV-159' } })
    expect(checkbox('Select INV-159').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('region', { name: 'Bulk actions' }).textContent).toContain('26 selected')
    await user.click(all())
    expect(onSelectedChange.mock.lastCall?.[0]).toHaveLength(25)
  })

  it('data-table/range: Shift with a click or with Space changes the rows from the last changed row', async () => {
    const user = userEvent.setup()
    const onSelectedChange = vi.fn()
    render(<Invoices rows={invoices(8)} selectable onSelectedChange={onSelectedChange} />)
    await user.click(checkbox('Select INV-106'))
    await user.keyboard('{Shift>}')
    await user.click(checkbox('Select INV-103'))
    await user.keyboard('{/Shift}')
    expect(onSelectedChange.mock.lastCall?.[0]).toEqual(['INV-106', 'INV-105', 'INV-104', 'INV-103'])
    checkbox('Select INV-105').focus()
    await user.keyboard('{Shift>} {/Shift}')
    expect(onSelectedChange.mock.lastCall?.[0]).toEqual(['INV-106'])
    // With no Shift key, one row changes.
    await user.click(checkbox('Select INV-101'))
    expect(onSelectedChange.mock.lastCall?.[0]).toEqual(['INV-106', 'INV-101'])
  })

  it('data-table/bulk: while a row is selected, the bar shows the count, the actions, and Clear selection', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Invoices bulkActions={[{ label: 'Export selected', onSelect }]} />)
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    expect(part('toolbar')?.dataset.covered).toBeUndefined()
    await user.click(checkbox('Select INV-159'))
    await user.click(checkbox('Select INV-157'))
    const bar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(bar.textContent).toContain('2 selected')
    expect(part('toolbar')?.dataset.covered).toBe('')
    await user.click(within(bar).getByRole('button', { name: 'Export selected' }))
    expect(onSelect).toHaveBeenCalledWith(['INV-159', 'INV-157'])
    await user.click(within(bar).getByRole('button', { name: 'Clear selection' }))
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    expect(checkbox('Select INV-159').getAttribute('aria-checked')).toBe('false')
  })

  it('data-table/columns: in a dialog, the menu has the layer of the dialog, and an area behind it closes only the menu', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Invoices />)
    await user.click(button('Columns'))
    await screen.findAllByRole('menuitemcheckbox')
    expect(part('backdrop')).toBeNull()
    unmount()
    render(
      <div data-testid="surface" className="z-(--mono-layer-dialog)">
        <Invoices />
      </div>,
    )
    await user.click(button('Columns'))
    await screen.findAllByRole('menuitemcheckbox')
    expect(part('backdrop')?.className).toContain('z-(--mono-layer-dialog)')
    await user.click(part('backdrop') as HTMLElement)
    await waitFor(() => expect(screen.queryByRole('menuitemcheckbox')).toBeNull())
    expect(screen.getByTestId('surface')).toBeTruthy()
  })

  it('data-table/columns: the menu has only the optional columns, and the choice stays for the next visit', async () => {
    const user = userEvent.setup()
    const headers = () => screen.getAllByRole('columnheader').map((h) => h.textContent)
    const { unmount } = render(<Invoices storageKey="invoices" />)
    await user.click(button('Columns'))
    const items = await screen.findAllByRole('menuitemcheckbox')
    expect(items.map((i) => [i.textContent, i.getAttribute('aria-checked')])).toEqual([['Date', 'true'], ['Items', 'true']])
    await user.click(items[1] as HTMLElement)
    // The menu stays open: the user can change more than one column.
    expect(screen.getByRole('menuitemcheckbox', { name: 'Items' }).getAttribute('aria-checked')).toBe('false')
    unmount()
    render(<Invoices storageKey="invoices" />)
    expect(headers()).toEqual(['Invoice', 'Client', 'Date', 'Status', 'Total'])
    // A column that is not optional shows, also when an old choice hides it.
    window.localStorage.setItem('mono-data-table:invoices', '["status","number"]')
    unmount()
    render(<Invoices storageKey="invoices" />)
    expect(headers()).toContain('Status')
    expect(headers()).toContain('Invoice')
  })

  describe('in the tablet layout', () => {
    /** The date is below the identifier, and the client has no place. */
    const compact = columns.map((c) => ({ ...c, place: c.id === 'date' ? { tablet: 'below' } : c.id === 'client' ? { tablet: 'none' } : undefined }) as DataTableColumn<Invoice>)
    const headers = () => screen.getAllByRole('columnheader').map((h) => h.textContent)
    /** A window of this width. */
    const windowOf = (width: number, print = false) =>
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === 'print' ? print : !(print && query.startsWith('screen')) && width < Number(/width < (\d+)px/.exec(query)?.[1] ?? 0),
        addEventListener: () => {},
        removeEventListener: () => {},
      }))

    it('data-table/tablet: from 768 px to 1023 px, a column goes below the identifier or away, and the default changes nothing', async () => {
      const all = ['Invoice', 'Client', 'Date', 'Status', 'Items', 'Total']
      for (const [width, list, expected] of [[1024, compact, all], [1023, compact, ['Invoice', 'Status', 'Items', 'Total']], [768, compact, ['Invoice', 'Status', 'Items', 'Total']], [900, columns, all]] as const) {
        windowOf(width)
        const { unmount } = render(<Invoices rows={invoices(2)} columns={list} />)
        expect(headers(), `${width} px`).toEqual(expected)
        expect(parts('below').map((e) => e.textContent), `${width} px`).toEqual(expected.length === 4 ? ['Date: 2 Jan', 'Date: 1 Jan'] : [])
        unmount()
      }
      windowOf(900)
      const { container } = render(<Invoices rows={invoices(2)} columns={compact} />)
      // The line is in the cell of the identifier, and it is not a part of the link.
      expect(part('below')?.closest('[data-part="identifier"]')).toBeTruthy()
      expect(screen.getByRole('link', { name: 'INV-101' }).textContent).toBe('INV-101')
      expect(await violations(container)).toEqual([])
    })

    it('data-table/tablet: the first column always has its column, a value that is not there shows a dash, and the list keeps its own places', () => {
      const own = compact.map((c, i) => ({ ...c, place: i === 0 ? { tablet: 'none' } : c.id === 'date' ? { list: 'none', tablet: 'below' } : c.place }) as DataTableColumn<Invoice>)
      const rows = [{ ...(invoices(1)[0] as Invoice), date: null }]
      const { rerender } = render(<Invoices rows={rows} columns={own} layout="tablet" />)
      expect(headers()[0]).toBe('Invoice')
      expect(part('below')?.textContent).toBe('Date: \u2013No value')
      rerender(<Invoices rows={invoices(1)} columns={own} layout="list" />)
      const item = screen.getByRole('listitem').textContent
      expect([item?.includes('Date'), item?.includes('Client: Harbor Office')]).toEqual([false, true])
      // On paper, and with the layout "table", all the columns show.
      rerender(<Invoices rows={invoices(1)} columns={own} layout="table" />)
      expect(headers()).toHaveLength(6)
      windowOf(900, true)
      rerender(<Invoices rows={invoices(1)} columns={own} />)
      expect(headers()).toHaveLength(6)
      // Also when the app gives the tablet layout.
      rerender(<Invoices rows={invoices(1)} columns={own} layout="tablet" key="paper" />)
      expect(headers()).toHaveLength(6)
    })

    it('data-table/tablet: the identifier is the only link of a row, and the short name of the row', () => {
      const linked = compact.map((c) => (c.id === 'client' ? { ...c, href: () => '#client', place: { tablet: 'below' } } : c) as DataTableColumn<Invoice>)
      const { rerender } = render(<Invoices rows={invoices(1)} columns={linked} layout="tablet" />)
      const row = () => screen.getByRole('rowheader') as HTMLTableCellElement
      expect([row().textContent, row().abbr]).toEqual(['INV-100Client: Harbor Office \u00b7 Date: 1 Jan', 'INV-100'])
      expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['INV-100'])
      // With its own column, the client has its link, and the row header has no other text.
      rerender(<Invoices rows={invoices(1)} columns={linked} layout="table" />)
      expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['INV-100', 'Harbor Office'])
      expect([row().textContent, row().abbr]).toEqual(['INV-100', ''])
    })

    it.each([
      ['date', '1 Jan 2020'],
      ['total', '\u2212\u20ac1,234.50'],
      ['items', '\u22121,234'],
      ['status', 'Paid'],
    ])('data-table/tablet, data-table/role: the short name of the row and the names of its controls have the text of the identifier: %s', (id, text) => {
      const own = [...compact.filter((c) => c.id === id), ...compact.filter((c) => c.id === 'client')].map((c) => (c.id === 'client' ? { ...c, place: { tablet: 'below' } } : c) as DataTableColumn<Invoice>)
      const rows = [{ ...(invoices(1)[0] as Invoice), status: 'paid', date: '2020-01-01', items: -1234, total: { minor: -123450, currency: 'EUR' } }]
      render(<Invoices rows={rows} columns={own} layout="tablet" selectable rowActions={() => ({ items: [{ label: 'Delete', onSelect: () => undefined }] })} />)
      const row = screen.getByRole('rowheader') as HTMLTableCellElement
      expect([row.textContent, row.abbr]).toEqual([`${text}Client: Harbor Office`, text])
      expect(screen.getByRole('checkbox', { name: `Select ${text}` })).toBeTruthy()
      expect(screen.getByRole('button', { name: `Actions for ${text}` })).toBeTruthy()
    })

    it('data-table/tablet: the Columns menu hides the line below the identifier, and it has no column that has no place', async () => {
      const user = userEvent.setup()
      const own = compact.map((c) => (c.id === 'items' ? { ...c, place: { tablet: 'none' } } : c) as DataTableColumn<Invoice>)
      const { unmount } = render(<Invoices rows={invoices(2)} columns={own} layout="tablet" />)
      await user.click(button('Columns'))
      expect((await screen.findAllByRole('menuitemcheckbox')).map((i) => i.textContent)).toEqual(['Date'])
      await user.click(screen.getByRole('menuitemcheckbox', { name: 'Date' }))
      expect(parts('below')).toEqual([])
      unmount()
      const none = own.map((c) => (c.id === 'date' ? { ...c, place: { tablet: 'none' } } : c) as DataTableColumn<Invoice>)
      render(<Invoices rows={invoices(2)} columns={none} layout="tablet" />)
      expect(screen.queryByRole('button', { name: 'Columns' })).toBeNull()
    })

    it('data-table/tablet: the skeleton of the identifier has two lines, as the rows have', () => {
      const { rerender } = render(<Invoices state="loading" columns={compact} layout="tablet" />)
      const shapes = () => part('skeleton')?.querySelector('td')?.querySelectorAll('[data-part="shape"]').length
      expect(shapes()).toBe(2)
      rerender(<Invoices state="loading" columns={columns} layout="tablet" />)
      expect(shapes()).toBe(1)
    })

    it('data-table/tablet-sort: the Sort menu sorts by a column with no header, and the caption tells the sort', async () => {
      const user = userEvent.setup()
      const { unmount } = render(<Invoices rows={invoices(3)} columns={compact} layout="tablet" />)
      expect(headers()).not.toContain('Date')
      const sort = button('Sort')
      expect(document.getElementById(sort.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Invoices. Sorted by Date, descending')
      await user.click(sort)
      expect((await screen.findAllByRole('menuitem')).map((i) => i.textContent)).toEqual(['Date, descending', 'Date, ascending', 'Total, descending', 'Total, ascending'])
      await user.click(screen.getByRole('menuitem', { name: 'Date, ascending' }))
      expect(keys()).toEqual(['INV-100', 'INV-101', 'INV-102'])
      expect(document.querySelector('caption')?.textContent).toBe('Invoices. Sorted by Date, ascending')
      expect(document.querySelectorAll('[aria-sort]')).toHaveLength(0)
      unmount()
      // Each of these columns has its header: the menu is not necessary.
      render(<Invoices rows={invoices(3)} layout="tablet" />)
      expect(screen.queryByRole('button', { name: 'Sort' })).toBeNull()
    })
  })

  it('data-table/values: the locale changes the format of an amount, not its currency or its decimals', () => {
    expect(formatAmount({ minor: 123450, currency: 'EUR' }, 'en-GB')).toBe('\u20ac1,234.50')
    expect(formatAmount({ minor: 123450, currency: 'EUR' }, 'de-DE').replace(/\s/g, ' ')).toBe('1.234,50 \u20ac')
    // The yen has no decimals, and the dinar has three.
    expect(formatAmount({ minor: 1234, currency: 'JPY' }, 'en-US')).toBe('\u00a51,234')
    expect(formatAmount({ minor: 1234, currency: 'KWD' }, 'en-US')).toContain('1.234')
    // A browser writes these currencies with no decimals, but their minor unit has two (ISO 4217).
    for (const currency of ['IDR', 'HUF', 'COP', 'LBP']) expect(formatAmount({ minor: 123450, currency }, 'en-US'), currency).toContain('1,234.50')
    // A day with no time is the same day in each time zone.
    expect(formatDate('2026-10-28', 'en-GB')?.text).toBe('28 Oct 2026')
    render(<Invoices rows={[{ ...(invoices(1)[0] as Invoice), total: null }]} />)
    expect(column(5)).toEqual(['\u2013No value'])
  })

  it('data-table/minus: a negative number and a negative amount have the true minus sign, in each locale', () => {
    expect(formatAmount({ minor: -123450, currency: 'EUR' }, 'en-GB')).toBe('\u2212\u20ac1,234.50')
    expect(formatAmount({ minor: -500, currency: 'EUR' }, 'he')).toContain('\u200e\u2212')
    expect([formatNumber(-5, 'en'), formatNumber(-0.12, 'de', { style: 'percent' })]).toEqual(['\u22125', '\u221212\u00a0%'])
    render(<Invoices rows={[{ ...(invoices(1)[0] as Invoice), items: -3, total: { minor: -1950, currency: 'EUR' } }]} />)
    expect([column(4), column(5)]).toEqual([['\u22123'], ['\u2212\u20ac19.50']])
    // Zero has no sign, also when it comes from a rounded number.
    expect([formatAmount({ minor: -0, currency: 'EUR' }, 'en-GB'), formatNumber(-0, 'sv'), formatNumber(-0.4, 'ar-EG', { maximumFractionDigits: 0 })]).toEqual(['\u20ac0.00', '0', '\u0660'])
    // A small fall is not a rise, also when the app asks for a sign before each number.
    expect([-0.004, 0.05, -0.05].map((value) => formatNumber(value, 'en', { style: 'percent', signDisplay: 'always' }))).toEqual(['0%', '+5%', '\u22125%'])
  })

  it('data-table/current-year: a date of the current year has no year, in the table and in the list, and a format of the app keeps it', () => {
    const rows = ['2026-10-28', '2025-10-28', '2027-01-01'].map((date, i) => ({ ...(invoices(1)[0] as Invoice), id: `INV-${i}`, date }))
    const dates = () => [...document.querySelectorAll('time')].map((e) => e.textContent)
    const { rerender } = render(<Invoices rows={rows} defaultView={{}} />)
    expect(dates()).toEqual(['28 Oct', '28 Oct 2025', '1 Jan 2027'])
    rerender(<Invoices rows={rows} defaultView={{}} layout="list" />)
    expect(dates()).toEqual(['28 Oct', '28 Oct 2025', '1 Jan 2027'])
    // The machine and the paper have the full date.
    const [first] = document.querySelectorAll('time')
    expect([first?.dateTime, first?.querySelector('bdi')?.dataset.full]).toEqual(['2026-10-28', '28 Oct 2026'])
    const long = columns.map((c) => (c.type === 'date' ? { ...c, format: { dateStyle: 'medium' } as const } : c))
    rerender(<Invoices rows={rows} defaultView={{}} columns={long} />)
    expect(dates()).toEqual(['28 Oct 2026', '28 Oct 2025', '1 Jan 2027'])
  })

  it('data-table/current-year: the calendar of the locale and the time zone of the table give the year', () => {
    const show = (value: string | Date, locale: string, timeZone?: string) =>
      formatDate(value, locale, undefined, { timeZone, year: yearOf(Date.now(), locale, timeZone) })?.text
    // The Persian year 1405 starts on 21 March 2026.
    expect(show('2026-03-21', 'fa-IR-u-nu-latn')).not.toContain('1405')
    expect(show('2026-03-20', 'fa-IR-u-nu-latn')).toContain('1404')
    // Year 8 of two eras of Japan.
    expect(show('2026-01-08', 'ja-JP-u-ca-japanese')).not.toContain('\u5e74')
    expect(show('1996-01-08', 'ja-JP-u-ca-japanese')).toContain('\u5e74')
    // At this time, the new year is in Kiritimati, and the old year is in Accra.
    vi.setSystemTime('2026-12-31T12:00:00Z')
    const time = new Date('2026-12-31T12:00:00Z')
    expect([show(time, 'en-GB', 'Pacific/Kiritimati'), show(time, 'en-GB', 'Africa/Accra')]).toEqual(['1 Jan', '31 Dec'])
    expect([show('2026-12-31', 'en-GB', 'Pacific/Kiritimati'), show('2026-12-31', 'en-GB', 'Africa/Accra')]).toEqual(['31 Dec 2026', '31 Dec'])
  })

  it('data-table/current-year: the server and the browser write the same text, also in a different year and in a different time zone', async () => {
    const row = { ...(invoices(1)[0] as Invoice), date: '2026-12-31T23:30:00Z' }
    const text = (root: Element) => root.querySelector('time')?.textContent
    /** The text of the server, the text of the hydration, and the text after it. The errors of the hydration must be none. */
    const hydrate = async (props: Partial<DataTableProps<Invoice>>) => {
      const app = <Invoices rows={[row]} timeZone="Africa/Accra" {...props} />
      vi.setSystemTime('2026-12-31T23:59:00Z')
      const root = document.createElement('div')
      root.innerHTML = renderToString(app)
      const server = text(root)
      vi.setSystemTime('2027-01-01T00:01:00Z')
      const errors: unknown[] = []
      const mounted = await act(async () => hydrateRoot(root, app, { onRecoverableError: (error) => errors.push(error) }))
      const after = text(root)
      act(() => mounted.unmount())
      return [server, after, errors.length]
    }
    // With no time of the server, the page can be from a different year. Thus each date has its year.
    expect(await hydrate({})).toEqual(['31 Dec 2026', '31 Dec 2026', 0])
    expect(await hydrate({ now: new Date('2026-12-31T23:59:00Z') })).toEqual(['31 Dec', '31 Dec 2026', 0])
  })

  it('data-table/current-year: a table that stays open gets the new year when the user comes back to the page', () => {
    render(<Invoices rows={invoices(1)} />)
    expect(document.querySelector('time')?.textContent).toBe('1 Jan')
    vi.setSystemTime('2027-01-01T12:00:00Z')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(document.querySelector('time')?.textContent).toBe('1 Jan 2026')
  })

  it('data-table/values: the locale can be a list or a Locale object', () => {
    const { rerender } = render(<Invoices rows={invoices(1)} locale={['de-DE', 'en']} />)
    const total = () => column(5)[0]?.replace(/\s/g, ' ')
    expect(total()).toBe('10,00 \u20ac')
    rerender(<Invoices rows={invoices(1)} locale={new Intl.Locale('en-GB')} />)
    expect(total()).toBe('\u20ac10.00')
  })

  it('data-table/pages: the table has pages with 25, 50, or 100 rows, and the list has Load more', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Invoices />)
    expect(keys()).toHaveLength(25)
    expect(button('Previous page').getAttribute('aria-disabled')).toBe('true')
    await user.click(button('Next page'))
    await user.click(button('Next page'))
    expect(range()).toBe('51-60 of 60')
    expect(part('pager')?.textContent).toContain('Page 3 of 3')
    expect(button('Next page').getAttribute('aria-disabled')).toBe('true')
    await user.click(button('Rows per page: 25'))
    expect((await screen.findAllByRole('menuitem')).map((i) => i.textContent)).toEqual(['25', '50', '100'])
    await user.click(screen.getByRole('menuitem', { name: '100' }))
    expect(keys()).toHaveLength(60)
    unmount()
    render(<Invoices layout="list" />)
    expect(part('pager')).toBeNull()
    await user.click(button('Load more'))
    await user.click(button('Load more'))
    expect(keys()).toHaveLength(60)
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  })

  it('data-table/pages: a table with all its rows on one page has no footer, unless the app asks for it', () => {
    const { rerender } = render(<Invoices rows={invoices(3)} />)
    expect(part('footer')).toBeNull()
    // The announcer tells the range also with no footer.
    expect(announced()?.replace('\u2013', '-')).toBe('1-3 of 3')
    rerender(<Invoices rows={invoices(3)} layout="list" />)
    expect(part('footer')).toBeNull()
    rerender(<Invoices rows={invoices(3)} footer />)
    expect(range()).toBe('1-3 of 3')
    // During the first load, the number of the rows is not known.
    rerender(<Invoices rows={[]} state="loading" />)
    expect(part('footer')).not.toBeNull()
    rerender(<Invoices rows={[]} state="loading" footer={false} />)
    expect(part('footer')).toBeNull()
    rerender(<Invoices rows={invoices(26)} footer={false} />)
    expect(range()).toBe('1-25 of 26')
  })

  it('data-table/pages: while a row is not on the page, the footer shows, also with a smaller number of rows on a page', async () => {
    const user = userEvent.setup()
    // The first number is the default, and the user selects a smaller one.
    const { unmount } = render(<Invoices rows={invoices(90)} pageSizes={[50, 25, 100]} />)
    await user.click(button('Rows per page: 50'))
    await user.click(await screen.findByRole('menuitem', { name: '25' }))
    await user.click(chip(/Paid/))
    expect(range()).toBe('1-25 of 30')
    await user.click(button('Next page'))
    expect(range()).toBe('26-30 of 30')
    unmount()
    // The server gives fewer rows than the smallest page has.
    const onLoadMore = vi.fn()
    render(<Invoices rows={invoices(10)} layout="list" remote={{ total: 20 }} onLoadMore={onLoadMore} />)
    expect(range()).toBe('1-10 of 20')
    await user.click(button('Load more'))
    expect(onLoadMore).toHaveBeenCalledOnce()
  })

  it('data-table/pages: with remote, a page after the last one shows as a load, and the table asks for the last page', () => {
    const onViewChange = vi.fn()
    const at = (rows: Invoice[], total: number, page = 2) => <Invoices rows={rows} remote={{ total }} defaultView={{ page }} onViewChange={onViewChange} />
    const { rerender, unmount } = render(at(invoices(1), 26))
    expect(range()).toBe('26-26 of 26')
    expect(onViewChange).not.toHaveBeenCalled()
    // The user removed the only row of the page.
    rerender(at([], 25))
    expect(onViewChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ page: 1 }))
    expect([announced(), parts('skeleton').length]).toEqual(['Loading', 1])
    rerender(at(invoices(25), 25))
    expect([keys().length, announced()?.replace('\u2013', '-')]).toEqual([25, '1-25 of 25'])
    expect(onViewChange).toHaveBeenCalledOnce()
    unmount()
    // An address can have each page. It stays while the app does not know the total.
    onViewChange.mockClear()
    const { rerender: answer } = render(at([], 0, 9))
    expect(onViewChange).not.toHaveBeenCalled()
    answer(at([], 60, 9))
    expect(onViewChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ page: 3 }))
  })

  it('data-table/pages: with remote, an answer with a smaller total gives one more call, and a wrong page gives no more calls', () => {
    const asked: number[] = []
    const VIEW = { search: '', status: null, sort: null, pageSize: 25, hidden: [] }
    // The page and the total of the app change together.
    const at = (page: number, total: number) => <Invoices rows={[]} remote={{ total }} view={{ ...VIEW, page }} onViewChange={(view) => asked.push(view.page)} />
    const { rerender } = render(at(9, 60))
    expect(asked).toEqual([3])
    rerender(at(3, 50))
    expect(asked).toEqual([3, 2])
    for (const page of [7, 8, 9]) rerender(at(page, 50))
    expect(asked).toEqual([3, 2])
  })

  it('data-table/pages: with remote, the server gives the rows of the page and the total', async () => {
    const user = userEvent.setup()
    const onViewChange = vi.fn()
    render(<Invoices rows={sixty.slice(0, 25)} remote={{ total: 1280, counts: { all: 1280, paid: 400 } }} onViewChange={onViewChange} />)
    expect(range()).toBe('1-25 of 1,280')
    expect(chip(/Paid/).textContent).toBe('Paid 400')
    // The table does not sort the rows of the server.
    expect(keys()[0]).toBe('INV-100')
    await user.click(button('Next page'))
    expect(onViewChange.mock.lastCall?.[0]).toMatchObject({ page: 2, sort: { column: 'date', direction: 'descending' } })
  })

  it('data-table/bulk: with no app shell, a change of an element around the table calculates no styles', async () => {
    render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} selected={['INV-101']} />)
    expect(screen.getByRole('region', { name: 'Bulk actions' })).toBeTruthy()
    const styles = vi.spyOn(window, 'getComputedStyle')
    document.body.setAttribute('data-change', '')
    await new Promise((next) => setTimeout(next))
    document.body.removeAttribute('data-change')
    expect(styles.mock.calls.length).toBe(0)
  })

  it('data-table/long-press: a press of 500 ms on an item selects it, and the Select button also starts the selection', async () => {
    vi.useFakeTimers()
    const { unmount } = render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} />)
    const touch = { pointerType: 'touch', isPrimary: true, clientX: 10, clientY: 10, bubbles: true }
    const item = () => document.querySelector('[data-row="INV-101"]') as HTMLElement
    expect(screen.queryByRole('checkbox')).toBeNull()
    // A move of more than 8 px is a scroll.
    fireEvent.pointerDown(item(), touch)
    fireEvent.pointerMove(item(), { ...touch, clientY: 30 })
    act(() => void vi.advanceTimersByTime(600))
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.pointerDown(item(), touch)
    act(() => void vi.advanceTimersByTime(499))
    expect(screen.queryByRole('checkbox')).toBeNull()
    act(() => void vi.advanceTimersByTime(1))
    expect(checkbox('Select INV-101').getAttribute('aria-checked')).toBe('true')
    // The end of the touch makes no click: the bar with the count can be below the finger now.
    fireEvent.pointerUp(checkbox('Select INV-101'), touch)
    expect(fireEvent.touchEnd(item())).toBe(false)
    // The next touch of the same item makes its click. The table gets no event of its start when the app stops the selection.
    expect(fireEvent.touchEnd(item())).toBe(true)
    // The release of a pen sends a click to the checkbox that is now below it. That click changes nothing, the next one does.
    fireEvent.click(checkbox('Select INV-101'))
    expect(checkbox('Select INV-101').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(checkbox('Select INV-102'))
    expect(checkbox('Select INV-102').getAttribute('aria-checked')).toBe('true')
    // The next touch of the same item makes its click.
    fireEvent.pointerDown(item(), touch)
    expect(fireEvent.touchEnd(item())).toBe(true)
    unmount()
    render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} />)
    fireEvent.click(button('Select'))
    expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false'])
  })

  it('data-table/long-press: the bar with the count takes no pointer from the selection to the end of the press', () => {
    vi.useFakeTimers()
    for (const [type, element, end] of [
      ['touch', 'item', 'touchEnd'],
      ['touch', 'item', 'touchCancel'],
      ['pen', 'window', 'pointerUp'],
      ['pen', 'window', 'pointerCancel'],
    ] as const) {
      const { container, unmount } = render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} />)
      const root = container.querySelector('[data-mono="data-table"]') as HTMLElement
      const item = container.querySelector('[data-row="INV-101"]') as HTMLElement
      fireEvent.pointerDown(item, { pointerType: type, isPrimary: true, clientX: 10, clientY: 10 })
      act(() => void vi.advanceTimersByTime(499))
      expect(root.hasAttribute('data-held')).toBe(false)
      act(() => void vi.advanceTimersByTime(1))
      expect([root.hasAttribute('data-held'), screen.getByRole('region', { name: 'Bulk actions' }).className.includes('in-data-[held]:pointer-events-none')]).toEqual([true, true])
      fireEvent[end](element === 'item' ? item : window)
      expect(root.hasAttribute('data-held'), `${type} ${end}`).toBe(false)
      unmount()
    }
  })

  it('data-table/long-press: when the app replaces the list during the press, the end of the touch makes no click on the part that is below the finger now', () => {
    vi.useFakeTimers()
    for (const next of [null, <Invoices key="new" layout="list" />, <Invoices rows={invoices(3)} layout="table" bulkActions={bulkActions} />]) {
      const { container, rerender, unmount } = render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} />)
      const root = container.querySelector('[data-mono="data-table"]') as HTMLElement
      const item = container.querySelector('[data-row="INV-101"]') as HTMLElement
      fireEvent.pointerDown(item, { pointerType: 'touch', isPrimary: true, clientX: 10, clientY: 10 })
      act(() => void vi.advanceTimersByTime(500))
      rerender(next)
      expect([item.isConnected, root.hasAttribute('data-held')]).toEqual([false, true])
      // The end of a touch goes to the element of its start.
      fireEvent.pointerUp(window)
      expect([fireEvent.touchEnd(item), root.hasAttribute('data-held')]).toEqual([false, false])
      unmount()
    }
  })

  it('data-table/long-press: while the user selects, the Select button shows Done and ends the selection', () => {
    render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} />)
    const state = () => [screen.queryAllByRole('checkbox').length, ...screen.queryAllByRole('button', { name: /^(Select|Done)$/ }).map((b) => b.textContent && b.getAttribute('aria-pressed'))]
    const word = () => screen.queryAllByRole('button', { name: /^(Select|Done)$/ }).length === 1 && (screen.queryByRole('button', { name: 'Done' }) ? 'Done' : 'Select')
    // The label tells the state, thus the button has no pressed state.
    expect([word(), ...state()]).toEqual(['Select', 0, null])
    fireEvent.click(button('Select'))
    expect([word(), ...state()]).toEqual(['Done', 3, null])
    fireEvent.click(button('Done'))
    expect([word(), ...state()]).toEqual(['Select', 0, null])
    // Clear selection ends it too.
    fireEvent.click(button('Select'))
    fireEvent.click(checkbox('Select INV-101'))
    fireEvent.click(button('Clear selection'))
    expect([word(), ...state()]).toEqual(['Select', 0, null])
  })

  it('data-table/long-press: the button has the two texts of the app. With only the text for Select, it keeps this text and has a pressed state', () => {
    const start = (messages: Partial<DataTableMessages>) => render(<Invoices rows={invoices(3)} layout="list" bulkActions={bulkActions} messages={messages} />)
    const both = start({ select: 'Choisir', done: 'Terminer' })
    fireEvent.click(button('Choisir'))
    expect(button('Terminer').getAttribute('aria-pressed')).toBeNull()
    both.unmount()
    start({ select: 'Choisir' })
    expect(button('Choisir').getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button('Choisir'))
    expect([button('Choisir').getAttribute('aria-pressed'), button('Choisir').textContent, screen.getAllByRole('checkbox').length]).toEqual(['true', 'Choisir', 3])
    fireEvent.click(button('Choisir'))
    expect([button('Choisir').getAttribute('aria-pressed'), screen.queryAllByRole('checkbox').length]).toEqual(['false', 0])
  })

  it('data-table/states: the header and the toolbar stay, and the message has a title, a text, and an action', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    const kind = () => part('state')?.dataset.kind
    const { rerender } = render(<Invoices state="loading" />)
    expect(parts('skeleton')).toHaveLength(11)
    expect(screen.getByRole('region', { name: 'Invoices' }).getAttribute('aria-busy')).toBe('true')
    expect(search()).toBeTruthy()
    expect(screen.getAllByRole('columnheader')).toHaveLength(6)

    rerender(<Invoices rows={[]} />)
    expect(kind()).toBe('empty')
    expect(part('state')?.textContent).toBe('No invoices yetYour invoices show here.Add an invoice')
    expect(screen.getAllByRole('columnheader')).toHaveLength(6)

    rerender(<Invoices />)
    await user.type(search(), 'nothing')
    expect(kind()).toBe('no-result')
    expect(part('state')?.textContent).toBe('No rows match the filtersChange the search or the status.Remove the filters')
    await user.click(button('Remove the filters'))
    expect(keys()).toHaveLength(25)

    rerender(<Invoices state="error" onRetry={onRetry} />)
    expect(kind()).toBe('error')
    expect(screen.getAllByRole('columnheader')).toHaveLength(6)
    await user.click(button('Try again'))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('data-table/states: a load shows as many skeleton rows as there were rows', () => {
    const { rerender } = render(<Invoices rows={invoices(3)} />)
    rerender(<Invoices rows={[]} state="loading" />)
    expect(parts('skeleton')).toHaveLength(3)
    rerender(<Invoices />)
    rerender(<Invoices rows={[]} state="loading" />)
    expect(parts('skeleton')).toHaveLength(25)
  })

  it('data-table/states: the first load does not show more skeleton rows than a page has', () => {
    render(<Invoices rows={[]} state="loading" defaultView={{ pageSize: 5 }} pageSizes={[5, 25]} />)
    expect(parts('skeleton')).toHaveLength(5)
  })

  it('data-table/stale: after an error, no row and no count shows, and the filters stay', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Invoices />)
    await user.type(search(), 'harbor')
    await user.click(chip(/Paid/))
    rerender(<Invoices state="error" />)
    expect(keys()).toEqual([])
    expect(chip(/Paid/).textContent).toBe('Paid')
    expect(chip(/Paid/).getAttribute('aria-pressed')).toBe('true')
    expect((search() as HTMLInputElement).value).toBe('harbor')
    expect(announced()).toBe('Cannot load the rows')
  })

  it('data-table/announce: one polite region tells the range, the result, the selection, and the load', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Invoices state="loading" bulkActions={bulkActions} />)
    expect(screen.getByRole('status')).toBe(part('announcer'))
    expect(announced()).toBe('Loading')
    rerender(<Invoices bulkActions={bulkActions} />)
    expect(announced()).toBe('1\u201325 of 60')
    await user.click(checkbox('Select INV-159'))
    expect(announced()).toBe('1\u201325 of 60. 1 selected')
    await user.click(button('Clear selection'))
    await user.type(search(), 'nothing')
    expect(announced()).toBe('No rows match the filters')
  })

  it('data-table/moment: an item of the Sort menu emits select one time', async () => {
    const user = userEvent.setup()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Invoices layout="list" />
      </MomentProvider>,
    )
    await user.click(button('Sort'))
    // The rows have the sort descending. An item with no change emits nothing from the table.
    await user.click(await screen.findByRole('menuitem', { name: /^Date, asc/ }))
    expect(keys()[0]).toBe('INV-100')
    expect(events.filter((e) => e.moment === 'select').map((e) => e.source)).toEqual(['menu'])
  })

  it('data-table/moment: the sort emits select, a column and a long press emit toggle, and the menu opens and closes', async () => {
    const user = userEvent.setup()
    const events: MomentEvent[] = []
    const own = () => events.filter((e) => e.source === 'data-table').map((e) => [e.moment, e.variant].filter(Boolean).join(' '))
    const { unmount } = render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Invoices />
      </MomentProvider>,
    )
    await user.click(button('Date'))
    expect(own()).toEqual(['select'])
    await user.click(button('Columns'))
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Items' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Items' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(own()).toEqual(['select', 'open', 'toggle off', 'toggle on', 'close']))
    unmount()
    events.length = 0
    vi.useFakeTimers()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Invoices layout="list" selectable />
      </MomentProvider>,
    )
    fireEvent.pointerDown(document.querySelector('[data-row="INV-159"]') as HTMLElement, { pointerType: 'touch', isPrimary: true })
    act(() => void vi.advanceTimersByTime(500))
    expect(own()).toEqual(['toggle on'])
  })

  it('data-table/no-direct-feedback: a sort, a selection, and a long press start no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Invoices bulkActions={[{ label: 'Export selected', onSelect: () => undefined }]} />)
    await userEvent.click(screen.getByRole('button', { name: /^Total/ }))
    await userEvent.click(screen.getAllByRole('checkbox')[1] as HTMLElement)
    feedback.expectNone()
  })

  it('the attributes, the class, and the ref of the app arrive at the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Invoices ref={ref} id="invoices" data-testid="table" aria-describedby="note" className="mt-4" />)
    const root = screen.getByTestId('table')
    expect(ref.current).toBe(root)
    expect([root.id, root.getAttribute('aria-describedby'), root.classList.contains('mt-4'), root.dataset.mono]).toEqual(['invoices', 'note', true, 'data-table'])
  })

  it('a column can give the link of a router, and the app can stop the default action of the link', async () => {
    const opened = vi.fn((_: Invoice, event: MouseEvent) => event.preventDefault())
    const link = (row: Invoice) => <a href={`/invoices/${row.id}`} data-router="" />
    render(<Invoices columns={[{ id: 'number', header: 'Invoice', type: 'text', value: (r) => r.id, render: link }]} onRowOpen={opened} />)
    const first = screen.getAllByRole('link')[0] as HTMLElement
    expect([first.getAttribute('href')?.startsWith('/invoices/INV-'), first.dataset.router]).toEqual([true, ''])
    await userEvent.click(first)
    expect(opened).toHaveBeenCalledTimes(1)
  })

  it('data-table/same-view: the address keeps the view, and an unknown part of an address has no effect', () => {
    const view = { search: ' harbor ', status: 'paid', sort: { column: 'date', direction: 'descending' }, page: 2, pageSize: 25, hidden: ['items'] } as const
    const params = dataTableParams(view)
    expect(params.toString()).toBe('q=harbor&status=paid&sort=-date&page=2')
    expect(dataTableView(params)).toEqual({ search: 'harbor', status: 'paid', sort: view.sort, page: 2 })
    expect(dataTableParams({ search: '', status: null, sort: null, page: 1, pageSize: 25, hidden: [] }).toString()).toBe('')
    render(<Invoices defaultView={dataTableView(new URLSearchParams('status=lost&sort=-color&page=99'))} />)
    expect(chip(/All/).getAttribute('aria-pressed')).toBe('true')
    // A page after the last one gives the last one.
    expect(range()).toBe('51-60 of 60')
  })
})
