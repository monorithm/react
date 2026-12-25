// The tests of the Navigation rail. Each name starts with the id of a clause of ir/contracts/navigation-rail.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconBell, IconBox, IconCreate, IconHome, IconUser } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { NavigationRail, type NavigationRailDestination, type NavigationRailProps } from '.'

const contract = loadContract('navigation-rail')
const sources = ['src/components/navigation-rail/navigation-rail.test.tsx', 'test/browser/navigation-rail.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const destinations: NavigationRailDestination[] = [
  { value: 'home', label: 'Home', icon: <IconHome />, href: '#home' },
  { value: 'create', label: 'Create', icon: <IconCreate />, href: '#create' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders', count: 12 },
  { value: 'news', label: 'News', icon: <IconBell />, href: '#news', dot: 'New items' },
  { value: 'me', label: 'Me', icon: <IconUser />, disabled: true, disabledReason: 'Sign in first' },
]
const Rail = (props: Partial<NavigationRailProps>) => <NavigationRail label="Main" destinations={destinations} current="home" primary="create" {...props} />
const link = (name: string) => screen.getByRole('link', { name })

describe('Navigation rail', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('navigation-rail/role: a landmark with a link for each destination, and axe finds no violation', async () => {
    const { container } = render(<Rail />)
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')).toHaveLength(5)
    expect(link('Home')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('navigation-rail/current: one destination is the current page', () => {
    const { container } = render(<Rail />)
    expect([...container.querySelectorAll('[aria-current="page"]')]).toEqual([link('Home')])
  })

  it('navigation-rail/count: the name has the label and the count, or tells that new items wait', () => {
    render(<Rail />)
    expect(link('Orders, 12 new').querySelector('[data-part="count"]')?.textContent).toBe('12')
    expect(link('News, New items').querySelector('[data-part="dot"]')).toBeTruthy()
  })

  it('navigation-rail/keyboard: Enter opens the focused destination, also with no href', async () => {
    const onSelect = vi.fn()
    render(<NavigationRail label="Main" current="a" onSelect={onSelect} destinations={[{ value: 'a', label: 'A', icon: <IconHome /> }, { value: 'b', label: 'B', icon: <IconBox /> }]} />)
    await userEvent.tab()
    await userEvent.tab()
    expect(document.activeElement).toBe(link('B'))
    await userEvent.keyboard('{Enter}')
    expect(onSelect.mock.calls.map((c) => c[0])).toEqual(['b'])
  })

  it('navigation-rail/disabled: a disabled destination opens no screen and tells the cause', async () => {
    const onSelect = vi.fn()
    render(<Rail onSelect={onSelect} />)
    await userEvent.click(link('Me'))
    expect(onSelect).not.toHaveBeenCalled()
    expect(link('Me').getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(link('Me').getAttribute('aria-describedby') ?? '')?.textContent).toBe('Sign in first')
  })

  it('navigation-rail/moment: a change emits select; the current and a disabled destination emit none', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Rail />
      </MomentProvider>,
    )
    await userEvent.click(link('Home'))
    await userEvent.click(link('Me'))
    expect(events).toEqual([])
    await userEvent.click(link('Create'))
    expect(events).toEqual([{ moment: 'select', variant: undefined, source: 'navigation-rail' }])
  })

  it('navigation-rail/no-direct-feedback: a change starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<Rail />)
    await userEvent.click(link('Create'))
    expect(vibrate).not.toHaveBeenCalled()
  })
})
