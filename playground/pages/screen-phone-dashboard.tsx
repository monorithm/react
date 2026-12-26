// The dashboard of a phone shop: the figures of a period, and the orders to send. The switcher changes the shop, the tab
// bar changes the page, and a row opens its order. The shops, the orders, and the persons are samples. The screen has
// layout classes only: each look comes from a component of the package.
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { AppBar, AppBarSwitcher } from '@monorithm/react/components/app-bar'
import { AppShell, changePage } from '@monorithm/react/components/app-shell'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge, type BadgeTone } from '@monorithm/react/components/badge'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { Card, CardStat } from '@monorithm/react/components/card'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import { List, ListRow } from '@monorithm/react/components/list-row'
import { NotificationBell, type NotificationListGroup } from '@monorithm/react/components/notification-list'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Heading, Text, TextLink } from '@monorithm/react/components/text'
import { Timeline } from '@monorithm/react/components/timeline'
import { IconBox, IconExplore, IconHome, IconPlus, IconUser, IconWallet } from '@monorithm/react/icons'
import { formatRecentTime } from '@monorithm/react/lib/recent-time'

export const title = 'Phone: dashboard'
export const group = 'Screens'

const euro = (value: number, digits = 0) => new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
const signed = (value: number, style: 'percent' | 'decimal') => new Intl.NumberFormat('en', { style, signDisplay: 'exceptZero' }).format(value).replace('-', '\u2212')

type Period = '7d' | '30d' | 'qtd'
const periods = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'qtd', label: 'QTD' },
] as const
const periodText: Record<Period, string> = { '7d': 'in 7 days', '30d': 'in 30 days', qtd: 'this quarter' }

interface Figures {
  sales: number
  salesChange: number
  orders: number
  ordersChange: number
  averageChange: number
}
interface Shop {
  name: string
  payout: number
  figures: Record<Period, Figures>
}
const shops: readonly [Shop, Shop] = [
  {
    name: 'Sample shop',
    payout: 3240,
    figures: {
      '7d': { sales: 4310, salesChange: 0.04, orders: 20, ordersChange: 2, averageChange: 0.01 },
      '30d': { sales: 18420, salesChange: 0.12, orders: 86, ordersChange: 8, averageChange: -0.03 },
      qtd: { sales: 52780, salesChange: 0.09, orders: 247, ordersChange: 21, averageChange: -0.01 },
    },
  },
  {
    name: 'Second shop',
    payout: 910,
    figures: {
      '7d': { sales: 1180, salesChange: -0.06, orders: 9, ordersChange: -1, averageChange: 0.02 },
      '30d': { sales: 5230, salesChange: 0.03, orders: 41, ordersChange: 3, averageChange: 0 },
      qtd: { sales: 14960, salesChange: 0.05, orders: 118, ordersChange: 7, averageChange: -0.02 },
    },
  },
]

interface Order {
  number: number
  customer: string
  items: number
  total: number
  status: string
  signal: BadgeTone
  delivery: string
}
const orders: readonly Order[] = [
  { number: 1048, customer: 'Sam Rivera', items: 2, total: 480, status: 'Paid', signal: 'info', delivery: 'Courier' },
  { number: 1043, customer: 'Alex Kim', items: 1, total: 150, status: 'Ready for pickup', signal: 'highlight', delivery: 'Pickup' },
  { number: 1041, customer: 'Robin Lee', items: 2, total: 260, status: 'Delivery problem', signal: 'danger', delivery: 'Courier' },
  { number: 1039, customer: 'Jo Martin', items: 3, total: 1240.5, status: 'Paid', signal: 'info', delivery: 'Courier' },
  { number: 1036, customer: 'Kai Morgan', items: 1, total: 75, status: 'Paid', signal: 'info', delivery: 'Pickup' },
]
const itemsText = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`

/** The sample has a fixed time. */
const at = (dateTime: string) => ({ dateTime, time: formatRecentTime(dateTime, { locale: 'en', timeZone: 'UTC', now: Date.parse('2026-10-26T10:30Z') }) })
const firstNotifications: readonly NotificationListGroup[] = [
  {
    label: 'Today',
    items: [
      { id: 'n3', title: 'Order #1048 is paid', text: 'Send it before 28 October.', ...at('2026-10-26T10:24Z'), unread: true, icon: <IconBox /> },
      { id: 'n2', title: 'Order #1041 has a delivery problem', text: 'The courier did not find the address.', ...at('2026-10-26T09:50Z'), unread: true, tone: 'danger', icon: <IconBox /> },
      { id: 'n1', title: 'The next payout is on 30 October', ...at('2026-10-26T08:12Z'), unread: true, icon: <IconWallet /> },
    ],
  },
]

const destinations = [
  { value: 'home', label: 'Discover', icon: <IconHome />, href: '#home' },
  { value: 'explore', label: 'Explore', icon: <IconExplore />, href: '#explore' },
  { value: 'create', label: 'Create', icon: <IconPlus />, href: '#create' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders', count: 12 },
  { value: 'me', label: 'My page', icon: <IconUser />, href: '#me' },
]

export default function PhoneDashboardScreen() {
  const [page, setPage] = useState('me')
  const [shop, setShop] = useState(shops[0])
  const [period, setPeriod] = useState<Period>('30d')
  const [open, setOpen] = useState<Order>()
  const [sent, setSent] = useState<readonly number[]>([])
  const bar = useRef<HTMLElement>(null)
  const last = useRef<number>(undefined)

  // A screen opens at its top. The focus of an order goes to Back. After Back, it goes to the row of the order, and the row shows.
  // After a change of the page, the App shell keeps the focus.
  useEffect(() => {
    window.scrollTo(0, 0)
    if (open) bar.current?.querySelector('button')?.focus()
    else if (last.current) document.getElementById(`order-${last.current}`)?.focus()
    last.current = open?.number
  }, [open, page])

  // The sample has no pages behind its links.
  const go = (next: string, event?: MouseEvent) => {
    event?.preventDefault()
    changePage(() => setPage(next))
  }
  const show = (order?: Order) => changePage(() => setOpen(order))
  const rows = (list: readonly Order[]) =>
    list.map((order) => (
      <ListRow
        key={order.number}
        id={`order-${order.number}`}
        href={`#order-${order.number}`}
        onClick={(event) => {
          event.preventDefault()
          show(order)
        }}
        start={<Avatar decorative name={order.customer} />}
        title={order.customer}
        text={`#${order.number} \u00b7 ${itemsText(order.items)}`}
        code
        value={euro(order.total, 2)}
        badge={<Status order={order} sent={sent.includes(order.number)} />}
      />
    ))

  const shell = { label: 'Main', groups: [{ destinations }], primary: 'create', current: page, onSelect: go, width: 'full' } as const
  if (open) {
    return (
      <AppShell
        {...shell}
        detail
        header={<AppBar ref={bar} variant="detail" title={`Order #${open.number}`} backLabel={page === 'orders' ? 'Back to Orders' : 'Back to Overview'} onBack={() => show(undefined)} />}
      >
        <OrderPage order={open} sent={sent.includes(open.number)} onSend={() => setSent([...sent, open.number])} />
      </AppShell>
    )
  }
  return (
    <AppShell {...shell} header={<AppBar variant="account" switcher={<ShopSwitcher shop={shop} onShopChange={setShop} />} end={<Notifications />} />}>
      {page === 'me' ? (
        <Overview shop={shop} period={period} onPeriodChange={setPeriod} rows={rows(orders.slice(0, 3))} onViewAll={(event) => go('orders', event)} />
      ) : page === 'orders' ? (
        <Page title="Orders">
          <List label="Orders" className="-mx-(--mono-space-4)">
            {rows(orders)}
          </List>
        </Page>
      ) : (
        <Page title={destinations.find((d) => d.value === page)?.label}>
          <EmptyState title="Nothing here" text="This sample has two pages: My page and Orders." action={{ label: 'Go to My page', onClick: () => go('me') }} />
        </Page>
      )}
    </AppShell>
  )
}

/** The content of a page: the margins of a phone, and the main heading. */
function Page({ title: name, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-(--mono-space-4) px-(--mono-space-4) pt-(--mono-space-1) pb-(--mono-space-6)">
      <Heading level={1}>{name}</Heading>
      {children}
    </div>
  )
}

interface OverviewProps {
  shop: Shop
  period: Period
  onPeriodChange: (period: Period) => void
  rows: ReactNode
  onViewAll: (event: MouseEvent) => void
}

function Overview({ shop, period, onPeriodChange, rows, onViewAll }: OverviewProps) {
  const figures = shop.figures[period]
  const change = (value: number, style: 'percent' | 'decimal') => ({
    change: (
      <Text inline strong numeric color={value < 0 ? 'danger' : value > 0 ? 'success' : 'muted'}>
        {signed(value, style)}
      </Text>
    ),
    period: periodText[period],
  })
  return (
    <Page title="Overview">
      <SegmentedControl block label="Period" segments={periods} value={period} onValueChange={(value) => onPeriodChange(value as Period)} />
      {/* Two columns, or one column with a large text of the user (card/large-text). */}
      <div className="@container">
        <div className="grid gap-(--mono-space-3) @3xs:grid-cols-2">
          <Card variant="stat">
            <CardStat level={2} label="Sales" value={euro(figures.sales)} {...change(figures.salesChange, 'percent')} />
          </Card>
          <Card variant="stat">
            <CardStat level={2} label="Orders" value={figures.orders} {...change(figures.ordersChange, 'decimal')} />
          </Card>
          <Card variant="stat">
            <CardStat level={2} label="Average order" value={euro(figures.sales / figures.orders)} {...change(figures.averageChange, 'percent')} />
          </Card>
          <Card variant="stat">
            <CardStat level={2} label="Next payout" value={euro(shop.payout)} period="On 30 Oct" />
          </Card>
        </div>
      </div>
      {/* The rows go to the two edges of the window. */}
      <section aria-labelledby="orders-title" className="-mx-(--mono-space-4) flex flex-col gap-(--mono-space-1)">
        <div className="flex items-center justify-between px-(--mono-space-4) py-(--mono-space-1)">
          <Heading level={2} id="orders-title">
            Orders to send
          </Heading>
          <TextLink standalone href="#orders" onClick={onViewAll}>
            View all
          </TextLink>
        </div>
        <List aria-labelledby="orders-title">{rows}</List>
      </section>
    </Page>
  )
}

function ShopSwitcher({ shop, onShopChange }: { shop: Shop; onShopChange: (shop: Shop) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <BottomSheet
      title="Switch shop"
      open={open}
      onOpenChange={setOpen}
      trigger={<AppBarSwitcher name={shop.name} switchLabel={(name) => `Switch shop, current shop ${name}`} />}
    >
      <List label="Shops" className="-mx-(--mono-space-4)">
        {shops.map((item) => (
          <ListRow
            key={item.name}
            start={<Avatar decorative kind="organization" name={item.name} />}
            title={item.name}
            badge={item === shop ? <Badge tone="info">Current</Badge> : null}
            aria-current={item === shop || undefined}
            onClick={() => {
              onShopChange(item)
              setOpen(false)
            }}
          />
        ))}
      </List>
    </BottomSheet>
  )
}

function Notifications() {
  const [groups, setGroups] = useState(firstNotifications)
  const read = (id?: string) =>
    setGroups((all) => all.map((part) => ({ ...part, items: part.items.map((item) => (id === undefined || item.id === id ? { ...item, unread: false } : item)) })))
  return <NotificationBell groups={groups} onItemOpen={(item) => read(item.id)} onMarkAllRead={() => read()} />
}

const Status = ({ order, sent }: { order: Order; sent: boolean }) => (sent ? <Badge tone="success">Sent</Badge> : <Badge tone={order.signal}>{order.status}</Badge>)

function OrderPage({ order, sent, onSend }: { order: Order; sent: boolean; onSend: () => void }) {
  return (
    <div className="flex flex-col gap-(--mono-space-6) px-(--mono-space-4) pt-(--mono-space-4) pb-(--mono-space-6)">
      {/* With a large text of the user, the status goes below the name. */}
      <div className="flex flex-wrap items-center gap-(--mono-space-3)">
        <Avatar decorative name={order.customer} />
        <div className="flex-1">
          <Heading level={2}>{order.customer}</Heading>
        </div>
        <Status order={order} sent={sent} />
      </div>
      <KeyValueList
        items={[
          { label: 'Items', value: order.items, numeric: true },
          { label: 'Delivery', value: order.delivery },
          { label: 'Total', value: euro(order.total, 2), numeric: true, strong: true },
        ]}
      />
      <Timeline
        label="Status of the order"
        current={sent ? 2 : 1}
        steps={[
          { label: 'Paid', date: '26 Oct, 09:14' },
          { label: 'Sent', date: sent ? '26 Oct, 11:02' : 'Before 28 Oct' },
          { label: 'Delivered', date: 'Expected 29 Oct' },
        ]}
      />
      <Button variant="primary" size="lg" block disabled={sent} disabledReason="The order is sent" onClick={onSend}>
        Mark as sent
      </Button>
    </div>
  )
}
