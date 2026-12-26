// The dashboard of a shop on the web. It has the figures of a period, the sales with their goal and their parts, and the orders to
// send. The sidebar changes the page, Search opens the commands, and an order opens in a side sheet. The shop, the orders, and
// the persons are samples. The screen has layout classes only: each look comes from a component of the package.
import { type ReactNode, useEffect, useState } from 'react'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell, type AppShellGroup, AppShellPageHead, AppShellToggle, changePage } from '@monorithm/react/components/app-shell'
import { Avatar, AvatarButton } from '@monorithm/react/components/avatar'
import { Badge } from '@monorithm/react/components/badge'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { Button } from '@monorithm/react/components/button'
import { Card, CardBody, CardHeader, CardStat } from '@monorithm/react/components/card'
import { Chart, ChartShare } from '@monorithm/react/components/chart'
import { CommandMenu } from '@monorithm/react/components/command-menu'
import { DataTable, type DataTableColumn, type DataTableStatus } from '@monorithm/react/components/data-table'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import { Menu } from '@monorithm/react/components/menu'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Heading, Text, TextLink } from '@monorithm/react/components/text'
import { Timeline } from '@monorithm/react/components/timeline'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { IconBox, IconChart, IconCreate, IconExport, IconSearch, IconSettings, IconStore, IconTag, IconWallet } from '@monorithm/react/icons'

export const title = 'Web: dashboard'
export const group = 'Screens'

const euro = (value: number, digits = 0) => new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
const signed = (value: number, style: 'percent' | 'decimal') => new Intl.NumberFormat('en', { style, signDisplay: 'exceptZero' }).format(value).replace('-', '\u2212')

type Period = '7d' | '30d' | 'qtd'
const periods = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'qtd', label: 'QTD' },
] as const

interface Figures {
  before: string
  salesChange: number
  orders: number
  ordersChange: number
  averageChange: number
  /** The total sales at each date. The dates from `projectedFrom` are a projection. */
  dates: readonly Date[]
  total: readonly number[]
  projectedFrom: number
  goal: number
  /** The sales of each category. Their sum is the total of the last date before the projection. */
  categories: readonly number[]
}
/** Dates with the same number of days between them, from a day of 2026. */
const every = (days: number, month: number, day: number, count: number) => Array.from({ length: count }, (_, i) => new Date(Date.UTC(2026, month, day + i * days)))
const figures: Record<Period, Figures> = {
  '7d': {
    before: 'compared to the 7 days before',
    salesChange: 0.04,
    orders: 20,
    ordersChange: 2,
    averageChange: 0.01,
    dates: every(1, 9, 17, 9),
    total: [520, 1090, 1730, 2310, 2960, 3640, 4310, 4980, 5650],
    projectedFrom: 7,
    goal: 6000,
    categories: [1810, 1120, 730, 650],
  },
  '30d': {
    before: 'compared to the 30 days before',
    salesChange: 0.12,
    orders: 86,
    ordersChange: 8,
    averageChange: -0.03,
    dates: every(3, 9, 2, 10),
    total: [1240, 3160, 5080, 7150, 9320, 11900, 15080, 18420, 20900, 23300],
    projectedFrom: 8,
    goal: 24000,
    categories: [7740, 4790, 3130, 2760],
  },
  qtd: {
    before: 'compared to the quarter before',
    salesChange: 0.09,
    orders: 247,
    ordersChange: 21,
    averageChange: -0.01,
    dates: every(10, 8, 3, 9),
    total: [3100, 11800, 21400, 31700, 41900, 52780, 63000, 73400, 83900],
    projectedFrom: 6,
    goal: 90000,
    categories: [22170, 13720, 8970, 7920],
  },
}
const other = 'Other (5)'
const categories = ['Clothes', 'Beauty', 'Home', other]

type Status = 'paid' | 'processing' | 'sent' | 'pickup' | 'collected' | 'problem'
interface Order {
  number: number
  customer: string
  items: number
  delivery: string
  status: Status
  cents: number
}
const statuses: readonly DataTableStatus[] = [
  { value: 'paid', label: 'Paid', tone: 'info' },
  { value: 'processing', label: 'In processing', tone: 'neutral' },
  { value: 'sent', label: 'Sent', tone: 'success' },
  { value: 'pickup', label: 'Ready for pickup', tone: 'highlight' },
  { value: 'collected', label: 'Collected', tone: 'success' },
  { value: 'problem', label: 'Delivery problem', tone: 'danger' },
]
/** The next step of an order: its action, and the status after it. With no status, the action opens the order. */
/** After the last step, the button of an open order stays, disabled. Thus the user of a keyboard does not lose the focus. */
const steps: Record<Status, { action: string; next?: Status; last?: string }> = {
  paid: { action: 'Start processing', next: 'processing' },
  processing: { action: 'Mark as sent', next: 'sent' },
  sent: { action: 'View order', last: 'Mark as sent' },
  pickup: { action: 'Mark as collected', next: 'collected' },
  collected: { action: 'View order', last: 'Mark as collected' },
  problem: { action: 'View problem' },
}
const firstOrders: readonly Order[] = [
  { number: 1048, customer: 'Sam Rivera', items: 2, delivery: 'Courier', status: 'paid', cents: 48000 },
  { number: 1043, customer: 'Alex Kim', items: 1, delivery: 'Pickup', status: 'pickup', cents: 15000 },
  { number: 1041, customer: 'Robin Lee', items: 2, delivery: 'Courier', status: 'problem', cents: 26000 },
  { number: 1039, customer: 'Jo Martin', items: 3, delivery: 'Courier', status: 'paid', cents: 124050 },
  { number: 1036, customer: 'Kai Morgan', items: 1, delivery: 'Pickup', status: 'paid', cents: 7500 },
  { number: 1034, customer: 'Noa Berg', items: 4, delivery: 'Post', status: 'processing', cents: 31240 },
  { number: 1031, customer: 'Sam Rivera', items: 1, delivery: 'Post', status: 'paid', cents: 3900 },
  { number: 1030, customer: 'Ren Silva', items: 2, delivery: 'Courier', status: 'pickup', cents: 8800 },
  { number: 1028, customer: 'Robin Lee', items: 6, delivery: 'Courier', status: 'processing', cents: 209900 },
  { number: 1027, customer: 'Eli Novak', items: 1, delivery: 'Pickup', status: 'paid', cents: 5600 },
  { number: 1025, customer: 'Jo Martin', items: 2, delivery: 'Post', status: 'paid', cents: 11250 },
  { number: 1022, customer: 'Alex Kim', items: 1, delivery: 'Courier', status: 'problem', cents: 9900 },
]
const itemsText = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`
const labelOf = (status: Status) => statuses.find((s) => s.value === status)!

const icons = { overview: <IconChart />, orders: <IconBox />, products: <IconTag />, payouts: <IconWallet />, posts: <IconCreate />, page: <IconStore />, settings: <IconSettings /> }
const names = { overview: 'Overview', orders: 'Orders', products: 'Products', payouts: 'Payouts', posts: 'Posts', page: 'Shop page', settings: 'Settings' }
type PageId = keyof typeof names
const destination = (value: PageId) => ({ value, label: names[value], icon: icons[value], href: `#${value}` })
const groups: readonly AppShellGroup[] = [
  { label: 'Sell', destinations: [destination('overview'), { ...destination('orders'), count: 12 }, destination('products'), { ...destination('payouts'), tabBar: false }] },
  { label: 'Shop', destinations: [destination('posts'), { ...destination('page'), tabBar: false }, destination('settings')] },
]

export default function WebDashboardScreen() {
  return (
    <ToastProvider>
      <Dashboard />
    </ToastProvider>
  )
}

function Dashboard() {
  const toast = useToast()
  const [page, setPageNow] = useState<PageId>('overview')
  const setPage = (next: PageId) => changePage(() => setPageNow(next))
  const [period, setPeriod] = useState<Period>('30d')
  const [orders, setOrders] = useState(firstOrders)
  const [number, setNumber] = useState(1048)
  const [open, setOpen] = useState(false)
  const order = orders.find((o) => o.number === number)!
  const { action, next, last } = steps[order.status]

  // A page opens at its top. In an app, the router does this. The App shell keeps the focus.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])

  const show = (next: number) => {
    setNumber(next)
    setOpen(true)
  }
  const change = (id: number, status: Status) => setOrders((all) => all.map((o) => (o.number === id ? { ...o, status } : o)))
  /** Does the next step of an order. The user can undo it. */
  const step = (o: Order) => {
    const { next } = steps[o.status]
    if (!next) return show(o.number)
    change(o.number, next)
    toast.add({ tone: 'success', title: `Order #${o.number}: ${labelOf(next).label.toLowerCase()}`, action: { label: 'Undo', onClick: () => change(o.number, o.status) } })
  }
  const download = () => toast.add({ tone: 'success', title: 'The export is ready', text: 'orders-2026-10.csv' })

  const table = (rows: readonly Order[], view: 'short' | 'full') => (
    <DataTable
      label={view === 'short' ? 'Orders to send' : 'Orders'}
      title={
        view === 'short' ? (
          <span className="flex items-center gap-(--mono-space-2-5)">
            <Heading level={2} variant="body-strong">
              Orders to send
            </Heading>
            <Badge>12</Badge>
          </span>
        ) : undefined
      }
      toolbar={
        view === 'short' ? (
          <TextLink
            standalone
            color="secondary"
            variant="small"
            href="#orders"
            onClick={(event) => {
              event.preventDefault()
              setPage('orders')
            }}
          >
            View all
          </TextLink>
        ) : undefined
      }
      rows={rows}
      rowId={(o) => String(o.number)}
      rowName={(o) => `order ${o.number}`}
      maxHeight="none"
      footer={view === 'full'}
      filterable={view === 'full'}
      searchable={view === 'full'}
      searchPlaceholder="Customer or number"
      columns={columnsOf(step, view === 'full')}
      onRowOpen={(o, event) => {
        event.preventDefault()
        show(o.number)
      }}
      empty={{ title: 'Your orders show here' }}
    />
  )

  return (
    <AppShell
      label="Main"
      groups={groups}
      current={page}
      onSelect={(value, event) => {
        event.preventDefault()
        setPage(value as PageId)
      }}
      header={
        <AppBar
          start={<AppShellToggle />}
          brand={
            <>
              <Avatar decorative kind="organization" size="xs" name="Sample shop" />
              {/* On a phone, the breadcrumb gets the space of the name. */}
              <Text inline strong lines={1} className="max-mono-tablet:hidden">
                Sample shop
              </Text>
            </>
          }
          end={
            <>
              <CommandMenu
                trigger={<IconButton variant="round" label="Search" icon={<IconSearch />} />}
                groups={[
                  { label: 'Pages', commands: (Object.keys(names) as PageId[]).map((id) => ({ id, label: names[id], icon: icons[id], onSelect: () => setPage(id) })) },
                  { label: 'Orders', commands: orders.slice(0, 5).map((o) => ({ id: `order-${o.number}`, label: `Order #${o.number}`, detail: o.customer, icon: <IconBox />, onSelect: () => show(o.number) })) },
                  { label: 'Actions', commands: [{ id: 'export', label: 'Export the orders', icon: <IconExport />, onSelect: download }] },
                ]}
              />
              <Menu
                label="Account of Alex Kim"
                trigger={<AvatarButton name="Alex Kim" />}
                items={[
                  { label: 'Settings', icon: <IconSettings />, onSelect: () => setPage('settings') },
                  { label: 'Shop page', icon: <IconStore />, onSelect: () => setPage('page') },
                ]}
              />
            </>
          }
        >
          <Breadcrumb items={[{ label: 'Sales', href: '#overview', onClick: (event) => { event.preventDefault(); setPage('overview') } }, { label: names[page] }]} />
        </AppBar>
      }
    >
      {page === 'overview' ? (
        <Overview period={period} onPeriodChange={setPeriod} onExport={download}>
          {table(orders.slice(0, 3), 'short')}
        </Overview>
      ) : page === 'orders' ? (
        <div className="flex flex-col gap-(--mono-space-4)">
          <AppShellPageHead
            title="Orders"
            text="The orders that wait for your next step."
            actions={
              <Button variant="outline" startIcon={<IconExport />} onClick={download}>
                Export
              </Button>
            }
          />
          {table(orders, 'full')}
        </div>
      ) : (
        <div className="flex flex-col gap-(--mono-space-4)">
          <AppShellPageHead title={names[page]} />
          <EmptyState title="Nothing here" text="This sample has two pages: Overview and Orders." action={{ label: 'Go to Overview', onClick: () => setPage('overview') }} />
        </div>
      )}
      <BottomSheet
        title={`Order #${order.number}`}
        open={open}
        onOpenChange={setOpen}
        footer={
          next || last ? (
            <Button variant="primary" block disabled={!next} disabledReason={`The order is ${labelOf(order.status).label.toLowerCase()}`} onClick={() => step(order)}>
              {last ?? action}
            </Button>
          ) : undefined
        }
      >
        <OrderDetails order={order} />
      </BottomSheet>
    </AppShell>
  )
}

/** The columns. The user cannot sort the short table: it shows the first three orders. */
const columnsOf = (step: (order: Order) => void, sortable: boolean): DataTableColumn<Order>[] => [
  { id: 'number', header: 'Order', type: 'text', code: true, value: (o) => `#${o.number}`, href: (o) => `#order-${o.number}` },
  { id: 'customer', header: 'Customer', type: 'text', value: (o) => o.customer, cell: (o) => <IdentityLine name={o.customer} /> },
  { id: 'items', header: 'Items', type: 'text', value: (o) => itemsText(o.items), searchable: false },
  { id: 'delivery', header: 'Delivery', type: 'text', value: (o) => o.delivery, searchable: false },
  { id: 'status', header: 'Status', type: 'status', value: (o) => o.status, statuses },
  { id: 'total', header: 'Total', type: 'amount', value: (o) => ({ minor: o.cents, currency: 'EUR' }), sortable },
  {
    id: 'action',
    header: 'Next step',
    hideHeader: true,
    type: 'custom',
    align: 'end',
    // In the list layout of a phone, the row opens the order, and the sheet has the same action.
    place: 'none',
    // The column becomes wider with the text size of the user.
    width: '10rem',
    cell: (o) => (
      <Button variant="outline" size="sm" onClick={() => step(o)}>
        {steps[o.status].action}
      </Button>
    ),
  },
]

interface OverviewProps {
  period: Period
  onPeriodChange: (period: Period) => void
  onExport: () => void
  /** The table of the orders. */
  children: ReactNode
}

function Overview({ period, onPeriodChange, onExport, children }: OverviewProps) {
  const now = figures[period]
  const sales = now.total[now.projectedFrom - 1]!
  const change = (value: number, style: 'percent' | 'decimal') => ({
    change: (
      <Text inline strong numeric color={value < 0 ? 'danger' : value > 0 ? 'success' : 'muted'}>
        {signed(value, style)}
      </Text>
    ),
    period: now.before,
  })
  const payday = (
    <Text inline strong>
      30 Oct
    </Text>
  )
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
  return (
    <div className="flex flex-col gap-(--mono-space-4)">
      <AppShellPageHead
        title="Overview"
        text="Sales in this period, the orders to send, and the next payout."
        actions={
          <>
            <SegmentedControl label="Period" segments={periods} value={period} onValueChange={(value) => onPeriodChange(value as Period)} />
            <Button variant="outline" startIcon={<IconExport />} onClick={onExport}>
              Export
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,--spacing(50)),1fr))] gap-(--mono-space-4)">
        <Card variant="stat">
          <CardStat level={2} label="Total sales" value={euro(sales)} {...change(now.salesChange, 'percent')} />
        </Card>
        <Card variant="stat">
          <CardStat level={2} label="Orders" value={now.orders} {...change(now.ordersChange, 'decimal')} />
        </Card>
        <Card variant="stat">
          <CardStat level={2} label="Average order" value={euro(sales / now.orders)} {...change(now.averageChange, 'percent')} />
        </Card>
        <Card variant="stat">
          <CardStat level={2} label="Next payout" value={euro(3240)} change={payday} period="after the hold period" />
        </Card>
      </div>
      <div className="flex flex-wrap gap-(--mono-space-4)">
        <Chart
          className="flex-[2_1_--spacing(120)]"
          variant="area"
          title="Cumulative sales"
          summary={`${euro(sales)} until ${day.format(now.dates[now.projectedFrom - 1])}. The projection for ${day.format(now.dates.at(-1))} is ${euro(now.total.at(-1)!)}. The goal is ${euro(now.goal)}.`}
          locale="en-GB"
          timeZone="UTC"
          categories={now.dates}
          categoryLabel="Date"
          series={[{ label: 'Sales', values: now.total }]}
          projectedFrom={now.projectedFrom}
          goal={{ label: 'Goal', value: now.goal }}
          valueLabel="Sales (EUR)"
          numberFormat={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
        />
        <Card className="flex-[1_1_--spacing(75)]">
          <CardHeader level={2} title="Sales by category" />
          <CardBody className="flex flex-col gap-(--mono-space-4)">
            <span className="flex flex-wrap items-baseline gap-(--mono-space-2)">
              <Text inline numeric variant="title-2">
                {euro(sales)}
              </Text>
              <Text inline variant="small" color="muted">
                in 8 categories
              </Text>
            </span>
            <ChartShare
              label="Sales by category"
              locale="en-GB"
              numberFormat={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
              parts={categories.map((label, i) => ({ label, value: now.categories[i]! }))}
              messages={{ other }}
            />
          </CardBody>
        </Card>
      </div>
      {children}
    </div>
  )
}

function OrderDetails({ order }: { order: Order }) {
  const status = labelOf(order.status)
  const done = order.status === 'sent' || order.status === 'collected'
  return (
    <div className="flex flex-col gap-(--mono-space-6)">
      <div className="flex items-center justify-between gap-(--mono-space-3)">
        <IdentityLine variant="stacked" name={order.customer} handle={order.delivery} />
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <KeyValueList
        items={[
          { label: 'Items', value: order.items, numeric: true },
          { label: 'Delivery', value: order.delivery },
          { label: 'Total', value: euro(order.cents / 100, 2), numeric: true, strong: true },
        ]}
      />
      <Timeline
        label="Status of the order"
        current={done ? 2 : 1}
        steps={[
          { label: 'Paid', date: '23 Oct, 09:14' },
          { label: order.delivery === 'Pickup' ? 'Collected' : 'Sent', date: done ? '23 Oct, 11:02' : 'Before 26 Oct' },
          { label: 'Complete', date: 'Expected 28 Oct' },
        ]}
      />
    </div>
  )
}
