// The page of the Data table: the full table, the tablet and the list layouts, the states, and a table with only a few parts.
import { useState } from 'react'
import { IconBox, IconExport } from '@monorithm/react/icons'
import { Button } from '@monorithm/react/components/button'
import { type DataTableAmount, DataTable, type DataTableColumn, type DataTableProps } from '@monorithm/react/components/data-table'
import { Text } from '@monorithm/react/components/text'
import { Section } from '../section'

export const title = 'Data table'
export const group = 'Display'

interface Invoice {
  id: string
  client: string
  day: string
  status: string
  items: number
  total: DataTableAmount | null
}

const clients = ['Harbor Office', 'Caf\u00e9 Central', 'Green Field School', 'River Clinic', 'North Library', 'Garden Studio', 'City Museum', 'Lake Hotel']
const statuses = ['paid', 'sent', 'open', 'late', 'draft']

const invoices: Invoice[] = Array.from({ length: 128 }, (_, i) => ({
  id: `INV-${1128 - i}`,
  client: clients[(i * 5) % clients.length] as string,
  day: `2026-${String(10 - Math.floor(i / 28)).padStart(2, '0')}-${String(28 - (i % 28)).padStart(2, '0')}`,
  status: statuses[(i * 7) % 5] as string,
  items: ((i * 3) % 9) + 1,
  total: i % 17 === 4 ? null : { minor: ((i * 7919) % 90000) + 1250, currency: 'EUR' },
}))

const columns: DataTableColumn<Invoice>[] = [
  { id: 'id', header: 'Invoice', type: 'text', value: (r) => r.id, href: (r) => `#data-table/${r.id}` },
  { id: 'client', header: 'Client', type: 'text', value: (r) => r.client },
  { id: 'day', header: 'Date', type: 'date', value: (r) => r.day, sortable: true, optional: true },
  {
    id: 'status',
    header: 'Status',
    type: 'status',
    value: (r) => r.status,
    statuses: [
      { value: 'paid', label: 'Paid', tone: 'success' },
      { value: 'sent', label: 'Sent', tone: 'highlight' },
      { value: 'open', label: 'Open', tone: 'info' },
      { value: 'late', label: 'Payment is late', filter: 'Late', tone: 'warning' },
      { value: 'draft', label: 'Draft', variant: 'outline', filter: false },
    ],
  },
  { id: 'items', header: 'Items', type: 'number', value: (r) => r.items, optional: true },
  { id: 'total', header: 'Total', type: 'amount', value: (r) => r.total, sortable: true },
]

/** In the tablet layout, the date goes below the invoice, and the number of items has no place. */
const tablet = columns.map((c): DataTableColumn<Invoice> => (c.id === 'day' ? { ...c, place: { tablet: 'below' } } : c.id === 'items' ? { ...c, place: { tablet: 'none' } } : c))

/** Two years, a credit, and names with other letters: search for "lodz" or "sorby". */
const credits: Invoice[] = [
  ['Caf\u00e9 Central', '2026-10-28', 124000],
  ['\u0141\u00f3d\u017a Textile School', '2026-10-05', -8950],
  ['S\u00f8rby Studio', '2026-01-02', 32000],
  ['North Library', '2025-12-30', 45750],
  ['Garden Studio', '2025-10-28', -2100],
].map(([client, day, minor], i) => ({ id: `INV-${1128 - i}`, client: String(client), day: String(day), status: statuses[i] as string, items: i + 1, total: { minor: Number(minor), currency: 'EUR' } }))

const base = {
  label: 'Invoices',
  rows: invoices,
  rowId: (r) => r.id,
  columns,
  empty: { title: 'Your invoices show here', text: 'Make the first invoice for a client.', icon: <IconBox />, action: { label: 'Make an invoice', onClick: () => {} } },
  defaultView: { sort: { column: 'day', direction: 'descending' } },
  searchPlaceholder: 'Client or number',
  messages: { search: 'Search invoices' },
  topInset: 'var(--playground-top,0px)',
} satisfies DataTableProps<Invoice>

const actions = {
  // The bar shows the actions that fit. The others are in its menu, for example on a phone.
  bulkActions: [
    { label: 'Export selected', icon: <IconExport />, onSelect: () => {} },
    { label: 'Change the status', onSelect: () => {} },
    { label: 'Delete', destructive: true, onSelect: () => {} },
  ],
  rowActions: (r: Invoice) => ({
    items: [
      { label: 'Duplicate', onSelect: () => {} },
      { label: 'Share link', onSelect: () => {} },
    ],
    destructive: { label: `Delete ${r.id}`, onSelect: () => {} },
  }),
}

/** The app keeps the keys of the selected rows. With no actions, `selectable` turns the selection on. */
function Selection() {
  const [selected, setSelected] = useState<readonly string[]>(['INV-1127'])
  return (
    <div className="flex flex-col gap-(--mono-space-3)">
      <DataTable {...base} label="Invoices to send" rows={invoices.slice(0, 5)} searchable={false} filterable={false} selectable selected={selected} onSelectedChange={setSelected} />
      <Text variant="small" color="secondary">
        The app has these invoices: {selected.length === 0 ? 'none' : selected.join(', ')}
      </Text>
    </div>
  )
}

function Failing() {
  const [state, setState] = useState<'ready' | 'loading' | 'error'>('error')
  return (
    <DataTable
      {...base}
      label="Invoices, error"
      state={state}
      onRetry={() => {
        setState('loading')
        setTimeout(() => setState('ready'), 1200)
      }}
    />
  )
}

export default function DataTablePage() {
  return (
    <>
      <div className="mb-(--mono-space-8)">
        <DataTable
          {...base}
          {...actions}
          storageKey="playground"
          toolbar={
            <Button startIcon={<IconExport />} onClick={() => {}}>
              Export
            </Button>
          }
        />
      </div>
      <Section title="The app keeps the selection" column>
        <Selection />
      </Section>
      <Section title="The tablet layout" column>
        <DataTable {...base} {...actions} label="Invoices, tablet layout" layout="tablet" columns={tablet} rows={credits} defaultView={{ ...base.defaultView, search: 'o' }} />
      </Section>
      <Section title="The list layout" column>
        <DataTable {...base} {...actions} label="Invoices, list layout" layout="list" />
      </Section>
      <Section title="With a title and one page">
        <DataTable label="Recent invoices" title="Recent invoices" rows={invoices.slice(0, 4)} rowId={(r) => r.id} columns={columns.map((c) => ({ ...c, optional: false }))} searchable={false} empty={base.empty} />
      </Section>
      <Section title="Loading">
        <DataTable {...base} label="Invoices, loading" rows={[]} state="loading" />
      </Section>
      <Section title="Empty">
        <DataTable {...base} label="Invoices, empty" rows={[]} />
      </Section>
      <Section title="No result">
        <DataTable {...base} label="Invoices, no result" defaultView={{ search: 'zebra' }} />
      </Section>
      <Section title="Error">
        <Failing />
      </Section>
    </>
  )
}
