// The tests of the Sidebar. Each name starts with the id of a clause of ir/contracts/sidebar.json.
import fs from 'node:fs'
import { createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconBox, IconChart, IconSettings, IconWallet } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Sidebar, type SidebarGroup, type SidebarProps } from '.'

const contract = loadContract('sidebar')
const sources = ['src/components/sidebar/sidebar.test.tsx', 'test/browser/sidebar.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const groups: SidebarGroup[] = [
  {
    label: 'Sell',
    destinations: [
      { value: 'overview', label: 'Overview', icon: <IconChart />, href: '#overview' },
      { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders', count: 120 },
      { value: 'payouts', label: 'Payouts', icon: <IconWallet />, disabled: true, disabledReason: 'Verify the account first' },
    ],
  },
  { label: 'Account', destinations: [{ value: 'settings', label: 'Settings', icon: <IconSettings />, dot: 'New items' }] },
]
const Bar = (props: Partial<SidebarProps>) => <Sidebar label="Main" groups={groups} current="overview" {...props} />
const link = (name: string) => screen.getByRole('link', { name })

describe('Sidebar', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('sidebar/role: a landmark, a list with a name for each group, and a link for each destination', async () => {
    const { container } = render(<Bar />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(within(nav).getByRole('list', { name: 'Sell' })).getAllByRole('link')).toHaveLength(3)
    expect(within(within(nav).getByRole('list', { name: 'Account' })).getAllByRole('link')).toHaveLength(1)
    expect(await violations(container)).toEqual([])
  })

  it('sidebar/current: one destination is the current page, with the strong weight', () => {
    const { container } = render(<Bar />)
    expect([...container.querySelectorAll('[aria-current="page"]')]).toEqual([link('Overview')])
    expect(link('Overview').querySelector('[data-part="label"]')?.className).toContain('font-mono-strong')
  })

  it('sidebar/reselect: a press on the current destination opens its link, or tells the app when it has onReselect', () => {
    const { rerender } = render(<Bar />)
    const press = () => {
      const event = createEvent.click(link('Overview'))
      fireEvent(link('Overview'), event)
      return event.defaultPrevented
    }
    expect(press()).toBe(false)
    const onReselect = vi.fn()
    rerender(<Bar onReselect={onReselect} />)
    expect([press(), onReselect.mock.calls.map((c) => c[0])]).toEqual([true, ['overview']])
  })

  it('sidebar/icon: assistive technology does not read the icon', () => {
    const { container } = render(<Bar />)
    expect([...container.querySelectorAll('[data-part="icon"]')].every((el) => el.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('sidebar/count: the name has the label and the full count, or tells that new items wait', () => {
    const { rerender } = render(<Bar />)
    expect(link('Orders, 120 new').querySelector('[data-part="count"]')?.textContent).toBe('99+')
    // An aria-label must have the text that shows, and "99+" is not in this name. Thus the name is a hidden text.
    expect(screen.getAllByRole('link').filter((el) => el.hasAttribute('aria-label'))).toEqual([])
    expect(link('Settings, New items').querySelector('[data-part="dot"]')).toBeTruthy()
    rerender(<Bar countLabel={(n) => `${n} nouveaux`} maxCount={200} />)
    expect(link('Orders, 120 nouveaux').querySelector('[data-part="count"]')?.textContent).toBe('120')
    // The digits do not come from the locale of the computer. Thus a server and a browser give the same HTML.
    rerender(<Bar locale="ar-EG" />)
    expect(link('Orders, 120 new').querySelector('[data-part="count"]')?.textContent).toBe('\u0669\u0669+')
  })

  it('sidebar/groups: two groups can have the same label, and each destination shows one time after a change', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const at = (value: string, label = 'More'): SidebarGroup => ({ label, destinations: [{ value, label: value, icon: <IconBox />, href: `#${value}` }] })
    const names = () => screen.getAllByRole('link').map((a) => a.textContent)
    const { rerender } = render(<Bar groups={[at('A'), at('B', 'Sell'), at('C')]} />)
    rerender(<Bar groups={[at('B', 'Sell'), at('C'), at('A')]} />)
    expect(names()).toEqual(['B', 'C', 'A'])
    rerender(<Bar groups={[at('A')]} />)
    expect([names(), errors.mock.calls]).toEqual([['A'], []])
    errors.mockRestore()
  })

  it('sidebar/scroll: the sidebar measures each group, also a group that comes later', () => {
    const measured = new Set<Element>()
    const Observer = class {
      observe = (element: Element) => measured.add(element)
      disconnect = () => measured.clear()
    }
    vi.stubGlobal('ResizeObserver', Observer)
    const { rerender } = render(<Bar groups={groups.slice(0, 1)} />)
    rerender(<Bar />)
    const nav = screen.getByRole('navigation')
    expect([nav, ...nav.children].filter((element) => !measured.has(element))).toEqual([])
    vi.unstubAllGlobals()
  })

  it('sidebar/keyboard: Tab goes to each destination in sequence, and Enter opens it', async () => {
    const onSelect = vi.fn()
    render(<Bar onSelect={onSelect} />)
    const sequence: (string | null | undefined)[] = []
    for (let i = 0; i < 4; i++) {
      await userEvent.tab()
      sequence.push(document.activeElement?.querySelector('[data-part="label"]')?.textContent)
    }
    expect(sequence).toEqual(['Overview', 'Orders', 'Payouts', 'Settings'])
    await userEvent.keyboard('{Enter}')
    expect(onSelect.mock.calls[0]?.[0]).toBe('settings')
  })

  it('sidebar/focus-stays: a destination that becomes disabled keeps the focus, and one that goes away gives it to the current one', () => {
    const router: SidebarProps['render'] = (props) => <a {...props} data-router="yes" />
    const change = (d: Partial<SidebarGroup['destinations'][number]> | undefined): SidebarGroup[] =>
      groups.map((group) => ({ ...group, destinations: group.destinations.flatMap((old) => (old.value !== 'orders' ? [old] : d ? [{ ...old, ...d } as typeof old] : [])) }))
    const { rerender } = render(<Bar render={router} />)
    link('Orders, 120 new').focus()
    rerender(<Bar render={router} groups={change({ disabled: true })} />)
    expect([document.activeElement, link('Orders, 120 new').dataset.router]).toEqual([link('Orders, 120 new'), undefined])
    // The label of the group changes, for example to a different language.
    rerender(<Bar render={router} groups={change({ disabled: true }).map((group) => ({ ...group, label: `${group.label}!` }))} />)
    expect(document.activeElement).toBe(link('Orders, 120 new'))
    rerender(<Bar render={router} groups={change(undefined)} />)
    expect(document.activeElement).toBe(link('Overview'))
  })

  it('sidebar/disabled: a disabled destination opens no screen, keeps its focus stop, and tells the cause', async () => {
    const onSelect = vi.fn()
    render(<Bar onSelect={onSelect} render={(props) => <a {...props} data-router="yes" />} />)
    const payouts = link('Payouts')
    await userEvent.click(payouts)
    expect(onSelect).not.toHaveBeenCalled()
    expect([payouts.getAttribute('aria-disabled'), payouts.getAttribute('href'), payouts.tabIndex, payouts.dataset.router]).toEqual(['true', null, 0, undefined])
    expect(document.getElementById(payouts.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Verify the account first')
    expect(link('Overview').dataset.router).toBe('yes')
  })

  it('sidebar/moment: a change emits select; the current and a disabled destination emit none', async () => {
    const events: MomentEvent[] = []
    const onReselect = vi.fn()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Bar onReselect={onReselect} />
      </MomentProvider>,
    )
    await userEvent.click(link('Overview'))
    await userEvent.click(link('Payouts'))
    expect(events).toEqual([])
    expect(onReselect.mock.calls[0]?.[0]).toBe('overview')
    await userEvent.click(link('Orders, 120 new'))
    expect(events).toEqual([{ moment: 'select', variant: undefined, source: 'sidebar' }])
  })

  it('sidebar/no-direct-feedback: a change starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Bar />)
    await userEvent.click(link('Orders, 120 new'))
    feedback.expectNone()
  })
})
