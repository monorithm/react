// The tests of the Tooltip. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/tooltip.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconSidebar } from '@monorithm/react/icons'
import { tokens } from '@monorithm/react/tokens/values'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { BottomSheet } from '../bottom-sheet/bottom-sheet'
import { Button } from '../button/button'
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
        'wrap', 'layer', 'direction', 'motion', 'motion-reduced', 'no-moment', 'surfaces', 'xr',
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

  it('tooltip/role: a disabled trigger that has the same text as its reason has one description', () => {
    const publish = (reason?: string) => (
      <Tooltip label="Add an item first" defaultOpen>
        <Button disabled disabledReason={reason}>
          Publish
        </Button>
      </Tooltip>
    )
    const texts = () => (screen.getByRole('button', { name: 'Publish' }).getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    const { rerender } = render(publish('Add an item first'))
    expect(tip()).toBeTruthy()
    expect(texts()).toEqual(['Add an item first'])
    // A different reason, or no reason: the text of the tip is also a description.
    rerender(publish('The list is empty'))
    expect(texts().sort()).toEqual(['Add an item first', 'The list is empty'])
    rerender(publish())
    expect(texts()).toEqual(['Add an item first'])
  })

  it('tooltip/role: the ref, the id, and the data attributes arrive at the trigger', () => {
    const cleanup = vi.fn()
    const ref = vi.fn(() => cleanup)
    const { unmount } = render(<Sidebar ref={ref} id="own" data-testid="sidebar" className="mine" />)
    expect(ref.mock.calls).toEqual([[button()]])
    expect([button().id, button().dataset.testid, button().classList.contains('mine')]).toEqual(['own', 'sidebar', true])
    unmount()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(ref).toHaveBeenCalledTimes(1)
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

  it('tooltip/delay: the tip shows after the hover time of the language, not before', () => {
    const delay = tokens['duration.tooltip-delay'].value.value
    expect(delay).toBe(500)
    vi.useFakeTimers()
    render(<Sidebar />)
    enter(button())
    act(() => void vi.advanceTimersByTime(delay - 20))
    expect(tip()).toBeNull()
    act(() => void vi.advanceTimersByTime(40))
    expect(tip()).toBeTruthy()
  })

  it('tooltip/layer: a tip in the page and a tip in a bottom sheet have the layer of their place', () => {
    const layer = () => tip()?.closest('[data-mono="tooltip"]')?.className
    const { unmount } = render(<Sidebar defaultOpen />)
    expect(layer()).toContain('z-(--mono-layer-popover)')
    unmount()
    render(
      <BottomSheet defaultOpen history={false} title="Filters">
        <Sidebar defaultOpen />
      </BottomSheet>,
    )
    expect(layer()).toContain('z-(--mono-layer-dialog)')
    expect(layer()).not.toContain('z-(--mono-layer-popover)')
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

  it('tooltip/escape: Escape hides only the tip, also when the focus is in a field of a dialog', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <BottomSheet defaultOpen history={false} title="Filters">
        <input aria-label="Name" />
        <Sidebar defaultOpen onOpenChange={onOpenChange} />
      </BottomSheet>,
    )
    const name = screen.getByLabelText('Name')
    await vi.waitFor(() => expect(document.activeElement).not.toBe(document.body))
    act(() => name.focus())
    await user.keyboard('Bicycle')
    expect(tip()).toBeTruthy()
    // The key stops the composition of an input method. It is not for the tip.
    fireEvent.keyDown(name, { key: 'Escape', isComposing: true })
    expect(tip()).toBeTruthy()
    await user.keyboard('{Escape}')
    expect([tip(), onOpenChange.mock.calls, document.activeElement, (name as HTMLInputElement).value]).toEqual([null, [[false]], name, 'Bicycle'])
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeTruthy()
    // The next Escape is for the dialog.
    await user.keyboard('{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull())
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

  it('tooltip/keys: the key is in the description also when the label is the reason of a disabled trigger', async () => {
    render(
      <Tooltip label="Add an item first" keys="Ctrl S">
        <Button disabled disabledReason="Add an item first">
          Save
        </Button>
      </Tooltip>,
    )
    await userEvent.tab()
    const ids = document.activeElement?.getAttribute('aria-describedby')?.split(' ') ?? []
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual(['Ctrl S', 'Add an item first'])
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

  it('tooltip/no-moment: the tooltip emits no moment, and starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const onMoment = vi.fn()
    const user = userEvent.setup()
    render(
      <MomentProvider onMoment={onMoment}>
        <Sidebar />
      </MomentProvider>,
    )
    await user.tab()
    expect(tip()).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(onMoment).not.toHaveBeenCalled()
    feedback.expectNone()
  })
})
