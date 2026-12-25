// The tests of the App shell. Each name starts with the id of a clause of ir/contracts/app-shell.json.
// This document has no window width and no CSS file. One style hides the containers that need a wide window, thus these
// tests see the phone layout. test/browser/app-shell.browser.test.tsx looks at each width in Chrome.
import fs from 'node:fs'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { AppBar } from '@monorithm/react/components/app-bar'
import { Tooltip } from '@monorithm/react/components/tooltip'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconBox, IconChart, IconHome, IconSettings, IconTag, IconUser, IconWallet } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { AppShell, type AppShellGroup, AppShellPageHead, type AppShellProps, AppShellToggle } from '.'

const contract = loadContract('app-shell')
const sources = ['src/components/app-shell/app-shell.test.tsx', 'test/browser/app-shell.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const groups: AppShellGroup[] = [
  {
    label: 'Sell',
    destinations: [
      { value: 'overview', label: 'Overview', icon: <IconChart />, href: '#overview' },
      { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders', count: 12 },
      { value: 'products', label: 'Products', icon: <IconTag />, href: '#products' },
      { value: 'payouts', label: 'Payouts', icon: <IconWallet />, href: '#payouts', tabBar: false },
    ],
  },
  {
    label: 'Page',
    destinations: [
      { value: 'home', label: 'Home', icon: <IconHome />, href: '#home' },
      { value: 'me', label: 'Me', icon: <IconUser />, href: '#me' },
      { value: 'settings', label: 'Settings', icon: <IconSettings />, href: '#settings' },
    ],
  },
]
const page = (
  <>
    <h1>Overview</h1>
    <button type="button">Export</button>
  </>
)
const Shell = ({ children = page, ...props }: Partial<AppShellProps>) => (
  <AppShell label="Main" groups={groups} current="overview" header={<AppBar start={<AppShellToggle />}>Overview</AppBar>} {...props}>
    {children}
  </AppShell>
)
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`)
/** The names of the destinations of a container, also when it does not show. */
const labels = (name: string) => within(part(name)!).getAllByRole('link', { hidden: true }).map((a) => a.dataset.value)
const toggle = () => screen.getByRole('button', { name: 'Sidebar', hidden: true })

const css = document.createElement('style')
beforeAll(() => {
  css.textContent = '.hidden { display: none }'
  document.head.append(css)
  // This document has no layout. The display of the element and of its ancestors tells what the browser shows.
  HTMLElement.prototype.checkVisibility = function () {
    for (let element: HTMLElement | null = this; element; element = element.parentElement) if (getComputedStyle(element).display === 'none') return false
    return true
  }
})
afterAll(() => {
  css.remove()
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility')
})

describe('App shell', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('app-shell/role: one banner, one navigation landmark, and one main region; axe finds no violation', async () => {
    const { container } = render(<Shell />)
    expect(screen.getAllByRole('banner')).toHaveLength(1)
    expect(screen.getAllByRole('navigation').map((el) => el.getAttribute('aria-label'))).toEqual(['Main'])
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Overview' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('app-shell/destinations: one list feeds the sidebar, the rail, and the tab bar, in the same sequence', () => {
    render(<Shell />)
    const all = ['overview', 'orders', 'products', 'payouts', 'home', 'me', 'settings']
    expect(labels('sidebar')).toEqual(all)
    expect(labels('rail')).toEqual(all)
    expect(labels('tab-bar')).toEqual(['overview', 'orders', 'products', 'home', 'me'])
    for (const name of ['sidebar', 'rail', 'tab-bar']) expect(part(name)?.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
  })

  it('app-shell/destinations: a count has the same maximum, the same digits, and the same name in each container', () => {
    const many = groups.map((group) => ({ ...group, destinations: group.destinations.map((d) => (d.value === 'orders' ? { ...d, count: 1200, dot: undefined } : d)) }))
    const counts = () => ['sidebar', 'rail', 'tab-bar'].map((name) => part(name)?.querySelector('[data-value="orders"] [data-part="count"]:not(:has([data-part="count"]))')?.textContent)
    const { rerender } = render(<Shell groups={many} />)
    expect(counts()).toEqual(['99+', '99+', '99+'])
    expect(screen.getAllByRole('link', { name: 'Orders, 1200 new', hidden: true })).toHaveLength(3)
    rerender(<Shell groups={many} maxCount={9} locale="ar-EG" />)
    expect(counts()).toEqual(['\u0669+', '\u0669+', '\u0669+'])
  })

  it('app-shell/tab-bar-list: with no destination for the tab bar, no tab bar shows', () => {
    render(<Shell groups={groups.map((group) => ({ ...group, destinations: group.destinations.map((d) => ({ ...d, tabBar: false })) }))} />)
    expect([part('tab-bar'), labels('sidebar').length]).toEqual([null, 7])
  })

  it('app-shell/detail: a detail screen has no tab bar, and the sidebar and the rail stay', () => {
    render(<Shell detail />)
    expect(part('tab-bar')).toBeNull()
    expect(part('sidebar')).toBeTruthy()
    expect(part('rail')).toBeTruthy()
  })

  it('app-shell/collapse: the toggle tells its state, controls the navigation, and keeps the focus', async () => {
    const onCollapsedChange = vi.fn()
    render(<Shell onCollapsedChange={onCollapsedChange} />)
    // The user can press the toggle only in a wide window: here a style shows it.
    expect(toggle().checkVisibility()).toBe(false)
    part('toggle')!.style.display = 'flex'
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(toggle().getAttribute('aria-controls') ?? '')?.contains(part('sidebar'))).toBe(true)
    await userEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle())
    expect(onCollapsedChange.mock.calls).toEqual([[true]])
    await userEvent.keyboard('{Enter}')
    expect(onCollapsedChange.mock.calls).toEqual([[true], [false]])
  })

  it('app-shell/collapse: the app can control the state', async () => {
    const { rerender } = render(<Shell collapsed />)
    part('toggle')!.style.display = 'flex'
    await userEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    rerender(<Shell collapsed={false} />)
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
  })

  it('app-shell/collapse: the toggle takes the handlers, the attributes, and the ref of a tooltip', async () => {
    const ref = createRef<HTMLButtonElement>()
    const order: string[] = []
    const start = (
      <Tooltip label="Show or hide the sidebar">
        <AppShellToggle ref={ref} data-testid="toggle" onClick={() => order.push('app')} />
      </Tooltip>
    )
    render(<Shell header={<AppBar start={start}>Overview</AppBar>} onCollapsedChange={() => order.push('shell')} />)
    part('toggle')!.style.display = 'flex'
    expect([ref.current, screen.getByTestId('toggle')]).toEqual([toggle(), toggle()])
    act(() => toggle().focus())
    expect(await screen.findByText('Show or hide the sidebar')).toBeTruthy()
    await userEvent.click(toggle())
    expect(order).toEqual(['app', 'shell'])
  })

  it('app-shell/skip: the first focus stop moves the focus to the content, and the address stays', async () => {
    render(<Shell />)
    const address = location.href
    // Only the link makes the content focusable. A press on an empty place of the content does not give it the focus.
    expect(screen.getByRole('main').hasAttribute('tabindex')).toBe(false)
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Skip to content' }))
    await userEvent.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(location.href).toBe(address)
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('main').hasAttribute('tabindex')).toBe(false)
  })

  it('app-shell/focus-stays: when a bar goes away, its focus goes to the content', async () => {
    const { rerender } = render(<Shell />)
    screen.getByRole('link', { name: 'Products' }).focus()
    // The app bar of the next screen has a control too. The control that goes away comes with a new screen, thus the content gets the focus.
    const next = <Shell header={<AppBar end={<button type="button">Search</button>}>Overview</AppBar>} />
    const back = <AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={() => rerender(next)} />
    rerender(<Shell detail header={back} />)
    expect([document.activeElement, part('tab-bar')]).toEqual([screen.getByRole('main'), null])
    screen.getByRole('button', { name: 'Back to Orders' }).focus()
    await userEvent.keyboard('{Enter}')
    expect([document.activeElement, screen.queryByRole('button', { name: 'Back to Orders' })]).toEqual([screen.getByRole('main'), null])
    // An element of the content is not a part of the shell: the screen keeps its own focus.
    screen.getByRole('button', { name: 'Export' }).focus()
    rerender(<Shell>No button</Shell>)
    expect(document.activeElement).toBe(document.body)
  })

  it('app-shell/focus-stays: after a press on an empty place, a control that goes away does not move the focus', async () => {
    const header = <AppBar end={<button type="button">Search</button>}>Overview</AppBar>
    const { rerender } = render(<Shell header={header} />)
    const search = screen.getByRole('button', { name: 'Search' })
    search.focus()
    search.blur()
    await Promise.resolve()
    rerender(<Shell />)
    expect([search.isConnected, document.activeElement]).toEqual([false, document.body])
  })

  it('app-shell/focus-stays: the shell knows a field that takes the focus at the first render', () => {
    const { rerender } = render(<Shell header={<AppBar end={<input autoFocus aria-label="Filter" />}>Overview</AppBar>} />)
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Filter' }))
    rerender(<Shell />)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('app-shell/focus-hidden: the document has a scroll padding for the bars while a shell is on the screen', () => {
    render(<Shell />)
    const rule = document.head.querySelector('style[data-href~="mono-app-shell-scroll"]')?.textContent ?? ''
    for (const text of [':root:has([data-mono="app-shell"]:not([data-part]))', '--mono-size-header', '--mono-size-tab-bar', '--mono-focus-ring-offset', '(width < 768px)']) expect(rule).toContain(text)
  })

  it('app-shell/keep: the HTML of a server has the three containers, and the browser uses it with no change', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onRecoverableError = vi.fn()
    const container = document.createElement('div')
    container.innerHTML = renderToString(<Shell />)
    for (const id of ['sidebar', 'navigation-rail', 'tab-bar']) expect(container.querySelectorAll(`[data-mono="${id}"]`)).toHaveLength(1)
    document.body.append(container)
    const before = container.querySelector('main')
    render(<Shell />, { container, hydrate: true, onRecoverableError })
    expect([errors.mock.calls, onRecoverableError.mock.calls]).toEqual([[], []])
    expect(container.querySelector('main')).toBe(before)
    errors.mockRestore()
  })

  it('the id, the class, the description, and the other attributes are on the root, not on a bar', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Shell ref={ref} id="shell" className="order-1" aria-describedby="note" data-testid="shell" />)
    const root = screen.getByTestId('shell')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'shell', true, 'note', 'app-shell'])
    expect(document.querySelectorAll('[aria-describedby="note"]')).toHaveLength(1)
  })

  it('app-shell/moment: a destination emits select and the toggle emits press; the shell emits none', async () => {
    const events: MomentEvent[] = []
    const onSelect = vi.fn()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Shell onSelect={onSelect} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('link', { name: 'Products' }))
    expect(onSelect.mock.calls[0]?.[0]).toBe('products')
    part('toggle')!.style.display = 'flex'
    await userEvent.click(toggle())
    expect(events.map((e) => [e.source, e.moment])).toEqual([['tab-bar', 'select'], ['icon-button', 'press']])
  })

  it('app-shell/no-direct-feedback: a change of the destination or of the layout starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Shell />)
    await userEvent.click(screen.getByRole('link', { name: 'Products' }))
    part('toggle')!.style.display = 'flex'
    await userEvent.click(toggle())
    feedback.expectNone()
  })

  it('app-shell/page-head: the title is the main heading, and the text and the actions are after it', async () => {
    const ref = createRef<HTMLDivElement>()
    const { container, rerender } = render(
      <AppShellPageHead ref={ref} title="Overview" text="The sales of this period." actions={<button type="button">Export</button>} id="head" className="order-1" aria-describedby="note" data-testid="head" />,
    )
    const root = screen.getByTestId('head')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.part]).toEqual([true, 'head', true, 'note', 'page-head'])
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeTruthy()
    expect([...root.querySelectorAll('h1, p, button')].map((el) => el.textContent)).toEqual(['Overview', 'The sales of this period.', 'Export'])
    expect(await violations(container)).toEqual([])
    // A part with no content is not in the document. With the main heading in a different part, the title has the level 2.
    rerender(<AppShellPageHead title="Orders" headingLevel={2} />)
    expect([container.querySelectorAll('p').length, container.querySelector('[data-part="page-actions"]')]).toEqual([0, null])
    expect(screen.getByRole('heading', { level: 2, name: 'Orders' })).toBeTruthy()
  })
})
