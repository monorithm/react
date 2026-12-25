// The tests of the App shell. Each name starts with the id of a clause of ir/contracts/app-shell.json.
// This document has no window width and no CSS file. One style hides the containers that need a wide window, thus these
// tests see the phone layout. test/browser/app-shell.browser.test.tsx looks at each width in Chrome.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { AppBar } from '@monorithm/react/components/app-bar'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconBox, IconChart, IconHome, IconSettings, IconTag, IconUser, IconWallet } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { AppShell, type AppShellGroup, type AppShellProps, AppShellToggle } from '.'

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
const Shell = (props: Partial<AppShellProps>) => (
  <AppShell label="Main" groups={groups} current="overview" header={<AppBar start={<AppShellToggle />}>Overview</AppBar>} {...props}>
    <h1>Overview</h1>
    <button type="button">Export</button>
  </AppShell>
)
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`)
const labels = (name: string) => [...(part(name)?.querySelectorAll('[data-part="destination"], [data-mono="tab-bar"] a') ?? [])].map((a) => a.getAttribute('aria-label') ?? a.querySelector('[data-part="label"]')?.firstElementChild?.textContent ?? a.querySelector('[data-part="label"]')?.textContent)
const toggle = () => screen.getByRole('button', { name: 'Sidebar', hidden: true })

const css = document.createElement('style')
beforeAll(() => {
  css.textContent = '.hidden { display: none }'
  document.head.append(css)
})
afterAll(() => css.remove())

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
    const all = ['Overview', 'Orders, 12 new', 'Products', 'Payouts', 'Home', 'Me', 'Settings']
    expect(labels('sidebar')).toEqual(all)
    expect(labels('rail')).toEqual(all)
    expect(within(part('tab-bar')!).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#overview', '#orders', '#products', '#home', '#me'])
    for (const name of ['sidebar', 'rail', 'tab-bar']) expect(part(name)?.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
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

  it('app-shell/skip: the first focus stop moves the focus to the content, and the address stays', async () => {
    render(<Shell />)
    const address = location.href
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Skip to content' }))
    await userEvent.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(location.href).toBe(address)
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Export' }))
  })

  it('app-shell/focus-hidden: the document gets a scroll padding for the bars, and loses it with the shell', () => {
    const root = document.documentElement
    const { unmount } = render(<Shell />)
    expect(root.style.getPropertyValue('scroll-padding-top')).toContain('--mono-size-header')
    expect(root.style.getPropertyValue('scroll-padding-bottom')).toContain('--mono-size-tab-bar')
    unmount()
    expect(root.style.getPropertyValue('scroll-padding-top')).toBe('')
  })

  it('app-shell/keep: the HTML of a server has the three containers, thus no width needs a script', () => {
    const html = renderToString(<Shell />)
    for (const id of ['sidebar', 'navigation-rail', 'tab-bar']) expect(html).toContain(`data-mono="${id}"`)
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

  it('app-shell/no-direct-feedback: a change of the destination or of the layout starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<Shell />)
    await userEvent.click(screen.getByRole('link', { name: 'Products' }))
    part('toggle')!.style.display = 'flex'
    await userEvent.click(toggle())
    expect(vibrate).not.toHaveBeenCalled()
  })
})
