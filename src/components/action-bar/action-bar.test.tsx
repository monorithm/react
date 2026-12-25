// The tests of the Action bar. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/action-bar.browser.test.tsx) measures the layout.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { Button } from '../button/button'
import { ActionBar, type ActionBarProps } from './action-bar'
import { MIN_HEIGHT } from './action-bar.keyboard'

const contract = loadContract('action-bar')
const Bar = (props: Partial<ActionBarProps>) => (
  <ActionBar secondary={<Button variant="ghost">Cancel</Button>} primary={<Button variant="primary">Save</Button>} {...props} />
)
const bar = () => document.querySelector('[data-mono="action-bar"]') as HTMLElement

/** jsdom has no ResizeObserver. The function tells each observer that the size of its element changed. */
function stubResize(): (changed: Element) => void {
  const reads = new Map<() => void, Set<Element>>()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      #read: () => void
      constructor(read: () => void) {
        this.#read = read
        reads.set(read, new Set())
      }
      observe(element: Element) {
        reads.get(this.#read)?.add(element)
      }
      disconnect() {
        reads.delete(this.#read)
      }
    },
  )
  return (changed) => {
    for (const [read, elements] of reads) if (elements.has(changed)) read()
  }
}
/** The bar looks in the next frame. */
const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))

afterEach(() => vi.unstubAllGlobals())

describe('ActionBar', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'order', 'row', 'stack', 'container', 'one-primary', 'start', 'wrap', 'bottom', 'flush', 'keyboard-inset', 'tab-bar', 'focus-hidden', 'role',
        'density', 'direction', 'no-moment', 'forced-colors', 'tv', 'car', 'watch', 'xr',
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

  it('action-bar/start: only an action with no text next to it has the size of the column', () => {
    const undo = <Button size="sm">Undo</Button>
    const { rerender } = render(<Bar start={undo} />)
    const isText = () => bar().querySelector('[data-part="start"]')?.hasAttribute('data-text')
    expect(isText()).toBe(false)
    for (const start of ['Saved', <>Saved {undo}</>, ['Saved ', <b key="b">now</b>], <span key="s">Saved {undo}</span>]) {
      rerender(<Bar start={start} />)
      expect(isText()).toBe(true)
    }
    rerender(<Bar start={<>{undo}</>} />)
    expect(isText()).toBe(false)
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
    expect(bar().className).toContain('bottom-[max(0px,var(--ab-keyboard,0px)')
    // The keyboard leaves less than 320 px of the window: the bar is at the end of the content (action-bar/bottom).
    expect(contract.geometry['bar.min-window-height']?.value).toBe(MIN_HEIGHT)
    for (const [free, position] of [[MIN_HEIGHT, ''], [MIN_HEIGHT - 1, 'static'], [MIN_HEIGHT + 1, '']] as const) {
      viewport.height = free
      act(() => void viewport.dispatchEvent(new Event('resize')))
      expect(bar().style.position).toBe(position)
    }
    viewport.scale = 2
    act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(bar().style.getPropertyValue('--ab-keyboard')).toBe('')
  })

  it('action-bar/keyboard-inset: a bar in a panel that scrolls gets the space from the panel to the bottom edge of the window', () => {
    let bottom = window.innerHeight - 56
    const resize = stubResize()
    // jsdom has no layout: the panel ends 56 px above the bottom edge.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 390, bottom))
    const { rerender } = render(<div style={{ overflowY: 'auto' }}><Bar placement="bottom" /></div>)
    expect(bar().style.getPropertyValue('--ab-below')).toBe('56px')
    // The bar next to the panel goes away.
    bottom = window.innerHeight
    resize(bar().parentElement as Element)
    expect(bar().style.getPropertyValue('--ab-below')).toBe('0px')
    // The panel moves with the page.
    bottom = window.innerHeight - 20
    fireEvent.scroll(window)
    expect(bar().style.getPropertyValue('--ab-below')).toBe('20px')
    rerender(<div style={{ overflowY: 'auto' }}><Bar placement="inline" /></div>)
    expect(bar().style.getPropertyValue('--ab-below')).toBe('')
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

  it('action-bar/focus-hidden: when the bar or the screen keyboard becomes higher, the control with the focus stays above the bar', async () => {
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight - 260, offsetTop: 0, scale: 1 })
    vi.stubGlobal('visualViewport', viewport)
    const resize = stubResize()
    const scroll = vi.fn()
    document.documentElement.scrollBy = scroll
    render(
      <>
        <textarea aria-label="Note" />
        <Bar placement="bottom" />
      </>,
    )
    const place = { bar: 400, top: 340, height: 44 }
    bar().getBoundingClientRect = () => new DOMRect(0, place.bar, 390, 100)
    const field = screen.getByRole('textbox')
    field.getBoundingClientRect = () => new DOMRect(0, place.top, 390, place.height)
    field.focus()
    resize(bar())
    await frame()
    expect(scroll).not.toHaveBeenCalled()
    // The bar shows the text "Saved".
    place.bar = 368
    resize(bar())
    await waitFor(() => expect(scroll.mock.calls).toEqual([[{ top: 384 + 8 - 368, behavior: 'instant' }]]))
    // The keyboard of a text is higher than the keyboard of a number.
    scroll.mockClear()
    place.bar = 356
    viewport.height = window.innerHeight - 304
    act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(scroll.mock.calls).toEqual([[{ top: 384 + 8 - 356, behavior: 'instant' }]])
    // A text that is higher than the free space does not move while a part of it shows.
    scroll.mockClear()
    Object.assign(place, { top: 100, height: 600 })
    resize(bar())
    await frame()
    expect(scroll).not.toHaveBeenCalled()
    place.top = 380
    resize(bar())
    await waitFor(() => expect(scroll.mock.calls).toEqual([[{ top: 380 - 8, behavior: 'instant' }]]))
  })

  it('action-bar/focus-hidden: the page keeps the text cursor above each bar, and it gets the scroll padding of the app back', () => {
    const page = document.documentElement
    page.style.scrollPaddingBottom = '12px'
    // jsdom has no layout and no Tailwind: the bar has a height of 100 px and stays 56 px above the bottom edge.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    const edge = { position: 'sticky', bottom: '56px' } as const
    const { rerender, unmount } = render(<><Bar placement="bottom" style={edge} /><Bar placement="bottom" style={{ ...edge, bottom: '0px' }} /></>)
    expect(page.style.scrollPaddingBottom).toBe('164px')
    rerender(<><Bar placement="inline" style={edge} /><Bar placement="bottom" style={{ ...edge, bottom: '0px' }} /></>)
    expect(page.style.scrollPaddingBottom).toBe('108px')
    unmount()
    expect(page.style.scrollPaddingBottom).toBe('12px')
    page.style.scrollPaddingBottom = ''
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
