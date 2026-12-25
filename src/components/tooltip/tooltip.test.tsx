// The tests of the Tooltip. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/tooltip.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconSidebar } from '@monorithm/react/icons'
import { IconButton } from '../icon-button/icon-button'
import { Tooltip, type TooltipProps } from './tooltip'

const contract = loadContract('tooltip')
const Sidebar = (props: Partial<TooltipProps> & { onClick?: () => void }) => {
  const { onClick, ...rest } = props
  return (
    <Tooltip label="Toggle the sidebar" keys="Ctrl B" {...rest}>
      <IconButton label="Sidebar" icon={<IconSidebar />} onClick={onClick} />
    </Tooltip>
  )
}
const tip = () => screen.queryByRole('tooltip')
const button = () => screen.getByRole('button', { name: 'Sidebar' })
/** Moves the mouse onto the trigger with the timers of the test. */
const enter = (el: HTMLElement) => {
  fireEvent.pointerEnter(el, { pointerType: 'mouse' })
  fireEvent.mouseEnter(el)
  fireEvent.mouseMove(el)
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Tooltip', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'name', 'use', 'no-control', 'delay', 'focus', 'hover-only', 'stay', 'escape', 'press', 'keys', 'look', 'density', 'position',
        'wrap', 'direction', 'motion', 'motion-reduced', 'no-moment', 'surfaces', 'xr',
      ].map((id) => `tooltip/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('tooltip/role: the tip is a tooltip, and it is the description of the trigger while it shows', async () => {
    const user = userEvent.setup()
    render(<Sidebar />)
    expect(button().hasAttribute('aria-describedby')).toBe(false)
    await user.tab()
    expect(button().getAttribute('aria-describedby')).toBe(tip()?.id)
    expect(tip()?.textContent).toBe('Toggle the sidebar Ctrl B')
  })

  it('tooltip/role: the trigger keeps its own description', () => {
    render(
      <Tooltip label="Toggle the sidebar" defaultOpen>
        <IconButton label="Sidebar" icon={<IconSidebar />} aria-describedby="own" />
      </Tooltip>,
    )
    expect(button().getAttribute('aria-describedby')).toBe(`own ${tip()?.id}`)
  })

  it('tooltip/role: axe finds no violation, closed and open', async () => {
    const { baseElement } = render(<Sidebar />)
    expect(await violations(baseElement)).toEqual([])
    await userEvent.setup().tab()
    expect(tip()).toBeTruthy()
    expect(await violations(baseElement)).toEqual([])
  })

  it('tooltip/name: the trigger has its own name when no tip shows', () => {
    render(<Sidebar />)
    expect(tip()).toBeNull()
    expect(button()).toBeTruthy()
  })

  it('tooltip/no-control: the tip has text only', () => {
    render(<Sidebar defaultOpen />)
    expect(tip()?.querySelector('a, button, input, select, textarea, [tabindex]')).toBeNull()
    // @ts-expect-error The label is text: an element is not permitted.
    const wrong: TooltipProps = { label: <button type="button">Copy</button>, children: <button type="button" /> }
    expect(wrong).toBeTruthy()
  })

  it('tooltip/delay: the tip shows after 500 ms of hover, not before', () => {
    vi.useFakeTimers()
    render(<Sidebar />)
    enter(button())
    act(() => void vi.advanceTimersByTime(480))
    expect(tip()).toBeNull()
    act(() => void vi.advanceTimersByTime(40))
    expect(tip()).toBeTruthy()
  })

  it('tooltip/focus: keyboard focus shows the tip immediately, and the loss of the focus hides it', async () => {
    const user = userEvent.setup()
    render(<Sidebar />)
    await user.tab()
    expect(tip()).toBeTruthy()
    await user.tab()
    expect(tip()).toBeNull()
  })

  it('tooltip/hover-only and tooltip/surfaces: with no hover, no tip shows', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const user = userEvent.setup()
    render(<Sidebar defaultOpen />)
    expect(tip()).toBeNull()
    await user.tab()
    expect(document.activeElement).toBe(button())
    expect(tip()).toBeNull()
  })

  it('tooltip/escape: Escape hides the tip, and the focus stays', async () => {
    const user = userEvent.setup()
    render(<Sidebar />)
    await user.tab()
    await user.keyboard('{Escape}')
    expect(tip()).toBeNull()
    expect(document.activeElement).toBe(button())
  })

  it('tooltip/press: a press starts the action and hides the tip', async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(<Sidebar onClick={onClick} />)
    await user.tab()
    expect(tip()).toBeTruthy()
    await user.click(button())
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(tip()).toBeNull()
  })

  it('tooltip/keys: the key comes after the label, in the mono font, and it is optional', () => {
    const { unmount } = render(<Sidebar defaultOpen />)
    const keys = tip()?.querySelector('[data-part="keys"]') as HTMLElement
    expect(keys.textContent).toBe('Ctrl B')
    expect(keys.className).toContain('font-mono')
    expect(keys.className).toContain('opacity-(--mono-opacity-hint)')
    unmount()
    render(<Sidebar defaultOpen keys={undefined} />)
    expect(tip()?.textContent).toBe('Toggle the sidebar')
  })

  it('tooltip/look and tooltip/density: the inverse colors and the caption size', () => {
    render(<Sidebar defaultOpen />)
    for (const name of ['bg-mono-fg-strong', 'text-mono-bg', 'rounded-mono-sm', 'text-mono-caption']) expect(tip()?.className).toContain(name)
  })

  it('tooltip/density and tooltip/direction: the tip gets the axes of the trigger', () => {
    render(
      <div data-theme="light" data-density="touch" data-motion="reduced" dir="rtl">
        <Sidebar defaultOpen />
      </div>,
    )
    const positioner = tip()?.closest('[data-mono="tooltip"]') as HTMLElement
    expect([positioner.dataset.theme, positioner.dataset.density, positioner.dataset.motion, positioner.dir]).toEqual(['light', 'touch', 'reduced', 'rtl'])
  })

  it('tooltip/no-moment: the tooltip emits no moment', async () => {
    const onMoment = vi.fn()
    const user = userEvent.setup()
    render(
      <MomentProvider onMoment={onMoment}>
        <Sidebar />
      </MomentProvider>,
    )
    await user.tab()
    await user.keyboard('{Escape}')
    expect(onMoment).not.toHaveBeenCalled()
  })
})
