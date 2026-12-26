// The tests of the Tooltip. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/tooltip.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type HTMLAttributes, type Ref, useState } from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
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
const DELAY = tokens['duration.tooltip-delay'].value.value
/** Moves the pointer onto an element, with the timers of the test. */
const enter = (el: Element, pointer: PointerEventInit = {}) => fireEvent.pointerOver(el, { pointerType: 'mouse', ...pointer })
/** The time of a hover, or a part of it. */
const wait = (ms: number = DELAY) => act(() => void vi.advanceTimersByTime(ms))
/** Moves the pointer onto an element and waits for its tip. */
const hover = (el: Element, pointer?: PointerEventInit) => {
  enter(el, pointer)
  wait()
}
const named = (name: string) => screen.getByRole('button', { name })
/** Two buttons, each one with its tip. */
const Pair = ({ onOpenChange }: { onOpenChange?: (name: string, open: boolean) => void }) => (
  <>
    {['Bold', 'Italic'].map((name) => (
      <Tooltip key={name} label={`${name} text`} onOpenChange={(open) => onOpenChange?.(name, open)}>
        <Button>{name}</Button>
      </Tooltip>
    ))}
  </>
)

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Tooltip', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'name', 'icon-only', 'use', 'no-control', 'delay', 'focus', 'hover-only', 'stay', 'escape', 'press', 'keys', 'look', 'density', 'position',
        'wrap', 'layer', 'direction', 'motion', 'motion-reduced', 'no-moment', 'surfaces', 'xr',
      ].map((id) => `tooltip/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('tooltip/role: the tip is a tooltip, and it is the description of the trigger', async () => {
    const user = userEvent.setup()
    render(<Sidebar />)
    expect(button().hasAttribute('aria-describedby')).toBe(false)
    await user.tab()
    expect(button().getAttribute('aria-describedby')).toBe(tip()?.id)
    expect(tip()?.textContent).toBe('Toggle the sidebar Ctrl B')
  })

  it('tooltip/role: the text is the description from the moment of the focus, also when no tip shows', () => {
    const trigger = (description: string) => screen.queryByRole('button', { name: 'Sidebar', description })
    render(<Sidebar />)
    // The app moves the focus: no tip shows. A screen reader reads the description when the focus comes.
    act(() => button().focus())
    expect([tip(), trigger('Toggle the sidebar Ctrl B')]).toEqual([null, button()])
    // The user moves the focus: the key is still down. Then the tip shows, and it has the same id.
    act(() => button().blur())
    expect([trigger(''), document.querySelector('[hidden]')]).toEqual([button(), null])
    fireEvent.keyDown(document.body, { key: 'Tab' })
    act(() => button().focus())
    const id = button().getAttribute('aria-describedby')
    expect([tip(), trigger('Toggle the sidebar Ctrl B')]).toEqual([null, button()])
    fireEvent.keyUp(button(), { key: 'Tab' })
    expect([tip()?.id, button().getAttribute('aria-describedby'), document.querySelectorAll(`[id="${id}"]`).length]).toEqual([id, id, 1])
    // Escape hides the tip. The description stays with the focus.
    fireEvent.keyDown(button(), { key: 'Escape' })
    expect([tip(), trigger('Toggle the sidebar Ctrl B')]).toEqual([null, button()])
  })

  it('tooltip/focus: a key that does not move the focus shows no tip, also two keys together', () => {
    render(<Sidebar />)
    act(() => button().focus())
    for (const send of [fireEvent.keyDown, fireEvent.keyUp]) for (const key of ['Shift', 'ArrowDown']) send(button(), { key })
    expect(tip()).toBeNull()
    // The next key that moves the focus to the trigger shows it.
    act(() => button().blur())
    act(() => button().focus())
    fireEvent.keyUp(button(), { key: 'ArrowDown' })
    expect(tip()).toBeTruthy()
  })

  it('tooltip/layer: in a popover of the browser, the tip is a part of that popover', () => {
    const { container } = render(
      <div popover="auto">
        <Sidebar defaultOpen />
      </div>,
    )
    // A press out of such a popover closes it. A press on the tip must not close it.
    expect(document.querySelector('[role="tooltip"]')?.closest('[popover="auto"]')).toBe(container.firstChild)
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

  it('tooltip/icon-only: a control that shows only an icon has a tip with its name; a tooltip of the app replaces it', () => {
    vi.useFakeTimers()
    const { rerender } = render(<IconButton label="Sidebar" icon={<IconSidebar />} />)
    hover(button())
    expect(tip()?.textContent).toBe('Sidebar')
    rerender(<div />)
    rerender(<Sidebar />)
    hover(button())
    expect(screen.getAllByRole('tooltip').map((el) => el.textContent)).toEqual(['Toggle the sidebar Ctrl B'])
  })

  it('tooltip/delay: the tip shows after the hover time of the language, not before', () => {
    expect(DELAY).toBe(500)
    vi.useFakeTimers()
    render(<Sidebar />)
    enter(button())
    wait(DELAY - 1)
    expect(tip()).toBeNull()
    wait(1)
    expect(tip()).toBeTruthy()
  })

  it('tooltip/delay: a pointer that goes out before the end of the time shows no tip', () => {
    vi.useFakeTimers()
    render(<Pair />)
    enter(named('Bold'))
    wait(DELAY - 1)
    // The time starts again on the next trigger.
    enter(named('Italic'))
    wait(DELAY - 1)
    expect(tip()).toBeNull()
    wait(1)
    expect(tip()?.textContent).toBe('Italic text')
    // Out of the window, there is no next element.
    fireEvent.pointerOut(named('Italic'), { relatedTarget: null })
    expect(tip()).toBeNull()
  })

  it('tooltip/delay: only one tip shows at a time, and a tip of the focus stays when the pointer comes and goes', () => {
    vi.useFakeTimers()
    const calls: string[] = []
    render(<Pair onOpenChange={(name, open) => calls.push(`${name} ${open}`)} />)
    fireEvent.keyUp(named('Bold'), { key: 'Tab' })
    expect(tip()?.textContent).toBe('Bold text')
    hover(named('Bold'))
    enter(document.body)
    expect([tip()?.textContent, calls]).toEqual(['Bold text', ['Bold true']])
    hover(named('Italic'))
    expect(screen.getAllByRole('tooltip').map((el) => el.textContent)).toEqual(['Italic text'])
    enter(document.body)
    expect(tip()).toBeNull()
    expect(calls).toEqual(['Bold true', 'Bold false', 'Italic true', 'Italic false'])
  })

  it('tooltip/delay: a tip that shows at the first render goes away when a different tip shows', () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn()
    render(
      <>
        <Sidebar defaultOpen onOpenChange={onOpenChange} />
        <Pair />
      </>,
    )
    expect([tip()?.textContent, onOpenChange.mock.calls]).toEqual(['Toggle the sidebar Ctrl B', []])
    hover(named('Bold'))
    expect(screen.getAllByRole('tooltip').map((el) => el.textContent)).toEqual(['Bold text'])
    expect(onOpenChange.mock.calls).toEqual([[false]])
  })

  it('tooltip/stay: the tip stays while the pointer is on it, and it goes away when the pointer goes out', () => {
    vi.useFakeTimers()
    render(<Sidebar />)
    hover(button())
    enter(tip()?.firstElementChild as Element)
    wait()
    expect(tip()).toBeTruthy()
    enter(document.body)
    expect(tip()).toBeNull()
  })

  it('tooltip/stay: a press on the tip is not a press on the parents of its trigger, and the focus does not move', () => {
    vi.useFakeTimers()
    const pressed = vi.fn()
    render(
      <div onPointerDown={pressed} onMouseDown={pressed} onClick={pressed}>
        <Sidebar />
      </div>,
    )
    hover(button())
    const on = tip()?.firstElementChild as Element
    fireEvent.pointerDown(on)
    // A default that is prevented keeps the focus.
    expect(fireEvent.mouseDown(on)).toBe(false)
    fireEvent.click(on)
    expect([pressed.mock.calls.length, Boolean(tip())]).toEqual([0, true])
    fireEvent.click(button())
    expect(pressed).toHaveBeenCalledTimes(1)
  })

  it('tooltip/stay: in a trigger that contains a trigger, only the nearest one shows its tip', () => {
    vi.useFakeTimers()
    render(
      <Tooltip label="The row of the invoice">
        <div data-testid="row">
          <span>Invoice</span>
          <IconButton label="Delete" icon={<IconSidebar />} />
        </div>
      </Tooltip>,
    )
    hover(screen.getByText('Invoice'))
    expect(tip()?.textContent).toBe('The row of the invoice')
    hover(named('Delete').querySelector('svg') as Element)
    expect(screen.getAllByRole('tooltip').map((el) => el.textContent)).toEqual(['Delete'])
    hover(screen.getByText('Invoice'))
    expect(screen.getAllByRole('tooltip').map((el) => el.textContent)).toEqual(['The row of the invoice'])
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

  it('tooltip/focus: each key that moves the focus shows the tip, for example an arrow key in a toolbar', () => {
    render(<Pair />)
    for (const key of ['ArrowRight', 'Home', 'End', 'PageDown', 'F6', 'Tab']) {
      fireEvent.keyDown(named('Bold'), { key })
      fireEvent.blur(named('Bold'), { relatedTarget: named('Italic') })
      fireEvent.keyUp(named('Italic'), { key })
      expect([key, tip()?.textContent]).toEqual([key, 'Italic text'])
      fireEvent.focusOut(named('Italic'), { relatedTarget: document.body })
      expect([key, tip()]).toEqual([key, null])
    }
  })

  it('tooltip/focus: a focus that the app moves shows no tip, also when a key starts the action', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button type="button" onKeyDown={(event) => ['Enter', 'Escape'].includes(event.key) && button().focus()}>
          Close
        </button>
        <Sidebar />
      </>,
    )
    act(() => button().focus())
    expect([document.activeElement, tip()]).toEqual([button(), null])
    for (const key of ['{Enter}', '{Escape}']) {
      act(() => named('Close').focus())
      await user.keyboard(key)
      expect([key, document.activeElement, tip()]).toEqual([key, button(), null])
    }
    // The focus is there already: a key that does not move it shows no tip.
    await user.keyboard('{ArrowDown}{Home}')
    expect(tip()).toBeNull()
  })

  it('tooltip/focus: a pointer press shows no tip', async () => {
    const user = userEvent.setup()
    render(<Sidebar />)
    await user.pointer({ keys: '[MouseLeft]', target: button() })
    expect([document.activeElement, tip()]).toEqual([button(), null])
  })

  it('tooltip/hover-only: a finger and a drag show no tip', () => {
    vi.useFakeTimers()
    render(<Sidebar />)
    hover(button(), { pointerType: 'touch' })
    expect(tip()).toBeNull()
    hover(button(), { buttons: 1 })
    expect(tip()).toBeNull()
    hover(button(), { pointerType: 'pen' })
    expect(tip()).toBeTruthy()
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

  it('tooltip/escape and tooltip/press: a hidden tip shows again only when the pointer comes again', () => {
    vi.useFakeTimers()
    render(<Sidebar />)
    const hides = [() => fireEvent.keyDown(document.body, { key: 'Escape' }), () => fireEvent.pointerDown(button()), () => fireEvent.click(button())]
    for (const hide of hides) {
      hover(button())
      expect(tip()).toBeTruthy()
      hide()
      // The icon can change below the pointer: the browser then tells that the pointer is on a new element.
      hover(button().querySelector('svg') as Element)
      expect(tip()).toBeNull()
      enter(document.body)
    }
    // A press before the end of the time also stops the tip.
    enter(button())
    fireEvent.pointerDown(button())
    wait()
    expect(tip()).toBeNull()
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

  it('tooltip/press: a press with a key hides a tip of the first render, also when the focus is on its trigger from the start', () => {
    vi.useFakeTimers()
    const onClick = vi.fn()
    render(
      <Tooltip label="Start here" defaultOpen>
        <Button autoFocus onClick={onClick}>
          New
        </Button>
      </Tooltip>,
    )
    expect(tip()?.textContent).toBe('Start here')
    // The browser makes a click from Enter and from Space, with no event of a pointer.
    fireEvent.click(named('New'))
    wait(1)
    expect([onClick.mock.calls.length, tip()]).toEqual([1, null])
  })

  it('tooltip/press: no tip shows while the popup of the trigger is open', () => {
    vi.useFakeTimers()
    const trigger = (open: boolean, popup = true) => (
      <Tooltip label="More actions">
        <button type="button" aria-haspopup={popup ? 'menu' : undefined} aria-expanded={open}>
          More
        </button>
      </Tooltip>
    )
    const { rerender } = render(trigger(true))
    hover(named('More'))
    expect(tip()).toBeNull()
    rerender(trigger(false))
    enter(document.body)
    hover(named('More'))
    expect(tip()).toBeTruthy()
    enter(document.body)
    // A control that shows more content in the page has no popup.
    rerender(trigger(true, false))
    hover(named('More'))
    expect(tip()).toBeTruthy()
  })

  it('tooltip/press and tooltip/role: a list of the browser keeps the pressed option when the focus comes after it, as in Firefox', () => {
    vi.useFakeTimers()
    const Cities = () => {
      const [chosen, setChosen] = useState(['Accra'])
      return (
        <Tooltip label="The cities of the shops">
          <select multiple aria-label="Cities" value={chosen} onChange={(event) => setChosen([...event.target.selectedOptions].map((option) => option.value))}>
            {['Accra', 'Kumasi', 'Tamale'].map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
        </Tooltip>
      )
    }
    render(<Cities />)
    const list = screen.getByRole<HTMLSelectElement>('listbox')
    const chosen = () => [...list.selectedOptions].map((option) => option.value)
    /** Firefox chooses the option at the start of the press, gives the focus, and tells the app at the release. */
    const press = (index: number, release: 'pointerUp' | 'pointerCancel') => {
      fireEvent.pointerDown(list)
      for (const [i, option] of [...list.options].entries()) option.selected = i === index
      act(() => list.focus())
      wait(250)
      const during = { chosen: chosen(), description: list.getAttribute('aria-describedby') }
      fireEvent[release](list)
      if (release === 'pointerUp') fireEvent.change(list)
      return during
    }
    expect(press(2, 'pointerUp')).toEqual({ chosen: ['Tamale'], description: null })
    expect(chosen()).toEqual(['Tamale'])
    // The description comes after the press.
    wait(0)
    expect(document.getElementById(list.getAttribute('aria-describedby')!)?.textContent).toBe('The cities of the shops')
    act(() => list.blur())
    expect(list.getAttribute('aria-describedby')).toBeNull()
    // The focus can go away at the release, for example to a dialog. Then no description comes.
    expect(press(1, 'pointerCancel')).toEqual({ chosen: ['Kumasi'], description: null })
    act(() => list.blur())
    wait(0)
    expect(list.getAttribute('aria-describedby')).toBeNull()
    // With the keyboard, it comes at once.
    act(() => list.focus())
    expect(list.getAttribute('aria-describedby')).not.toBeNull()
    act(() => list.blur())
    // The press of a finger ends before the focus comes.
    fireEvent.pointerDown(list, { pointerType: 'touch' })
    fireEvent.pointerUp(list, { pointerType: 'touch' })
    act(() => list.focus())
    expect(list.getAttribute('aria-describedby')).not.toBeNull()
    act(() => list.blur())
    // The menu of the system ends a press with no pointerup.
    fireEvent.pointerDown(list, { button: 2 })
    act(() => list.focus())
    expect(list.getAttribute('aria-describedby')).toBeNull()
    fireEvent.contextMenu(list)
    wait(0)
    expect(list.getAttribute('aria-describedby')).not.toBeNull()
  })

  it('tooltip/press and tooltip/role: a list keeps the pressed option when the focus comes from a different control of the same trigger', () => {
    vi.useFakeTimers()
    const Picker = ({ chosen, onChosen, ...props }: { chosen: string; onChosen: (city: string) => void }) => (
      <div data-testid="picker" {...props}>
        <input aria-label="Find a city" />
        <select size={2} aria-label="Cities" value={chosen} onChange={(event) => onChosen(event.target.value)}>
          <option>Accra</option>
          <option>Kumasi</option>
        </select>
      </div>
    )
    const Cities = () => {
      const [chosen, setChosen] = useState('Accra')
      return (
        <Tooltip label="The cities of the shops">
          <Picker chosen={chosen} onChosen={setChosen} />
        </Tooltip>
      )
    }
    render(<Cities />)
    const list = screen.getByRole<HTMLSelectElement>('listbox')
    const description = () => screen.getByTestId('picker').getAttribute('aria-describedby')
    act(() => screen.getByRole('textbox').focus())
    const id = description()
    expect(id).not.toBeNull()
    // Firefox chooses the option before the input loses the focus.
    fireEvent.pointerDown(list)
    list.value = 'Kumasi'
    act(() => list.focus())
    expect([list.value, description()]).toEqual(['Kumasi', id])
    fireEvent.pointerUp(list)
    fireEvent.change(list)
    wait(0)
    expect([list.value, description()]).toEqual(['Kumasi', id])
    act(() => list.blur())
    expect(description()).toBeNull()
  })

  it.each([
    ['list', 'element around it'],
    ['element around it', 'list'],
    ['element around it', 'field next to it'],
    ['list', 'field next to it'],
  ])('tooltip/press: a list keeps the pressed option when a tip of the first render goes away (the ref goes to the %s, and the attributes to the %s)', async (toRef, toRest) => {
    // The exit of the tip takes some time.
    let end = () => {}
    const finished = new Promise<void>((resolve) => (end = resolve))
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { value: () => [{ finished }], configurable: true })
    onTestFinished(() => void Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations'))
    interface CitiesProps extends HTMLAttributes<HTMLElement> {
      chosen: string
      ref?: Ref<HTMLElement>
    }
    const Cities = ({ chosen, ref, ...props }: CitiesProps) => {
      const of = (place: string) => ({ ...(place === toRef && { ref: ref as Ref<never> }), ...(place === toRest && props) })
      return (
        <div {...of('element around it')}>
          <input aria-label="Find a city" {...of('field next to it')} />
          <select size={2} aria-label="Cities" value={chosen} onChange={() => {}} {...of('list')}>
            <option>Accra</option>
            <option>Kumasi</option>
          </select>
        </div>
      )
    }
    render(
      <Tooltip label="The cities of the shops" defaultOpen>
        <Cities chosen="Accra" />
      </Tooltip>,
    )
    const list = screen.getByRole<HTMLSelectElement>('listbox')
    expect(tip()).not.toBeNull()
    fireEvent.pointerDown(list)
    list.value = 'Kumasi'
    await act(async () => end())
    expect(list.value).toBe('Kumasi')
    fireEvent.pointerUp(list)
    await waitFor(() => expect(tip()).toBeNull())
  })

  it('tooltip/position: the tip goes away together with its trigger, also when the component gives a new element', () => {
    vi.useFakeTimers()
    const { rerender } = render(<Sidebar />)
    hover(button())
    rerender(
      <Tooltip label="Toggle the sidebar" keys="Ctrl B">
        <Button>Sidebar</Button>
      </Tooltip>,
    )
    expect(tip()).toBeNull()
    hover(button())
    expect(tip()).toBeTruthy()
    rerender(<div />)
    expect(tip()).toBeNull()
  })

  it('tooltip/icon-only: each icon button has a tip, thus it adds no listener before its tip shows, and it removes each one after', () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.restoreAllMocks())
    render(<div />)
    const live = new Set<unknown>()
    for (const target of [window, document, document.body]) {
      const [add, remove] = [target.addEventListener.bind(target), target.removeEventListener.bind(target)]
      vi.spyOn(target, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        live.add(listener)
        if (typeof options === 'object') options.signal?.addEventListener('abort', () => live.delete(listener))
        add(type, listener, options)
      })
      vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        live.delete(listener)
        remove(type, listener, options)
      })
    }
    render(<Pair />)
    expect(live.size).toBe(0)
    hover(named('Bold'))
    expect(live.size).toBeGreaterThan(3)
    enter(document.body)
    expect([tip(), live.size]).toEqual([null, 0])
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
