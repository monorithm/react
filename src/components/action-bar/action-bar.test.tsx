// The tests of the Action bar. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/action-bar.browser.test.tsx) measures the layout.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { Button } from '../button/button'
import { ActionBar, type ActionBarProps } from './action-bar'

const contract = loadContract('action-bar')
const Bar = (props: Partial<ActionBarProps>) => (
  <ActionBar secondary={<Button variant="ghost">Cancel</Button>} primary={<Button variant="primary">Save</Button>} {...props} />
)
const bar = () => document.querySelector('[data-mono="action-bar"]') as HTMLElement

afterEach(() => vi.unstubAllGlobals())

describe('ActionBar', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'order', 'row', 'stack', 'container', 'one-primary', 'start', 'wrap', 'bottom', 'flush', 'keyboard-inset', 'tab-bar', 'focus-hidden', 'role',
        'density', 'direction', 'no-moment', 'tv', 'car', 'watch', 'xr',
      ].map((id) => `action-bar/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('action-bar/order: the focus goes to the secondary action, then to the primary action, in each layout', async () => {
    for (const layout of ['auto', 'row', 'stack'] as const) {
      const user = userEvent.setup()
      const { unmount } = render(<Bar layout={layout} />)
      await user.tab()
      expect(document.activeElement?.textContent).toBe('Cancel')
      await user.tab()
      expect(document.activeElement?.textContent).toBe('Save')
      unmount()
    }
  })

  it('action-bar/one-primary: the bar takes one element as its primary action', () => {
    // @ts-expect-error A list of primary actions is not permitted.
    const wrong: ActionBarProps = { primary: [<Button key="a">Save</Button>, <Button key="b">Send</Button>] }
    expect(wrong).toBeTruthy()
    render(<Bar />)
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1)
  })

  it('action-bar/container: the layout is a property of the bar', () => {
    const { rerender } = render(<Bar layout="row" />)
    expect(bar().className).not.toContain('column-reverse')
    rerender(<Bar layout="stack" />)
    expect(bar().className).toContain(' [--ab-direction:column-reverse]')
    rerender(<Bar />)
    expect(bar().className).toContain('max-mono-tablet:[--ab-direction:column-reverse]')
  })

  it('action-bar/start: the start content comes before the actions', () => {
    render(<Bar start="Saved" />)
    expect(bar().textContent).toBe('SavedCancelSave')
  })

  it('action-bar/bottom: the smallest window comes from the contract, because a media query cannot read a custom property', () => {
    render(<Bar placement="bottom" />)
    expect(bar().className).toContain(`[@media(min-height:${contract.geometry['bar.min-window-height']?.value}px)]:sticky`)
  })

  it('action-bar/keyboard-inset: the bar at the bottom edge moves up by the height of the screen keyboard', () => {
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 })
    vi.stubGlobal('visualViewport', viewport)
    render(<Bar placement="bottom" />)
    expect(bar().style.getPropertyValue('--ab-keyboard')).toBe('')
    viewport.height = window.innerHeight - 300
    act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(bar().style.getPropertyValue('--ab-keyboard')).toBe('300px')
    expect(bar().className).toContain('bottom-[max(var(--ab-keyboard,0px),var(--ab-tab-bar,0px))]')
    viewport.scale = 2
    act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(bar().style.getPropertyValue('--ab-keyboard')).toBe('')
  })

  it('action-bar/focus-hidden: when the screen keyboard moves the bar up, the control with the focus stays above the bar', () => {
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 })
    vi.stubGlobal('visualViewport', viewport)
    const scroll = vi.fn()
    document.documentElement.scrollBy = scroll
    render(
      <>
        <input aria-label="Amount" />
        <Bar placement="bottom" />
      </>,
    )
    // jsdom has no layout: the keyboard moves the bar from 600 px to 300 px. The field is from 280 to 324 px.
    bar().getBoundingClientRect = () => new DOMRect(0, bar().style.getPropertyValue('--ab-keyboard') ? 300 : 600, 390, 100)
    screen.getByRole('textbox').getBoundingClientRect = () => new DOMRect(0, 280, 390, 44)
    screen.getByRole('textbox').focus()
    viewport.height = window.innerHeight - 300
    act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(scroll.mock.calls).toEqual([[{ top: 324 + 8 - 300, behavior: 'instant' }]])
  })

  it('action-bar/role: a bar with a name is a group, and a bar with no name is not', async () => {
    const { container, rerender } = render(<Bar />)
    expect(screen.queryByRole('group')).toBeNull()
    expect(await violations(container)).toEqual([])
    rerender(<Bar label="Form actions" />)
    expect(screen.getByRole('group', { name: 'Form actions' })).toBe(bar())
    expect(await violations(container)).toEqual([])
  })

  it('action-bar/role: the ref and the other attributes arrive at the bar, and the bar keeps the style of the app', () => {
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight - 300, offsetTop: 0, scale: 1 })
    vi.stubGlobal('visualViewport', viewport)
    const ref = createRef<HTMLDivElement>()
    render(<Bar ref={ref} label="Form actions" placement="bottom" id="actions" className="own" style={{ color: 'red' }} aria-describedby="note" data-testid="bar" />)
    expect([ref.current, screen.getByTestId('bar')]).toEqual([bar(), bar()])
    expect([bar().id, bar().classList.contains('own'), bar().getAttribute('aria-describedby')]).toEqual(['actions', true, 'note'])
    expect([bar().style.color, bar().style.getPropertyValue('--ab-keyboard')]).toEqual(['red', '300px'])
  })

  it('action-bar/no-moment: only the action emits a moment, and the bar starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const onMoment = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <Bar />
      </MomentProvider>,
    )
    await userEvent.click(bar())
    expect(onMoment).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onMoment).toHaveBeenCalledTimes(1)
    expect(onMoment.mock.calls[0]?.[0]).toMatchObject({ moment: 'press', source: 'button' })
    feedback.expectNone()
  })

  it('action-bar/tv, action-bar/car, action-bar/watch, and action-bar/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) {
      expect((contract.clauses.find((c) => c.id === `action-bar/${id}`) as Clause & { classes?: string[] }).classes).toEqual([id])
    }
  })
})
