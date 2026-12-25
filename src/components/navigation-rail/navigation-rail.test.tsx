// The tests of the Navigation rail. Each name starts with the id of a clause of ir/contracts/navigation-rail.json.
import fs from 'node:fs'
import { createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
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

  it('navigation-rail/current: a disabled destination that is the current one keeps the strong weight', () => {
    const { container } = render(<Rail current="me" />)
    const strong = [...container.querySelectorAll<HTMLElement>('[data-part="label"] > .font-mono-strong:not([aria-hidden])')].map((el) => el.textContent)
    expect([strong, link('Me').getAttribute('aria-current')]).toEqual([['Me'], 'page'])
  })

  it('navigation-rail/reselect: a press on the current destination opens its link, or tells the app when it has onReselect', () => {
    const { rerender } = render(<Rail />)
    const press = () => {
      const event = createEvent.click(link('Home'))
      fireEvent(link('Home'), event)
      return event.defaultPrevented
    }
    expect(press()).toBe(false)
    const onReselect = vi.fn()
    rerender(<Rail onReselect={onReselect} />)
    expect([press(), onReselect.mock.calls.map((c) => c[0])]).toEqual([true, ['home']])
  })

  it('navigation-rail/icon: assistive technology does not read the icon', () => {
    const { container } = render(<Rail />)
    const icons = [...container.querySelectorAll('[data-part="icon"]')]
    expect([icons.length, icons.every((el) => el.closest('[aria-hidden="true"]'))]).toEqual([5, true])
  })

  it('navigation-rail/count: the name has the label and the full count, or tells that new items wait', () => {
    const { rerender } = render(<Rail destinations={destinations.map((d) => (d.value === 'orders' ? { ...d, count: 1200, dot: undefined } : d))} />)
    expect(link('Orders, 1200 new').querySelector('[data-part="count"]')?.textContent).toBe('99+')
    // An aria-label must have the text that shows, and "99+" is not in this name. Thus the name is a hidden text.
    expect(screen.getAllByRole('link').filter((el) => el.hasAttribute('aria-label'))).toEqual([])
    rerender(<Rail />)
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

  it('navigation-rail/focus-stays: a destination that becomes disabled keeps the focus, and one that goes away gives it to the current one', () => {
    const router: NavigationRailProps['render'] = (props) => <a {...props} />
    const { rerender } = render(<Rail render={router} />)
    link('News, New items').focus()
    rerender(<Rail render={router} destinations={destinations.map((d) => (d.value === 'news' ? { ...d, disabled: true } : d))} />)
    expect(document.activeElement).toBe(link('News, New items'))
    rerender(<Rail render={router} destinations={destinations.filter((d) => d.value !== 'news')} />)
    expect(document.activeElement).toBe(link('Home'))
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

  it('navigation-rail/no-direct-feedback: a change starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Rail />)
    await userEvent.click(link('Create'))
    feedback.expectNone()
  })
})
