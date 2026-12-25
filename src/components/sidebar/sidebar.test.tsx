// The tests of the Sidebar. Each name starts with the id of a clause of ir/contracts/sidebar.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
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

  it('sidebar/icon: assistive technology does not read the icon', () => {
    const { container } = render(<Bar />)
    expect([...container.querySelectorAll('[data-part="icon"]')].every((el) => el.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('sidebar/count: the name has the label and the full count, or tells that new items wait', () => {
    const { rerender } = render(<Bar />)
    expect(link('Orders, 120 new').querySelector('[data-part="count"]')?.textContent).toBe('99+')
    expect(link('Settings, New items').querySelector('[data-part="dot"]')).toBeTruthy()
    rerender(<Bar countLabel={(n) => `${n} nouveaux`} />)
    expect(link('Orders, 120 nouveaux')).toBeTruthy()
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

  it('sidebar/no-direct-feedback: a change starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<Bar />)
    await userEvent.click(link('Orders, 120 new'))
    expect(vibrate).not.toHaveBeenCalled()
  })
})
