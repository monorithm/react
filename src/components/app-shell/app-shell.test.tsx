// The tests of the App shell. Each name starts with the id of a clause of ir/contracts/app-shell.json.
// This document has no window width and no CSS file. One style hides the containers that need a wide window, thus these
// tests see the phone layout. test/browser/app-shell.browser.test.tsx looks at each width in Chrome, and app-shell.motion.browser.test.tsx
// looks at the motion of a change of the page.
import fs from 'node:fs'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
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
import { AppShell, type AppShellGroup, AppShellPageHead, type AppShellProps, AppShellToggle, changePage } from '.'

const contract = loadContract('app-shell')
const files = ['src/components/app-shell/app-shell.test.tsx', 'test/browser/app-shell.browser.test.tsx', 'test/browser/app-shell.motion.browser.test.tsx']
const sources = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n')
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
/** This document has no layout. The display of the element and of its ancestors tells what the browser shows. */
function checkVisibility(this: HTMLElement) {
  for (let element: HTMLElement | null = this; element; element = element.parentElement) if (getComputedStyle(element).display === 'none') return false
  return true
}
beforeAll(() => {
  css.textContent = '.hidden { display: none }'
  document.head.append(css)
  HTMLElement.prototype.checkVisibility = checkVisibility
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

  it('app-shell/detail: a detail screen has no tab bar, and a press on the current destination of the sidebar or of the rail opens it', () => {
    render(<Shell detail />)
    expect(part('tab-bar')).toBeNull()
    for (const name of ['sidebar', 'rail']) {
      const link = within(part(name)!).getByRole('link', { name: 'Overview', hidden: true })
      // The result is false when the shell prevents the press.
      expect([name, link.getAttribute('aria-current'), fireEvent.click(link)]).toEqual([name, 'page', true])
    }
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
    await userEvent.hover(toggle())
    expect(await screen.findByText('Show or hide the sidebar', {}, { timeout: 2000 })).toBeTruthy()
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
    // The user goes to a different window and back: the content keeps the focus.
    fireEvent.blur(screen.getByRole('main'))
    expect(screen.getByRole('main').tabIndex).toBe(-1)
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
  })

  it('app-shell/new-screen: a link that opens a different screen gives its focus to the content, also with an overlay', async () => {
    const link = (name: string) => [<h2 key="title">Orders</h2>, <a key={name} href="#next">{name}</a>]
    const { rerender } = render(<Shell>{link('Filter')}</Shell>)
    const main = screen.getByRole('main')
    /** The focus after a link with this name opens the next screen. */
    const after = (name: string, next: Partial<AppShellProps>) => {
      screen.getByRole('link', { name }).focus()
      rerender(<Shell {...next} />)
      return document.activeElement
    }
    // While a screen shows, it keeps its own focus. Here the title stays, thus it is the same screen.
    expect(after('Filter', { children: link('View all') })).toBe(document.body)
    expect(after('View all', { current: 'orders', children: link('Order 1047') })).toBe(main)
    expect(after('Order 1047', { current: 'orders', detail: true, children: link('Receipt') })).toBe(main)
    // The next screen gives the focus to its own field. An element that stays also keeps the focus.
    expect(after('Receipt', { children: <input autoFocus aria-label="Note" /> })).toBe(screen.getByRole('textbox', { name: 'Note' }))
    rerender(<Shell>{link('Payouts')}</Shell>)
    screen.getByRole('link', { name: 'Payouts' }).focus()
    rerender(<Shell current="payouts">{link('Payouts')}</Shell>)
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Payouts' }))
    // An item of a menu opens the screen. The menu then has no control for the focus.
    const menu = document.body.appendChild(document.createElement('div'))
    menu.append(document.createElement('button'))
    menu.querySelector('button')!.focus()
    rerender(<Shell current="overview">No link</Shell>)
    expect(menu.contains(document.activeElement)).toBe(true)
    menu.remove()
    await act(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    })
    expect(document.activeElement).toBe(main)
  })

  it('app-shell/new-screen: a router can change the content later than the current destination', async () => {
    let open = (_: string) => {}
    const Content = ({ hidden = false }) => {
      const [name, setName] = useState('View all')
      open = setName
      return (
        <>
          <h2>Orders</h2>
          <button key={name} type="button" className={hidden ? 'hidden' : undefined}>{name}</button>
        </>
      )
    }
    const { rerender } = render(<Shell><Content /></Shell>)
    screen.getByRole('button', { name: 'View all' }).focus()
    rerender(<Shell current="orders"><Content /></Shell>)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'View all' }))
    // Only the content renders. This document sends no event for a control that goes away.
    await act(async () => open('Export'))
    expect([screen.queryByRole('button', { name: 'View all' }), document.activeElement]).toEqual([null, screen.getByRole('main')])
    // React can also hide the old content and keep it in the document.
    screen.getByRole('button', { name: 'Export' }).focus()
    rerender(<Shell><Content hidden /></Shell>)
    expect(document.activeElement).toBe(screen.getByRole('main'))
    rerender(<Shell><Content /></Shell>)
    // In the same screen, the app keeps the focus of its own controls.
    screen.getByRole('button', { name: 'Export' }).focus()
    await act(async () => open('Filter'))
    expect(document.activeElement).toBe(document.body)
  })

  it('app-shell/new-screen: a content with no part of the old content is a different screen, also with the same destination and level', async () => {
    let open = (_: string) => {}
    const Detail = ({ name }: { name: string }) => (
      <article>
        <h2>{name}</h2>
        <button type="button">Next to {name}</button>
      </article>
    )
    const Content = () => {
      const [name, setName] = useState('Order 1047')
      open = setName
      return <Detail key={name} name={name} />
    }
    const { rerender } = render(<Shell current="orders" detail><Content /></Shell>)
    const main = screen.getByRole('main')
    screen.getByRole('button', { name: 'Next to Order 1047' }).focus()
    // Only the content renders.
    await act(async () => open('Order 1048'))
    expect([screen.queryByRole('button', { name: 'Next to Order 1047' }), document.activeElement]).toEqual([null, main])
    // The user moves the focus while the old content waits for the next content.
    rerender(<Shell current="products"><Content /></Shell>)
    screen.getByRole('button', { name: 'Next to Order 1048' }).focus()
    await act(async () => open('Products'))
    expect(document.activeElement).toBe(main)
    // The next screen has the id of the old control on an element that is not a control.
    rerender(<Shell><p>One</p><a key="link" id="order-1049" href="#order">Order 1049</a></Shell>)
    screen.getByRole('link', { name: 'Order 1049' }).focus()
    rerender(<Shell detail><p>One</p><p key="order" id="order-1049">Order 1049</p></Shell>)
    expect(document.activeElement).toBe(main)
  })

  it('app-shell/new-screen: an app can have a shell in each page', async () => {
    const page = (name: string, props?: Partial<AppShellProps>) => <Shell key={name} {...props}><button type="button">{name}</button></Shell>
    const { rerender } = render(page('One'))
    screen.getByRole('button', { name: 'One' }).focus()
    rerender(page('Two'))
    expect(document.activeElement).toBe(screen.getByRole('main'))
    // The content has the focus, and the user goes back.
    rerender(page('One'))
    expect(document.activeElement).toBe(screen.getByRole('main'))
    // A destination keeps the focus in the bar of the next shell.
    screen.getByRole('link', { name: 'Products' }).focus()
    rerender(page('Three', { current: 'products' }))
    const active = document.activeElement as HTMLElement
    expect([active.isConnected, active.dataset.value, part('tab-bar')!.contains(active)]).toEqual([true, 'products', true])
    // A shell that comes later does not take the focus.
    rerender(<p>No shell</p>)
    await Promise.resolve()
    rerender(page('Four'))
    expect(document.activeElement).toBe(document.body)
  })

  it('app-shell/new-screen: after a press on an empty place, a different screen does not move the focus', async () => {
    const { rerender } = render(<Shell />)
    const old = screen.getByRole('button', { name: 'Export' })
    old.focus()
    old.blur()
    await Promise.resolve()
    rerender(<Shell current="orders">No button</Shell>)
    expect([old.isConnected, document.activeElement]).toEqual([false, document.body])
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

  it('app-shell/focus-stays: a change of the layout moves the focus, also when the browser sends no event for the hidden bar', () => {
    const changes = new Set<() => void>()
    const query = {
      matches: false,
      addEventListener: (_: string, change: () => void) => changes.add(change),
      removeEventListener: (_: string, change: () => void) => changes.delete(change),
    }
    vi.stubGlobal('matchMedia', () => query)
    const { unmount } = render(<Shell />)
    /** This document keeps the focus on an element that does not show. */
    const layout = (shown: string) => {
      for (const name of ['sidebar', 'rail', 'tab-bar']) part(name)!.style.display = name === shown ? 'flex' : 'none'
      for (const change of changes) change()
      return [part(shown)!.contains(document.activeElement), (document.activeElement as HTMLElement).dataset.value]
    }
    layout('sidebar')
    screen.getByRole('link', { name: 'Products' }).focus()
    expect(['sidebar', 'rail', 'tab-bar', 'sidebar'].map(layout)).toEqual(Array.from({ length: 4 }, () => [true, 'products']))
    unmount()
    expect(changes.size).toBe(0)
    vi.unstubAllGlobals()
  })

  it('app-shell/focus-stays: in a frame, the shell obeys the width of the frame', () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const [page, view] = [frame.contentDocument!, frame.contentWindow as Window & typeof globalThis]
    const changes = new Set<() => void>()
    view.HTMLElement.prototype.checkVisibility = checkVisibility
    view.matchMedia = () => ({ matches: false, addEventListener: (_: string, change: () => void) => changes.add(change), removeEventListener: () => {} }) as unknown as MediaQueryList
    render(<Shell />, { container: page.body.appendChild(page.createElement('div')) })
    const [tabs, side] = ['tab-bar', 'sidebar'].map((name) => page.querySelector<HTMLElement>(`[data-part="${name}"]`)!) as [HTMLElement, HTMLElement]
    const orders = tabs.querySelector<HTMLElement>('[data-value="orders"]')!
    orders.focus()
    expect(page.activeElement).toBe(orders)
    tabs.style.display = 'none'
    act(() => changes.forEach((change) => change()))
    expect([side.contains(page.activeElement), (page.activeElement as HTMLElement).dataset.value]).toEqual([true, 'orders'])
    frame.remove()
  })

  it('app-shell/focus-stays: the focus does not go behind an open overlay, and after its close it goes to the bar that shows', async () => {
    const control = (label: string) => <button type="button">{label}</button>
    render(<Shell header={<AppBar end={control('Share')}>Overview</AppBar>} phoneHeader={<AppBar variant="primary" title="Overview" end={control('Find')} />} />)
    const frames = () => act(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    })
    /** An overlay is a child of the body, and it takes the focus. */
    const open = () => {
      const overlay = document.body.appendChild(document.createElement('div'))
      overlay.append(document.createElement('button'))
      overlay.querySelector('button')!.focus()
      return overlay
    }
    const layout = (shown: string) => {
      for (const name of ['header', 'phone-header']) part(name)!.style.display = name === shown ? 'block' : 'none'
    }
    layout('header')
    screen.getByRole('button', { name: 'Share' }).focus()
    // An item of a menu opens a dialog.
    const menu = open()
    const dialog = open()
    menu.remove()
    await frames()
    // The layout changes. Then the user presses the backdrop of the dialog, and a message comes.
    layout('phone-header')
    dialog.querySelector('button')!.blur()
    const message = document.body.appendChild(document.createElement('div'))
    await frames()
    expect(document.activeElement).toBe(document.body)
    dialog.remove()
    await frames()
    const find = screen.getByRole('button', { name: 'Find' })
    expect(document.activeElement).toBe(find)
    // An overlay that does not give the focus back: the control that had the focus before it gets the focus.
    const sheet = open()
    expect(sheet.contains(document.activeElement)).toBe(true)
    sheet.remove()
    await frames()
    expect(document.activeElement).toBe(find)
    message.remove()
  })

  it('app-shell/focus-stays: a new control with the same id is the same control, for example of a menu that becomes a sheet', () => {
    const bar = (key: string, className?: string) => {
      const more = <button key={key} id="more" type="button" className={className}>More</button>
      return <Shell header={<AppBar end={<><button type="button">Search</button>{more}</>}>Overview</AppBar>} />
    }
    const { rerender } = render(bar('menu'))
    const old = screen.getByRole('button', { name: 'More' })
    old.focus()
    rerender(bar('sheet'))
    expect([old.isConnected, document.activeElement]).toEqual([false, screen.getByRole('button', { name: 'More' })])
    // The new one does not show: the first control of the app bar that shows gets the focus.
    rerender(bar('menu', 'hidden'))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Search' }))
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

  it('app-shell/page-motion: in a browser that does not have the motion, the page changes immediately, and the content gets no attribute for it', () => {
    const { rerender } = render(<Shell />)
    changePage(() =>
      act(() =>
        rerender(
          <Shell current="orders">
            <h1>Orders</h1>
          </Shell>,
        ),
      ),
    )
    const main = screen.getByRole('main')
    expect([main.textContent, main.hasAttribute('style'), Object.keys(main.dataset)]).toEqual(['Orders', false, ['part']])
  })

  it('app-shell/page-motion: a test of an app with no CSS and a stand-in for the view transition shows the shell, and the page changes', () => {
    const startViewTransition = vi.fn((change: () => void) => change())
    Object.assign(document, { startViewTransition })
    try {
      for (const css of [undefined, {}]) {
        vi.stubGlobal('CSS', css)
        const { unmount } = render(<Shell />)
        expect(screen.getByRole('main').textContent).toContain('Overview')
        const change = vi.fn()
        changePage(change)
        expect(change).toHaveBeenCalledOnce()
        unmount()
      }
      expect(startViewTransition).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
      Reflect.deleteProperty(document, 'startViewTransition')
    }
  })

  it('app-shell/page-motion: the examples of the README compile, because the type check examines the same lines', () => {
    const linesOf = (code: string) => code.split('\n').map((line) => line.trim()).filter(Boolean)
    const checked = linesOf(fs.readFileSync('test/samples/page-change.tsx', 'utf8')).join('\n')
    const examples = [...fs.readFileSync('README.md', 'utf8').matchAll(/^```tsx\n(.*?)^```/gms)].map(([, code = '']) => code).filter((code) => /changePage|mono-page/.test(code))
    expect(examples).toHaveLength(2)
    for (const example of examples) {
      const [head = '', ...parts] = example.split('\n\n')
      // The import of the example: its names, in one import of the package or of React.
      for (const name of /\{ (.*) \}/.exec(head)?.[1]?.split(', ') ?? []) expect(checked).toMatch(new RegExp(`^import \\{.*\\b${name}\\b.*\\} from`, 'm'))
      expect(parts.length).toBeGreaterThan(0)
      for (const part of parts) expect(checked).toContain(linesOf(part).join('\n'))
    }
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

  it('app-shell/page-head: the head has the title, the text, and the actions; the other props go to its root', async () => {
    const ref = createRef<HTMLDivElement>()
    const { container, rerender } = render(
      <AppShellPageHead ref={ref} title="Overview" text="The sales of this period." actions={<button type="button">Export</button>} id="head" className="order-1" aria-describedby="note" data-testid="head" />,
    )
    const root = screen.getByTestId('head')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.part]).toEqual([true, 'head', true, 'note', 'page-head'])
    expect(await violations(container)).toEqual([])
    // A part with no content is not in the document.
    rerender(<AppShellPageHead title="Orders" />)
    expect([container.querySelectorAll('p').length, container.querySelector('[data-part="page-actions"]')]).toEqual([0, null])
  })

  it('app-shell/page-title: the title is the main heading; with this heading in a different part, it has the level 2', () => {
    const { rerender } = render(<AppShellPageHead title="Orders" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Orders' })).toBeTruthy()
    rerender(<AppShellPageHead title="Orders" headingLevel={2} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Orders' })).toBeTruthy()
  })

  it('app-shell/page-actions: the actions come after the title and the text, also for the keyboard and for a screen reader', () => {
    render(<AppShellPageHead title="Overview" text="The sales of this period." actions={<button type="button">Export</button>} data-testid="head" />)
    expect([...screen.getByTestId('head').querySelectorAll('h1, p, button')].map((el) => el.textContent)).toEqual(['Overview', 'The sales of this period.', 'Export'])
  })
})
