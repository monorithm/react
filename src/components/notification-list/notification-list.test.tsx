// The tests of the Notification list and its bell. Each name starts with the id of a clause of the contract. The browser
// test (test/browser/notification-list.browser.test.tsx) measures the clauses that jsdom cannot compute.
import fs from 'node:fs'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, createRef, StrictMode, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { AnnouncerProvider } from '@monorithm/react/contexts/announcer-context'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { media } from '@monorithm/react/hooks/use-media-query'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Tooltip } from '../tooltip/tooltip'
import { NotificationBell, type NotificationBellProps, NotificationList, type NotificationListGroup, type NotificationListItem, type NotificationListProps } from '.'

const contract = loadContract('notification-list')
const clause = (id: string) => contract.clauses.find((c) => c.id === `notification-list/${id}`) as Clause & { classes?: string[] }

/** An id is new in each test: the live regions of one page tell an id one time. */
let next = 0
const item = (props: Partial<NotificationListItem> = {}): NotificationListItem => {
  next += 1
  return { id: `n${next}`, title: `Title ${next}`, time: '10:24', dateTime: `2026-11-15T10:24:${String(next % 60).padStart(2, '0')}Z`, unread: true, ...props }
}
const today = (...items: NotificationListItem[]): NotificationListGroup[] => [{ label: 'Today', items }]

const report = { id: 'report', title: 'The report is ready', text: 'The file has 12 pages', time: '10:24', dateTime: '2026-11-15T10:24Z', unread: true } as const
const shared = { id: 'shared', title: 'A person shared a list with you', time: '09:50', dateTime: '2026-11-15T09:50Z', unread: true, href: '#list' } as const
const device = { id: 'device', title: 'You signed in on a new device', time: '12 Nov', dateTime: '2026-11-12T07:45Z' } as const
const sample: NotificationListGroup[] = [
  { label: 'Today', items: [report, shared] },
  { label: 'Earlier', items: [device] },
]

const Bell = (props: Partial<NotificationBellProps>) => <NotificationBell groups={sample} onItemOpen={() => undefined} onMarkAllRead={() => undefined} {...props} />
const List = (props: Partial<NotificationListProps>) => <NotificationList groups={sample} onItemOpen={() => undefined} onMarkAllRead={() => undefined} {...props} />

const bell = () => screen.getByRole('button', { name: /^Notifications/ })
const dialog = () => screen.queryByRole('dialog')
const row = (name: RegExp) => [...document.querySelectorAll<HTMLElement>('[data-part="item"]')].find((element) => name.test(element.textContent ?? '')) as HTMLElement
const count = () => document.querySelector<HTMLElement>('[data-variant="count"] [data-count]')?.dataset.count ?? null
const spoken = () => [...document.querySelectorAll('[data-part="announcer"][aria-live="polite"]')].map((region) => region.textContent).filter(Boolean)
const recorder = () => {
  const events: MomentEvent[] = []
  return { events, of: (source: string) => events.filter((e) => e.source === source).map((e) => e.moment), onMoment: (e: MomentEvent) => void events.push(e) }
}

/** The width of the window. The result changes it. */
function setWindow(first: 'small' | 'large') {
  let small = first === 'small'
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return small && query === media.belowTablet
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }))
  return (width: 'small' | 'large') =>
    act(() => {
      small = width === 'small'
      for (const fn of [...listeners]) fn()
    })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

describe('NotificationList and NotificationBell', () => {
  it('the tests cover each clause of the contract that is not a SHOULD clause', () => {
    const files = ['src/components/notification-list/notification-list.test.tsx', 'test/browser/notification-list.browser.test.tsx', 'src/lib/recent-time.test.ts']
    const names = files.flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(/\bit\('(notification-list\/[^']+)'/g)].map((match) => match[1]))
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !names.some((name) => new RegExp(`${c.id}(?![a-z-])`).test(name ?? '')))
    expect(missing.map((c) => c.id)).toEqual([])
  })

  it('notification-list/role: axe finds no violation in the list, and in the bell when it is closed and open', async () => {
    const { baseElement } = render(
      <main>
        <List headingLevel={1} />
        <Bell seeAll={{ href: '#all' }} messages={{ title: 'Notifications of the project' }} />
      </main>,
    )
    expect(await violations(baseElement)).toEqual([])
    await userEvent.click(bell())
    expect(await violations(baseElement)).toEqual([])
  })

  it('notification-list/role: the bell opens a dialog, a group is a list with a name, and a notification is a link or a button', async () => {
    render(<Bell />)
    expect(bell().getAttribute('aria-haspopup')).toBe('dialog')
    expect(bell().getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(bell())
    expect(bell().getAttribute('aria-expanded')).toBe('true')
    const surface = within(screen.getByRole('dialog', { name: 'Notifications' }))
    expect(surface.getAllByRole('list').map((list) => within(list).getAllByRole('listitem').length)).toEqual([2, 1])
    expect(surface.getByRole('list', { name: 'Today' })).toBeTruthy()
    expect(surface.getByRole('list', { name: 'Earlier' })).toBeTruthy()
    expect(surface.getByRole('button', { name: /report/ })).toBeTruthy()
    expect(surface.getByRole('link', { name: /shared/ }).getAttribute('href')).toBe('#list')
    // Assistive technology reads the title one time.
    expect(surface.getAllByRole('heading').map((h) => [h.tagName, h.textContent])).toEqual([['H2', 'Notifications'], ['H3', 'Today'], ['H3', 'Earlier']])
  })

  it('notification-list/role: on a page, the list is a region, and the groups have the next heading level', () => {
    render(<List headingLevel={1} />)
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeTruthy()
    expect(screen.getAllByRole('heading').map((h) => h.tagName)).toEqual(['H1', 'H2', 'H2'])
  })

  it('the attributes and the ref: the section of the list, and the button of the bell', async () => {
    const list = createRef<HTMLElement>()
    const button = createRef<HTMLButtonElement>()
    // JSX lets each component take data-*.
    const attributes = { id: 'own', 'aria-describedby': 'note', 'data-testid': 'own' }
    const { unmount } = render(<List ref={list} className="mine" {...attributes} />)
    expect(list.current?.tagName).toBe('SECTION')
    expect(list.current).toBe(screen.getByTestId('own'))
    expect([list.current?.id, list.current?.getAttribute('aria-describedby'), list.current?.classList.contains('mine')]).toEqual(['own', 'note', true])
    unmount()
    const { unmount: removeBell } = render(<Bell ref={button} className="mine" {...attributes} />)
    expect(button.current).toBe(bell())
    expect([bell().id, bell().getAttribute('aria-describedby'), bell().dataset.testid]).toEqual(['own', 'note', 'own'])
    expect(bell().classList.contains('mine')).toBe(true)
    await userEvent.click(bell())
    expect(dialog()).toBeTruthy()
    expect(button.current).toBe(bell())
    removeBell()
    expect(button.current).toBeNull()
  })

  it('the bell can be the trigger of a tooltip, and it opens its list', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('hover'), addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    render(
      <Tooltip label="What is new">
        <Bell />
      </Tooltip>,
    )
    await user.tab()
    expect(await screen.findByText('What is new')).toBeTruthy()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('dialog', { name: 'Notifications' })).toBeTruthy()
  })

  it('notification-list/bell-name: the name tells the full number', () => {
    const { rerender } = render(<Bell unreadCount={12} />)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 12 unread')
    rerender(<Bell />)
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 2 unread')
    rerender(<Bell groups={today(device)} />)
    expect(bell().getAttribute('aria-label')).toBe('Notifications')
  })

  it('notification-list/count: the count stops at 9+, and there is no count for zero', () => {
    const { rerender } = render(<Bell />)
    expect(count()).toBe('2')
    for (const [value, text] of [[9, '9'], [10, '9+'], [120, '9+'], [0, null]] as const) {
      rerender(<Bell unreadCount={value} />)
      expect(count()).toBe(text)
    }
    rerender(<Bell unreadCount={12} locale="ar-EG" />)
    expect(count()).toBe('\u0669+')
    // The name of the button tells the full number. Thus the button has no text that is not in its name.
    expect([bell().textContent, bell().getAttribute('aria-label')]).toEqual(['', 'Notifications, 12 unread'])
    expect(bell().querySelector('[data-variant="count"]')?.closest('[aria-hidden="true"]')).toBeTruthy()
  })

  it('notification-list/focus: the focus goes to the surface, and it goes back to the bell', async () => {
    const user = userEvent.setup()
    for (const width of ['large', 'small'] as const) {
      setWindow(width)
      const { unmount } = render(<Bell />)
      await user.tab()
      await user.keyboard('{Enter}')
      await waitFor(() => expect(dialog()).toBeTruthy())
      await waitFor(() => expect(document.activeElement).toBe(dialog()))
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(bell()))
      unmount()
    }
  })

  it('notification-list/focus: the focus stays in the page that a notification opens', async () => {
    const Page = () => {
      const [open, setOpen] = useState(false)
      return (
        <>
          <Bell onItemOpen={() => setOpen(true)} />
          {open ? (
            <h1 tabIndex={-1} ref={(heading) => heading?.focus()}>
              The report
            </h1>
          ) : null}
        </>
      )
    }
    for (const width of ['small', 'large'] as const) {
      setWindow(width)
      const { unmount } = render(<Page />)
      await userEvent.click(bell())
      await userEvent.click(row(/report/))
      await waitFor(() => expect(dialog()).toBeNull())
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'The report' }))
      unmount()
    }
  })

  it('notification-list/keyboard: Tab goes through the controls, Enter opens a notification, and Escape closes the list', async () => {
    const user = userEvent.setup()
    const onItemOpen = vi.fn()
    render(<Bell onItemOpen={onItemOpen} seeAll={{ href: '#all' }} />)
    await user.click(bell())
    await waitFor(() => expect(document.activeElement).toBe(dialog()))
    const names: (string | null)[] = []
    for (let i = 0; i < 6; i += 1) {
      await user.tab()
      names.push(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? null)
    }
    expect(names[0]).toBe('Mark all as read')
    expect(names[1]).toContain('All')
    // With its default setting, Safari goes past a button with no tabindex.
    expect([...(dialog()?.querySelectorAll('button') ?? [])].filter((button) => !button.hasAttribute('tabindex'))).toEqual([])
    expect(names.slice(2)).toEqual(['Unread, The report is ready, The file has 12 pages, 10:24', 'Unread, A person shared a list with you, 09:50', 'You signed in on a new device, 12 Nov', 'See all'])
    row(/report/).focus()
    await user.keyboard('{Enter}')
    expect(onItemOpen.mock.calls[0]?.[0]).toEqual(report)
    await waitFor(() => expect(dialog()).toBeNull())
    await user.click(bell())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(dialog()).toBeNull())
  })

  it('notification-list/focus-stays: a notification or a group goes away, and the focus goes to the nearest one, then to the filter', async () => {
    const all = [item(), item(), item(), item()]
    const [a, b, c, d] = all as [NotificationListItem, NotificationListItem, NotificationListItem, NotificationListItem]
    const page = (first: NotificationListItem[], second: NotificationListItem[]) => (
      <List
        groups={[
          { label: 'Today', items: first },
          { label: 'Earlier', items: second },
        ]}
      />
    )
    const { rerender } = render(page([a, b], [c, d]))
    const at = (entry: NotificationListItem) => document.querySelector<HTMLElement>(`[data-id="${entry.id}"]`)
    at(b)?.focus()
    // The group of the focused notification goes away: the next one.
    rerender(page([], [c, d]))
    expect(document.activeElement).toBe(at(c))
    // The last notification of the list goes away: the previous one.
    at(d)?.focus()
    rerender(page([], [c]))
    expect(document.activeElement).toBe(at(c))
    // The app moves the notification to a different group.
    rerender(page([c], [d]))
    expect(document.activeElement).toBe(at(c))
    // A button becomes a link: a different element for the same notification.
    rerender(page([{ ...c, href: '#c' }], [d]))
    expect(document.activeElement).toBe(at(c))
    expect(document.activeElement?.tagName).toBe('A')
    // No notification: the filter.
    rerender(page([], []))
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'All' }))
  })

  it('notification-list/focus-stays: Mark all as read keeps the focus, also when the app removes the action', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<List />)
    await user.click(screen.getByRole('radio', { name: 'Unread 2' }))
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    rerender(<List groups={today(device)} />)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mark all as read' }))
    rerender(<List groups={today(device)} onMarkAllRead={undefined} />)
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Unread' }))
  })

  it('notification-list/mark-all: the action calls the app, and with no unread notification it is disabled with its cause', async () => {
    const user = userEvent.setup()
    const onMarkAllRead = vi.fn()
    const { rerender } = render(<List onMarkAllRead={onMarkAllRead} />)
    const action = () => screen.getByRole('button', { name: 'Mark all as read' })
    await user.click(action())
    expect(onMarkAllRead).toHaveBeenCalledTimes(1)
    rerender(<List onMarkAllRead={onMarkAllRead} groups={today(device)} />)
    expect(action().getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(action().getAttribute('aria-describedby') as string)?.textContent).toBe('You read all your notifications')
    await user.click(action())
    expect(onMarkAllRead).toHaveBeenCalledTimes(1)
    rerender(<List onMarkAllRead={undefined} />)
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull()
  })

  it('notification-list/filter: Unread shows only the unread notifications, and an opened one stays until the filter changes', async () => {
    const user = userEvent.setup()
    const onFilterChange = vi.fn()
    const { rerender } = render(<List onFilterChange={onFilterChange} />)
    expect(screen.getByRole('radiogroup', { name: 'Show' })).toBeTruthy()
    await user.click(screen.getByRole('radio', { name: 'Unread 2' }))
    expect(onFilterChange).toHaveBeenLastCalledWith('unread')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByText('Earlier')).toBeNull()
    const read = (...ids: string[]) => sample.map((g) => ({ ...g, items: g.items.map((i) => (ids.includes(i.id) ? { ...i, unread: false } : i)) }))
    await user.click(row(/report/))
    rerender(<List onFilterChange={onFilterChange} groups={read('report')} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(document.activeElement).toBe(row(/report/))
    // A notification that the user read on a different device does not stay.
    rerender(<List onFilterChange={onFilterChange} groups={read('report', 'shared')} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    await user.click(screen.getByRole('radio', { name: 'All' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    await user.click(screen.getByRole('radio', { name: 'Unread' }))
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('notification-list/filter: the filter shows the count, and Mark all as read also removes the opened notifications', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<List unreadCount={12} />)
    await user.click(screen.getByRole('radio', { name: 'Unread 9+' }))
    await user.click(row(/report/))
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    rerender(<List groups={today({ ...report, unread: false }, device)} />)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'You read all your notifications' })).toBeTruthy()
  })

  it('notification-list/groups: a group with no notification does not show', () => {
    render(<List groups={[{ label: 'Today', items: [] }, { label: 'Earlier', items: [report] }]} />)
    expect(screen.getAllByRole('list')).toHaveLength(1)
    expect(screen.queryByText('Today')).toBeNull()
  })

  it('notification-list/item: the icon with its tone, the title, the text, and the time', () => {
    render(<List groups={today({ ...report, tone: 'danger', icon: <svg data-testid="own" /> }, item({ tone: 'warning' }), item())} />)
    const icons = [...document.querySelectorAll<HTMLElement>('[data-part="icon"][data-tone]')]
    expect(icons.map((icon) => [icon.dataset.tone, icon.getAttribute('aria-hidden')])).toEqual([['danger', 'true'], ['warning', 'true'], ['neutral', 'true']])
    expect(icons[0]?.contains(screen.getByTestId('own'))).toBe(true)
    // With no icon of the app, the bell shows. Thus all titles have the same start edge.
    expect(icons[1]?.querySelector('svg')).toBeTruthy()
    expect(screen.getByText('The report is ready')).toBeTruthy()
    expect(screen.getByText('The file has 12 pages')).toBeTruthy()
  })

  it('notification-list/time: a text for the reader and a machine value', () => {
    render(<List />)
    expect([...document.querySelectorAll('time')].map((time) => [time.textContent, time.dateTime])).toEqual([
      ['10:24', '2026-11-15T10:24Z'],
      ['09:50', '2026-11-15T09:50Z'],
      ['12 Nov', '2026-11-12T07:45Z'],
    ])
  })

  it('notification-list/item-name: the name has the texts that show, in the same sequence, with a pause after each text', () => {
    render(<List groups={today(report, { ...device, title: 'Is it you?', text: 'You signed in on a new device.' })} />)
    // With an aria-label, the name can be different from the texts. Then a user of speech input cannot say what shows.
    for (const element of [row(/report/), row(/Is it you/)]) expect(element.hasAttribute('aria-label')).toBe(false)
    expect(row(/report/).textContent).toBe('Unread, The report is ready, The file has 12 pages, 10:24')
    // The hidden texts are a part of the name, and the icon and the dot are not.
    expect(screen.getByRole('button', { name: /^Unread, ?The report is ready, ?The file has 12 pages, ?10:24$/ })).toBe(row(/report/))
    // A text with a mark at its end gets no comma. A browser puts a space between the lines.
    expect(row(/Is it you/).textContent).toBe('Is it you?You signed in on a new device.12 Nov')
  })

  it('notification-list/item-name: a quotation mark, a bracket, or a percent sign at the end of a text gives no pause, thus a comma follows', () => {
    const ends = [
      ['Sam shared \u201cPlan\u201d', ', '],
      ['The storage is full to 90%', ', '],
      ['New file: report (final)', ', '],
      ['Sam asked "Is it ready?"', ''],
      ['Loading\u2026', ''],
    ] as const
    render(<List groups={today(...ends.map(([title]) => item({ title, time: 'Now', unread: false })))} />)
    expect([...document.querySelectorAll('[data-part="item"]')].map((element) => element.textContent)).toEqual(ends.map(([title, pause]) => `${title}${pause}Now`))
  })

  it('notification-list/unread: the name starts with Unread, and a read notification has no visible dot', () => {
    render(<List groups={today(report, device)} />)
    expect(screen.getByRole('button', { name: /^Unread, ?The report is ready/ })).toBe(row(/report/))
    expect(screen.getByRole('button', { name: /^You signed in/ })).toBe(row(/signed in/))
    const dots = [...document.querySelectorAll('[data-part="dot"]')]
    expect(dots.map((dot) => dot.classList.contains('invisible'))).toEqual([false, true])
    expect(dots.every((dot) => dot.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('notification-list/open-item: the app knows which one the user opened, and the list of the bell closes', async () => {
    const user = userEvent.setup()
    const onItemOpen = vi.fn((_item: NotificationListItem, event: { preventDefault: () => void }) => event.preventDefault())
    const onOpenChange = vi.fn()
    render(<Bell onItemOpen={onItemOpen} onOpenChange={onOpenChange} />)
    await user.click(bell())
    // A new tab, or a download with the Alt key: the user stays on this page, thus the list stays open.
    for (const key of ['Control', 'Alt']) {
      await user.keyboard(`{${key}>}`)
      await user.click(row(/shared/))
      await user.keyboard(`{/${key}}`)
      expect(dialog()).toBeTruthy()
    }
    expect(onItemOpen.mock.calls.map(([opened]) => opened.id)).toEqual(['shared', 'shared'])
    await user.click(row(/shared/))
    expect(onItemOpen).toHaveBeenCalledTimes(3)
    await waitFor(() => expect(dialog()).toBeNull())
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
    await waitFor(() => expect(document.activeElement).toBe(bell()))
  })

  it('notification-list/open-item: the middle button opens a link in a new tab, and the list tells the app and stays open', async () => {
    const onItemOpen = vi.fn()
    render(<Bell onItemOpen={onItemOpen} />)
    await userEvent.click(bell())
    const middle = (button: number) => new MouseEvent('auxclick', { button, bubbles: true, cancelable: true })
    // The right button opens the menu of the browser, and a button has no page.
    fireEvent(row(/shared/), middle(2))
    fireEvent(row(/report/), middle(1))
    expect(onItemOpen).not.toHaveBeenCalled()
    fireEvent(row(/shared/), middle(1))
    expect(onItemOpen.mock.calls.map(([opened]) => opened.id)).toEqual(['shared'])
    expect(dialog()).toBeTruthy()
  })

  it('notification-list/open-item: a notification and See all take the link of a router', async () => {
    const user = userEvent.setup()
    const go = vi.fn()
    /** A link of a router: it changes the page with no load. */
    const RouterLink = ({ to, onClick, ...props }: ComponentProps<'a'> & { to: string }) => (
      <a
        {...props}
        href={to}
        onClick={(event) => {
          onClick?.(event)
          event.preventDefault()
          go(to)
        }}
      />
    )
    const { events, onMoment } = recorder()
    const onItemOpen = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <Bell groups={today({ ...device, render: <RouterLink to="/devices" /> })} seeAll={{ render: <RouterLink to="/notifications" /> }} onItemOpen={onItemOpen} />
      </MomentProvider>,
    )
    await user.click(bell())
    const link = screen.getByRole('link', { name: /^You signed in on a new device/ })
    expect(link.getAttribute('href')).toBe('/devices')
    expect(link.getAttribute('type')).toBeNull()
    await user.click(link)
    expect(go).toHaveBeenLastCalledWith('/devices')
    expect(onItemOpen).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(dialog()).toBeNull())
    await user.click(bell())
    await user.click(screen.getByRole('link', { name: 'See all' }))
    expect(go).toHaveBeenLastCalledWith('/notifications')
    await waitFor(() => expect(dialog()).toBeNull())
    expect(events.filter((e) => e.source === 'notification-list' && e.moment === 'press')).toHaveLength(2)
  })

  it('notification-list/one-event: two events with the same id show as one, and one live region of the page tells it one time', () => {
    const [first, second] = [item(), item({ title: 'New file' })]
    const page = (groups: NotificationListGroup[]) => (
      <>
        <Bell groups={groups} />
        <List groups={groups} />
      </>
    )
    const { rerender } = render(page(today(first)))
    rerender(page(today(second, { ...second, title: 'The same event' }, first)))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(count()).toBe('2')
    expect(spoken()).toEqual(['New notification: New file'])
    // The same event again, after the app removed it.
    rerender(page(today(first)))
    rerender(page(today({ ...second, title: 'The same event' }, first)))
    expect(spoken()).toEqual(['New notification: New file'])
  })

  it('notification-list/arrival: the first list tells nothing, and a new notification is told politely', () => {
    const first = item()
    const { rerender } = render(
      <StrictMode>
        <Bell groups={undefined} />
      </StrictMode>,
    )
    const show = (...items: NotificationListItem[]) =>
      rerender(
        <StrictMode>
          <Bell groups={today(...items)} />
        </StrictMode>,
      )
    show(first)
    expect(spoken()).toEqual([])
    const [second, third] = [item({ title: 'New file' }), item({ title: 'New file' })]
    show(second, first)
    expect(spoken()).toEqual(['New notification: New file'])
    const region = document.querySelector('[role="status"][aria-live="polite"]') as HTMLElement
    const before = region.firstElementChild
    // A different event with the same title: a new element, thus the screen reader speaks again.
    show(third, second, first)
    expect(spoken()).toEqual(['New notification: New file'])
    expect(region.firstElementChild).not.toBe(before)
    // A notification that the user read on a different device.
    show(item({ title: 'Read', unread: false }), third, second, first)
    expect(spoken()).toEqual(['New notification: New file'])
  })

  it('notification-list/arrival: a region that the page hides leaves the arrival to a different one', () => {
    const [first, second] = [item(), item({ title: 'New file' })]
    const page = (groups: NotificationListGroup[]) => (
      <>
        <Bell groups={groups} />
        <Bell groups={groups} />
      </>
    )
    const { rerender } = render(page(today(first)))
    const [hidden, shown] = [...document.querySelectorAll('[data-part="announcer"]')]
    Object.assign(hidden as Element, { checkVisibility: () => false })
    rerender(page(today(second, first)))
    expect([hidden?.textContent, shown?.textContent]).toEqual(['', 'New notification: New file'])
  })

  it('notification-list/arrival: while a different modal dialog is open, the live region in this dialog tells the arrival', async () => {
    const [first, second] = [item(), item({ title: 'New file' })]
    const page = (groups: NotificationListGroup[]) => (
      <AnnouncerProvider>
        <Bell groups={groups} />
        <List groups={groups} />
        <div role="dialog" aria-modal="true" aria-label="Share" />
      </AnnouncerProvider>
    )
    const { rerender } = render(page(today(first)))
    rerender(page(today(second, first)))
    expect(spoken()).toEqual([])
    expect(await within(screen.getByRole('dialog', { name: 'Share' })).findByText('New notification: New file')).toBeTruthy()
    expect(spoken()).toEqual([])
  })

  it('notification-list/arrival-many: the live region tells only the number', () => {
    const first = item()
    const { rerender } = render(<List groups={today(first)} />)
    rerender(<List groups={today(item(), item(), item(), first)} />)
    expect(spoken()).toEqual(['3 new notifications'])
  })

  it('notification-list/arrival-older: more of the list at the end tells nothing', () => {
    const first = item()
    const old = [item({ dateTime: '2026-11-01T08:00Z' }), item({ dateTime: '2026-10-30T08:00Z' })]
    const { rerender } = render(<List groups={today(first)} />)
    rerender(<List groups={[...today(first), { label: 'Earlier', items: old }]} />)
    expect(spoken()).toEqual([])
    // Only the older ones, for example from a filter of the server.
    rerender(<List groups={[{ label: 'Earlier', items: [item({ dateTime: '2026-10-01T08:00Z' })] }]} />)
    expect(spoken()).toEqual([])
    // An event that comes late, but not at the end of the list, is new.
    rerender(<List groups={[{ label: 'Earlier', items: [item({ title: 'Late', dateTime: '2026-11-02T08:00Z' }), ...old] }]} />)
    expect(spoken()).toEqual(['New notification: Late'])
  })

  it('notification-list/arrival-older: a machine value with only a day, or with no date, does not make an older notification new', () => {
    for (const dateTime of ['2026-11-15', '10:24']) {
      const first = item({ dateTime })
      const { rerender, unmount } = render(<List groups={today(first)} />)
      rerender(<List groups={today(first, item({ dateTime }), item({ dateTime }))} />)
      expect(spoken()).toEqual([])
      // At the start of the list, it is new.
      rerender(<List groups={today(item({ title: 'New', dateTime }), first)} />)
      expect(spoken()).toEqual(['New notification: New'])
      unmount()
    }
  })

  it('notification-list/arrival-immediate: in a hidden page, the list shows its new state with no motion', () => {
    // jsdom has no animations and no layout: each box is at the top of the window.
    const animate = vi.fn((_frames: unknown, _options: unknown) => ({}))
    Object.assign(Element.prototype, { animate })
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
    /** The titles after a change, and the number of the animations. */
    const change = (hidden: boolean) => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
      animate.mockClear()
      const list = (groups: NotificationListGroup[]) => <StrictMode><List groups={groups} /></StrictMode>
      const { rerender, unmount } = render(list(sample))
      rerender(list([{ label: 'Today', items: [item({ title: 'New' }), report] }, { label: 'Earlier', items: [device] }]))
      const titles = [...document.querySelectorAll('li')].map((element) => element.querySelector('bdi')?.textContent)
      // A new text of the time is not a change of the list.
      const calls = animate.mock.calls.length
      rerender(list([{ label: 'Today', items: [report] }, { label: 'Earlier', items: [{ ...device, time: 'Yesterday' }] }]))
      rerender(list([{ label: 'Today', items: [report] }, { label: 'Earlier', items: [{ ...device, time: '2 days ago' }] }]))
      const last = animate.mock.calls.length - calls
      unmount()
      return { titles, calls, last }
    }
    expect(change(true)).toEqual({ titles: ['New', report.title, device.title], calls: 0, last: 0 })
    // The picture of the one that goes away is in its old place. Each of the two has two animations.
    expect(change(false)).toEqual({ titles: ['New', report.title, shared.title, device.title], calls: 4, last: 2 })
  })

  it('notification-list/empty: no notification, and no unread notification', async () => {
    render(<List groups={[]} />)
    expect(screen.getByRole('heading', { name: 'No notifications', level: 3 })).toBeTruthy()
    expect(screen.getByText('New notifications show here.')).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Unread' }))
    expect(screen.getByRole('heading', { name: 'You read all your notifications', level: 3 })).toBeTruthy()
    expect(screen.getByText('New notifications show here.')).toBeTruthy()
  })

  it('notification-list/empty: when the app has only read notifications of a longer list, the filter does not tell that the user read all', async () => {
    render(<List groups={today(device)} unreadCount={12} />)
    await userEvent.click(screen.getByRole('radio', { name: 'Unread 9+' }))
    expect(screen.getByRole('heading', { name: 'The unread notifications are not in this list', level: 3 })).toBeTruthy()
    expect(screen.queryByText('You read all your notifications')).toBeNull()
  })

  it('notification-list/loading: shapes and a name, and the first list after it tells nothing', () => {
    const { rerender } = render(<List groups={undefined} />)
    expect(screen.getByRole('group', { name: 'Loading notifications' }).getAttribute('aria-busy')).toBe('true')
    expect(document.querySelectorAll('[data-kind="media"]')).toHaveLength(3)
    expect(screen.queryByText('No notifications')).toBeNull()
    expect(screen.getByRole('button', { name: 'Mark all as read' }).getAttribute('aria-disabled')).toBe('true')
    rerender(<List groups={today(item(), item())} />)
    expect(screen.queryByRole('group', { name: 'Loading notifications' })).toBeNull()
    expect(spoken()).toEqual([])
  })

  it('notification-list/see-all: a link or a button, and the list closes', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const { rerender } = render(<Bell seeAll={{ href: '#all' }} />)
    await user.click(bell())
    expect(screen.getByRole('link', { name: 'See all' }).getAttribute('href')).toBe('#all')
    rerender(<Bell seeAll={{ onClick }} />)
    await user.click(screen.getByRole('button', { name: 'See all' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(dialog()).toBeNull())
  })

  it('notification-list/phone: in a small window, a modal dialog with a close button, and Back closes it', async () => {
    setWindow('small')
    const watchers: { onclose: (() => void) | null; destroy: () => void }[] = []
    vi.stubGlobal(
      'CloseWatcher',
      class {
        onclose: (() => void) | null = null
        destroy = vi.fn()
        constructor() {
          watchers.push(this)
        }
      },
    )
    const user = userEvent.setup()
    render(<Bell seeAll={{ href: '#all' }} />)
    await user.click(bell())
    const surface = await screen.findByRole('dialog', { name: 'Notifications' })
    expect(surface.dataset.part).toBe('screen')
    expect(surface.getAttribute('aria-modal')).toBe('true')
    expect(document.querySelector('button[data-part="bell"]')?.getAttribute('aria-expanded')).toBe('true')
    await user.click(within(surface).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(dialog()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(bell()))
    expect(bell().getAttribute('aria-expanded')).toBe('false')
    expect(watchers[0]?.destroy).toHaveBeenCalled()
    await user.click(bell())
    act(() => watchers[1]?.onclose?.())
    await waitFor(() => expect(dialog()).toBeNull())
    // The app can keep the list open. Each Back arrives.
    cleanup()
    watchers.length = 0
    const onOpenChange = vi.fn()
    render(<Bell open onOpenChange={onOpenChange} />)
    for (const count of [1, 2]) {
      await waitFor(() => expect(watchers).toHaveLength(count))
      act(() => watchers[count - 1]?.onclose?.())
      expect(onOpenChange).toHaveBeenCalledTimes(count)
    }
  })

  it('notification-list/phone: an arrival while the full screen is open is told in the dialog', async () => {
    setWindow('small')
    const [first, second] = [item(), item({ title: 'New file' })]
    const { rerender } = render(<Bell groups={today(first)} />)
    await userEvent.click(bell())
    rerender(<Bell groups={today(second, first)} />)
    expect(spoken()).toEqual(['New notification: New file'])
    expect(within(screen.getByRole('dialog')).getByText('New notification: New file')).toBeTruthy()
  })

  it('notification-list/arrival: while the full screen is open, the regions of the page leave the arrival to its region', async () => {
    setWindow('small')
    const App = ({ groups }: { groups: NotificationListGroup[] }) => (
      <>
        <List groups={groups} />
        <Bell groups={groups} />
      </>
    )
    const { rerender } = render(<App groups={sample} />)
    await userEvent.click(bell())
    rerender(<App groups={[...today(item({ title: 'New file' })), ...sample]} />)
    const regions = [...document.querySelectorAll('[data-part="announcer"]')].filter((region) => region.textContent)
    expect(regions.map((region) => [region.textContent, dialog()?.contains(region)])).toEqual([['New notification: New file', true]])
  })

  it('notification-list/phone: a list that is open at the hydration gets the full screen', async () => {
    setWindow('small')
    const root = document.createElement('div')
    document.body.append(root)
    root.innerHTML = renderToString(<Bell defaultOpen />)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = await act(async () => hydrateRoot(root, <Bell defaultOpen />))
    expect(error).not.toHaveBeenCalled()
    expect(dialog()?.dataset.part).toBe('screen')
    act(() => app.unmount())
    root.remove()
    error.mockRestore()
  })

  it('notification-list/resize: the filter and the focus stay when the window changes, and the next open has the new container', async () => {
    const user = userEvent.setup()
    for (const [from, to, before, after] of [['large', 'small', 'surface', 'screen'], ['small', 'large', 'screen', 'surface']] as const) {
      const change = setWindow(from)
      const { events, onMoment } = recorder()
      const { unmount } = render(
        <MomentProvider onMoment={onMoment}>
          <Bell />
        </MomentProvider>,
      )
      const button = bell()
      await user.click(button)
      await user.click(screen.getByRole('radio', { name: 'Unread 2' }))
      const focused = document.activeElement
      change(to)
      expect(dialog()?.dataset.part).toBe(before)
      expect(screen.getByRole('radio', { name: 'Unread 2' }).getAttribute('aria-checked')).toBe('true')
      expect(focused?.isConnected).toBe(true)
      expect(document.activeElement).toBe(focused)
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBeNull())
      // The same button: it gets the focus back, also when the container changes.
      await waitFor(() => expect(document.activeElement).toBe(button))
      await user.click(button)
      await waitFor(() => expect(dialog()?.dataset.part).toBe(after))
      expect(events.filter((e) => e.moment === 'open' || e.moment === 'close').map((e) => [e.moment, e.source])).toEqual([
        ['open', before === 'screen' ? 'notification-list' : 'popover'],
        ['close', before === 'screen' ? 'notification-list' : 'popover'],
        ['open', after === 'screen' ? 'notification-list' : 'popover'],
      ])
      unmount()
    }
  })

  it('notification-list/direction: the full screen gets the axes of the bell, and each text has its own direction', async () => {
    setWindow('small')
    render(
      <div data-theme="light" data-density="touch" data-motion="reduced" dir="rtl">
        <Bell />
      </div>,
    )
    await userEvent.click(bell())
    const portal = screen.getByRole('dialog').parentElement as HTMLElement
    expect([portal.dataset.theme, portal.dataset.density, portal.dataset.motion, portal.dir]).toEqual(['light', 'touch', 'reduced', 'rtl'])
    expect([...row(/report/).querySelectorAll('bdi')].map((text) => text.textContent)).toEqual(['The report is ready', 'The file has 12 pages', '10:24'])
  })

  it('notification-list/direction: the number of the filter keeps its direction in a right-to-left script', () => {
    // The two signs of Unicode are only in a text of such a script. Thus the name of the filter in English stays "Unread 9+".
    const { rerender } = render(<List unreadCount={12} messages={{ unreadFilter: (count) => `\u062c\u062f\u064a\u062f ${count}` }} />)
    expect(screen.getAllByRole('radio')[1]?.textContent).toContain('\u062c\u062f\u064a\u062f \u20669+\u2069')
    rerender(<List unreadCount={12} />)
    expect(screen.getByRole('radio', { name: 'Unread 9+' })).toBeTruthy()
  })

  it('notification-list/moment: open, press, and close, one time each, in the popover and in the full screen', async () => {
    const user = userEvent.setup()
    for (const source of ['popover', 'notification-list']) {
      setWindow(source === 'popover' ? 'large' : 'small')
      const { events, onMoment } = recorder()
      const { unmount } = render(
        <MomentProvider onMoment={onMoment}>
          <Bell />
        </MomentProvider>,
      )
      await user.click(bell())
      await user.click(row(/report/))
      await waitFor(() => expect(dialog()).toBeNull())
      expect(events.map((e) => [e.moment, e.source])).toEqual([
        ['press', 'icon-button'],
        ['open', source],
        ['press', 'notification-list'],
        ['close', source],
      ])
      unmount()
    }
  })

  it('notification-list/moment-notify: one notify for each arrival, and none for the first list, a repeat, or a read one', () => {
    const { events, of, onMoment } = recorder()
    const page = (...items: NotificationListItem[]) => (
      <MomentProvider onMoment={onMoment}>
        <Bell groups={today(...items)} />
        <List groups={today(...items)} />
      </MomentProvider>
    )
    const [first, second, third, fourth] = [item(), item(), item(), item()]
    const { rerender } = render(page(first))
    expect(events).toEqual([])
    rerender(page(third, second, first))
    expect(of('notification-list')).toEqual(['notify'])
    rerender(page(third, { ...second }, first))
    rerender(page(item({ unread: false }), third, second, first))
    expect(of('notification-list')).toEqual(['notify'])
    rerender(page(fourth, third, second, first))
    expect(of('notification-list')).toEqual(['notify', 'notify'])
  })

  it('notification-list/no-direct-feedback: an arrival and a press start no vibration and no audio', async () => {
    const feedback = watchFeedback()
    const first = item()
    const { rerender } = render(<Bell groups={today(first)} />)
    rerender(<Bell groups={today(item(), first)} />)
    expect(spoken()).toHaveLength(1)
    await userEvent.click(bell())
    await userEvent.click(row(new RegExp(first.title)))
    feedback.expectNone()
  })

  it('the texts come from the props', async () => {
    // A translation that is missing keeps the default text.
    render(<Bell messages={{ title: 'Messages', all: 'Each one', unread: 'New', unreadFilter: undefined, seeAll: 'Open the page' }} seeAll={{ href: '#all' }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Messages, 2 unread' }))
    expect(screen.getByRole('dialog', { name: 'Messages' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Each one' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Unread 2' })).toBeTruthy()
    expect(row(/report/).textContent).toMatch(/^New, The report/)
    expect(screen.getByRole('link', { name: 'Open the page' })).toBeTruthy()
  })

  it('notification-list/tv, notification-list/car, notification-list/watch, and notification-list/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) expect(clause(id).classes).toEqual([id])
  })
})
