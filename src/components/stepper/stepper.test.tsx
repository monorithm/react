// The tests of the Stepper. Each name starts with the id of a clause of ir/contracts/stepper.json. The browser test
// (test/browser/stepper.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, StrictMode, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Form } from '../form'
import { OptionGroup } from '../option-group'
import { Stepper, type StepperProps } from './stepper'

const contract = loadContract('stepper')

const Quantity = (props: Partial<StepperProps>) => <Stepper label="Quantity" min={1} max={9} locale="en" {...props} />

const group = (name = 'Quantity') => screen.getByRole('group', { name })
const down = (name = 'Quantity') => screen.getByRole('button', { name: `Decrease ${name}` })
const up = (name = 'Quantity') => screen.getByRole('button', { name: `Increase ${name}` })
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`)
const shown = () => part('value')?.textContent
const isOff = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true'
const reset = async (form: HTMLFormElement) => {
  await act(async () => {
    form.reset()
    await new Promise((done) => setTimeout(done))
  })
}

describe('Stepper', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'stepper/role', 'stepper/name', 'stepper/use', 'stepper/keyboard', 'stepper/limits', 'stepper/live', 'stepper/target', 'stepper/look',
      'stepper/value', 'stepper/minus', 'stepper/focus', 'stepper/direction', 'stepper/motion', 'stepper/error', 'stepper/moment', 'stepper/no-direct-feedback',
      'stepper/disabled', 'stepper/form',
    ])
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('stepper/role: axe finds no violation in each state', async () => {
    const { container } = render(
      <div>
        <Quantity />
        <Quantity label="Guests" defaultValue={9} help="A room has 9 beds." />
        <Quantity label="Nights" error="Select 2 nights or more." />
        <Quantity label="Rooms" disabled disabledReason="Select a date first." />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('stepper/role: a group with its name, and the decrease button, the number, and the increase button in it', () => {
    render(<Quantity defaultValue={3} />)
    expect([...group().children]).toEqual([down(), part('value'), up()])
    expect(shown()).toBe('3')
    expect(group().closest('[data-mono="stepper"]')).not.toBeNull()
    expect(group().hasAttribute('aria-describedby')).toBe(false)
  })

  it('stepper/role: the help text, the error, or the cause is the description of the group, after the text of the caller', () => {
    const props = { help: 'A box has 9 places.', 'aria-describedby': 'note' }
    const tree = (more: Partial<StepperProps>) => (
      <>
        <p id="note">Free delivery.</p>
        <Quantity {...props} {...more} />
      </>
    )
    const { rerender } = render(tree({}))
    const described = (text: string) => screen.getByRole('group', { name: 'Quantity', description: `Free delivery. ${text}` })
    expect(described('A box has 9 places.')).toBeTruthy()
    rerender(tree({ error: 'Only 2 are left.' }))
    expect(described('Only 2 are left.')).toBeTruthy()
    rerender(tree({ disabled: true, disabledReason: 'Select a size first.' }))
    expect(described('Select a size first.')).toBeTruthy()
  })

  it('stepper/name: the name of a button is its action and the label, also when the label is a node', () => {
    render(<Quantity label={<em>Guests</em>} />)
    expect(group('Guests').contains(down('Guests'))).toBe(true)
    expect(up('Guests').querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(part('label')?.textContent).toBe('Guests')
  })

  it('stepper/name: a label that is a text is in the name, thus the tip of the button shows the full name', async () => {
    render(<Quantity label="Rooms" />)
    expect(screen.getAllByRole('button').map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-labelledby')])).toEqual([
      ['Decrease Rooms', null],
      ['Increase Rooms', null],
    ])
    await userEvent.tab()
    expect(await screen.findByRole('tooltip')).toHaveProperty('textContent', 'Decrease Rooms')
  })

  it('stepper/name: the texts of the app are the full names of the buttons', () => {
    render(<Quantity label="Menge" decreaseLabel="Menge verringern" increaseLabel={'Menge erh\u00f6hen'} />)
    expect(screen.getAllByRole('button').map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-labelledby')])).toEqual([
      ['Menge verringern', null],
      ['Menge erh\u00f6hen', null],
    ])
    expect(screen.getByRole('button', { name: 'Menge verringern' })).toBeTruthy()
  })

  it('stepper/use: a rule for the screen, not for one component (review)', () => {
    expect(contract.clauses.find((c) => c.id === 'stepper/use')?.level).toBe('SHOULD')
  })

  it('stepper/keyboard: Tab goes to each button; Enter and Space press; the focus stays on the button at a limit', async () => {
    render(<Quantity defaultValue={8} />)
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(down())
    await user.keyboard(' ')
    expect(shown()).toBe('7')
    await user.tab()
    expect(document.activeElement).toBe(up())
    await user.keyboard('{Enter}{Enter}{Enter}')
    expect([shown(), isOff(up()), document.activeElement === up()]).toEqual(['9', true, true])
  })

  it('stepper/keyboard: a focus on the group goes to the first available button', () => {
    const ref = createRef<HTMLDivElement>()
    const { rerender } = render(<Quantity ref={ref} defaultValue={3} />)
    expect(ref.current).toBe(group())
    const focused = () => {
      act(() => {
        ;(document.activeElement as HTMLElement).blur()
        ref.current?.focus()
      })
      return document.activeElement
    }
    expect(focused()).toBe(down())
    rerender(<Quantity ref={ref} value={1} />)
    expect(focused()).toBe(up())
    rerender(<Quantity ref={ref} value={9} />)
    expect(focused()).toBe(down())
    rerender(<Quantity ref={ref} disabled />)
    expect(focused()).toBe(down())
  })

  it('stepper/keyboard: onFocus and onBlur tell when the focus comes into the control and leaves it', async () => {
    const calls: string[] = []
    const ref = createRef<HTMLDivElement>()
    render(<Quantity ref={ref} defaultValue={3} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />)
    const user = userEvent.setup()
    await user.tab()
    await user.tab()
    expect(calls).toEqual(['focus'])
    await user.tab()
    expect(calls).toEqual(['focus', 'blur'])
    // The group gives its focus to a button: this is one focus.
    act(() => ref.current?.focus())
    expect(calls).toEqual(['focus', 'blur', 'focus'])
  })

  it('stepper/limits: the number stays between the minimum and the maximum, and a press at a limit does nothing', async () => {
    const onValueChange = vi.fn()
    render(<Quantity min={1} max={3} onValueChange={onValueChange} />)
    const user = userEvent.setup()
    expect([shown(), isOff(down()), isOff(up())]).toEqual(['1', true, false])
    await user.click(down())
    expect(onValueChange).not.toHaveBeenCalled()
    for (let i = 0; i < 4; i++) await user.click(up())
    expect([shown(), isOff(down()), isOff(up())]).toEqual(['3', false, true])
    expect(onValueChange.mock.calls).toEqual([[2], [3]])
  })

  it('stepper/limits: the defaults are the minimum 0, no maximum, and the step 1', async () => {
    render(<Stepper label="Quantity" locale="en" defaultValue={9999} />)
    await userEvent.setup().click(up())
    expect([shown(), isOff(up())]).toEqual(['10,000', false])
    render(<Stepper label="Guests" />)
    expect([group('Guests').textContent, isOff(down('Guests'))]).toEqual(['0', true])
  })

  it('stepper/limits: a step that goes past a limit stops at the limit', async () => {
    render(<Quantity min={0} max={10} step={4} defaultValue={8} />)
    await userEvent.setup().click(up())
    expect(shown()).toBe('10')
  })

  it('stepper/limits: a number of the app out of the limits comes into the limits at the next press', async () => {
    const onValueChange = vi.fn()
    const { rerender } = render(<Quantity value={20} onValueChange={onValueChange} />)
    expect([isOff(down()), isOff(up())]).toEqual([false, true])
    const user = userEvent.setup()
    await user.click(down())
    rerender(<Quantity value={-4} onValueChange={onValueChange} />)
    expect([isOff(down()), isOff(up())]).toEqual([true, false])
    await user.click(up())
    expect(onValueChange.mock.calls).toEqual([[9], [1]])
  })

  it('stepper/limits: a step with a fraction gives no floating point error', async () => {
    const onValueChange = vi.fn()
    render(<Quantity min={0} max={1} step={0.1} onValueChange={onValueChange} />)
    const user = userEvent.setup()
    for (let i = 0; i < 4; i++) await user.click(up())
    expect(onValueChange.mock.calls.flat()).toEqual([0.1, 0.2, 0.3, 0.4])
  })

  it.each([['uncontrolled'], ['controlled']])('stepper/limits: two presses before the next render count as two (%s)', (kind) => {
    const onValueChange = vi.fn()
    function App() {
      const [value, setValue] = useState(3)
      const change = (next: number) => {
        onValueChange(next)
        setValue(next)
      }
      return kind === 'controlled' ? <Quantity value={value} onValueChange={change} /> : <Quantity defaultValue={3} onValueChange={onValueChange} />
    }
    render(<App />)
    const button = up()
    act(() => {
      button.click()
      button.click()
    })
    expect(onValueChange.mock.calls).toEqual([[4], [5]])
    expect(shown()).toBe('5')
  })

  it('stepper/limits: when the app keeps its value, each press starts from that value', async () => {
    const onValueChange = vi.fn()
    render(<Quantity value={3} onValueChange={onValueChange} />)
    const user = userEvent.setup()
    for (let i = 0; i < 3; i++) await user.click(up())
    expect(onValueChange.mock.calls).toEqual([[4], [4], [4]])
    expect(shown()).toBe('3')
  })

  it('stepper/live: the number is one polite text, and it is not a live region in the first render', async () => {
    expect(renderToStaticMarkup(<Quantity />)).not.toContain('aria-live')
    render(<Quantity />)
    const value = part('value') as HTMLElement
    expect([value.getAttribute('aria-live'), value.getAttribute('aria-atomic')]).toEqual(['polite', 'true'])
    up().focus()
    await userEvent.setup().keyboard('{Enter}')
    // The same element has the new text: assistive technology reads it. The focus does not move.
    expect([part('value') === value, value.textContent, document.activeElement === up()]).toEqual([true, '2', true])
  })

  it('stepper/value: the options of Intl.NumberFormat or a function give the text, in the locale', () => {
    const { rerender } = render(<Quantity value={2} format={{ style: 'unit', unit: 'day', unitDisplay: 'long' }} />)
    expect(shown()).toBe('2 days')
    rerender(<Quantity value={2} format={(n) => `${n} nights`} />)
    expect(shown()).toBe('2 nights')
    rerender(<Quantity value={2} locale="ar-EG" />)
    expect(shown()).toBe('\u0662')
  })

  it('stepper/minus: a negative number has the true minus sign, and the form sends the plain number', () => {
    const { container, rerender } = render(
      <form>
        <Quantity min={-9} defaultValue={-5} name="floor" />
      </form>,
    )
    expect([shown(), new FormData(container.querySelector('form') as HTMLFormElement).get('floor')]).toEqual(['\u22125', '-5'])
    // The space has the width of the text with the same sign.
    expect(part('value')?.dataset.widths).toContain('\u22129')
    // Zero has no sign, also when it comes from a rounded number.
    const { container: rounded, unmount } = render(<Quantity min={-9} defaultValue={-0.4} format={{ maximumFractionDigits: 0 }} />)
    expect(rounded.querySelector('[data-part="value"]')?.textContent).toBe('0')
    unmount()
    rerender(
      <form>
        <Quantity min={-9} defaultValue={-5} format={(n) => `${n} C`} />
      </form>,
    )
    expect(shown()).toBe('-5 C')
  })

  it('stepper/value: the strong weight, the strong color, and tabular figures in the minimum width (measured in Chrome)', () => {
    render(<Quantity />)
    for (const name of ['font-mono-strong', 'text-mono-fg-strong', 'tabular-nums', 'min-w-(--mono-stepper-value-min-width)']) {
      expect(part('value')?.className).toContain(name)
    }
  })

  it('stepper/target: a press on the number does not move the focus and selects no text (measured in Chrome)', () => {
    render(<Quantity />)
    const press = createEvent.mouseDown(part('value') as HTMLElement)
    fireEvent(part('value') as HTMLElement, press)
    expect(press.defaultPrevented).toBe(true)
    expect(group().className).toContain('touch-manipulation select-none')
  })

  it('stepper/look and stepper/focus: the line is above the buttons, and each button has the focus ring (measured in Chrome)', () => {
    render(<Quantity />)
    expect(group().className).toContain('after:border-(length:--mono-stepper-control-border)')
    expect(group().className).toContain('after:pointer-events-none')
    expect(up().className).toContain('focus-visible:outline-mono-ring')
  })

  it('stepper/direction: the number is isolated from the direction of the layout (measured in Chrome)', () => {
    render(<Quantity defaultValue={3} />)
    expect(part('value')?.querySelector('bdi')?.textContent).toBe('3')
  })

  it('stepper/motion: the number has no transition; the buttons have the press scale of an icon button (measured in Chrome)', () => {
    render(<Quantity />)
    expect(part('value')?.className).not.toMatch(/transition|animate/)
    expect(up().className).toContain('[--btn-press:var(--mono-scale-press-icon)]')
    expect(up().className).toContain('motion-reduce:[--btn-press:1]')
  })

  it('stepper/error: the error replaces the help text, with the icon before the text, and the line is danger', () => {
    const { rerender } = render(<Quantity help="Up to 9." />)
    expect(part('help')?.textContent).toBe('Up to 9.')
    rerender(<Quantity help="Up to 9." error="Only 2 are left." />)
    expect(part('help')).toBeNull()
    expect(part('error')?.textContent).toBe('Only 2 are left.')
    expect(part('error')?.firstElementChild?.querySelector('[data-icon="error"]')).not.toBeNull()
    expect(group().dataset.invalid).toBe('')
    expect(group().className).toContain('data-[invalid]:after:border-mono-danger')
  })

  it('stepper/moment: a change emits select before the callback; a press at a limit emits nothing', async () => {
    const calls: unknown[] = []
    render(
      <MomentProvider onMoment={(e: MomentEvent) => calls.push(`${e.source} ${e.moment}`)}>
        <Quantity max={2} onValueChange={(value) => calls.push(value)} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(up())
    // The icon button emits its own press.
    expect(calls).toEqual(['icon-button press', 'stepper select', 2])
    await user.click(up())
    expect(calls).toHaveLength(3)
  })

  it('stepper/moment: the error emits error one time when it shows', () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const tree = (props: Partial<StepperProps>) => (
      <StrictMode>
        <MomentProvider onMoment={onMoment}>
          <Quantity {...props} />
        </MomentProvider>
      </StrictMode>
    )
    const { rerender } = render(tree({}))
    rerender(tree({ error: 'Only 2 are left.' }))
    rerender(tree({ error: 'Only 1 is left.' }))
    expect(onMoment.mock.calls).toEqual([[{ moment: 'error', variant: undefined, source: 'stepper' }]])
    rerender(tree({}))
    rerender(tree({ error: 'Only 2 are left.' }))
    expect(onMoment).toHaveBeenCalledTimes(2)
  })

  it('stepper/moment: an error in the first render emits nothing', () => {
    const onMoment = vi.fn()
    const tree = (error: string) => (
      <MomentProvider onMoment={onMoment}>
        <Quantity error={error} />
      </MomentProvider>
    )
    const { rerender } = render(tree('Only 2 are left.'))
    rerender(tree('Only 1 is left.'))
    expect(part('error')?.textContent).toBe('Only 1 is left.')
    expect(onMoment).not.toHaveBeenCalled()
  })

  it('stepper/moment: an error of a disabled stepper does not show and emits nothing', () => {
    const onMoment = vi.fn()
    const tree = (error?: string) => (
      <MomentProvider onMoment={onMoment}>
        <Quantity disabled error={error} />
      </MomentProvider>
    )
    const { rerender } = render(tree())
    rerender(tree('Only 2 are left.'))
    expect(screen.queryByText('Only 2 are left.')).toBeNull()
    expect(onMoment).not.toHaveBeenCalled()
  })

  it('stepper/no-direct-feedback: a change and an error start no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const { rerender } = render(<Quantity />)
    await userEvent.setup().click(up())
    rerender(<Quantity error="Only 2 are left." />)
    feedback.expectNone()
  })

  it('stepper/disabled: the user cannot change the number, and the cause replaces the help text', async () => {
    const onValueChange = vi.fn()
    const onMoment = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <Quantity defaultValue={3} help="Up to 9." disabled disabledReason="Select a size first." onValueChange={onValueChange} />
      </MomentProvider>,
    )
    expect([isOff(down()), isOff(up())]).toEqual([true, true])
    const user = userEvent.setup()
    await user.click(up())
    await user.click(down())
    await user.keyboard('{Enter}')
    expect([shown(), part('help')?.textContent]).toEqual(['3', 'Select a size first.'])
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onMoment).not.toHaveBeenCalled()
  })

  it('stepper/disabled: a disabled stepper shows its cause and no error', () => {
    render(<Stepper label="Quantity" disabled disabledReason="The shop is closed" error="Select 1 or more" />)
    expect(screen.queryByText('Select 1 or more')).toBeNull()
    expect(screen.getByText('The shop is closed')).toBeTruthy()
    expect([group().dataset.invalid, group().getAttribute('aria-invalid')]).toEqual([undefined, null])
  })

  it('stepper/error: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <Quantity {...props} />)
  })

  it('stepper/error: a Form finds the error of the stepper, and it does not send the data', async () => {
    const onSubmit = vi.fn()
    const tree = (error?: string) => (
      <Form onSubmit={onSubmit}>
        <Quantity name="quantity" error={error} />
      </Form>
    )
    const { rerender } = render(tree('Only 2 are left.'))
    expect(group().getAttribute('aria-invalid')).toBe('true')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    rerender(tree())
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('stepper/limits: the number obeys a limit that changes, and the app gets the new number with no moment', () => {
    const onValueChange = vi.fn()
    const onMoment = vi.fn()
    const tree = (min: number, max: number) => (
      <StrictMode>
        <MomentProvider onMoment={onMoment}>
          <Quantity name="quantity" defaultValue={8} min={min} max={max} onValueChange={onValueChange} />
        </MomentProvider>
      </StrictMode>
    )
    const { container, rerender } = render(tree(1, 9))
    const now = () => [shown(), container.querySelector<HTMLInputElement>('input[name="quantity"]')?.value]
    rerender(tree(1, 4))
    expect(now()).toEqual(['4', '4'])
    // The old limit does not bring the old number back: the user pressed no button.
    rerender(tree(1, 9))
    expect(now()).toEqual(['4', '4'])
    rerender(tree(6, 9))
    expect(now()).toEqual(['6', '6'])
    expect(onValueChange.mock.calls).toEqual([[4], [6]])
    expect(onMoment).not.toHaveBeenCalled()
  })

  it('stepper/limits: a first number out of the limits stays until the next press or the next limit, thus the app has the same number', async () => {
    const onValueChange = vi.fn()
    const tree = (max: number) => (
      <StrictMode>
        <Quantity name="quantity" defaultValue={3} max={max} onValueChange={onValueChange} />
      </StrictMode>
    )
    const { container, rerender, unmount } = render(tree(1))
    const now = () => [shown(), container.querySelector<HTMLInputElement>('input[name="quantity"]')?.value]
    // The stock comes later from the server, and three items are available.
    expect([now(), isOff(down()), isOff(up())]).toEqual([['3', '3'], false, true])
    rerender(tree(9))
    expect(now()).toEqual(['3', '3'])
    expect(onValueChange).not.toHaveBeenCalled()
    rerender(tree(2))
    expect(now()).toEqual(['2', '2'])
    expect(onValueChange.mock.calls).toEqual([[2]])
    unmount()
    render(tree(1))
    await userEvent.setup().click(down())
    expect([shown(), onValueChange.mock.lastCall]).toEqual(['1', [1]])
  })

  it('stepper/form: after a change of a limit, a reset gives the number that shows', async () => {
    const onValueChange = vi.fn()
    const tree = (max: number) => (
      <form data-testid="limits">
        <Stepper label="Quantity" name="q" defaultValue={8} max={max} onValueChange={onValueChange} />
      </form>
    )
    const { rerender } = render(tree(9))
    rerender(tree(4))
    await userEvent.click(screen.getByRole('button', { name: 'Decrease Quantity' }))
    const form = screen.getByTestId<HTMLFormElement>('limits')
    await reset(form)
    expect(new FormData(form).get('q')).toBe('4')
    expect(onValueChange.mock.calls).toEqual([[4], [3], [4]])
  })

  it('stepper/form: at a reset, the first number of the app obeys the limits of now', async () => {
    const onValueChange = vi.fn()
    const tree = (value: number, max: number) => (
      <form data-testid="form">
        <Quantity value={value} max={max} onValueChange={onValueChange} />
      </form>
    )
    const { rerender } = render(tree(8, 9))
    rerender(tree(1, 2))
    await reset(screen.getByTestId('form'))
    // The app keeps its number. When the stepper reads the limits again, it does not tell the same number a second time.
    await act(() => new Promise((done) => setTimeout(done, 20)))
    expect(onValueChange.mock.calls).toEqual([[2]])
  })

  it.each([true, false])('stepper/form: the first number comes back, also when a field after the stepper brings the limit back (controlled: %s)', async (controlled) => {
    const onValueChange = vi.fn()
    // Two items of the large size are in stock.
    const stock = { m: 9, l: 2 }
    function Order() {
      const [size, setSize] = useState<'m' | 'l'>('m')
      const [quantity, setQuantity] = useState(8)
      const change = (value: number) => {
        onValueChange(value)
        setQuantity(value)
      }
      return (
        <form data-testid="form">
          <Quantity name="quantity" max={stock[size]} {...(controlled ? { value: quantity } : { defaultValue: 8 })} onValueChange={change} />
          <OptionGroup
            label="Size"
            options={[
              { value: 'm', label: 'Medium' },
              { value: 'l', label: 'Large' },
            ]}
            value={size}
            onValueChange={(value) => {
              setSize(value as 'm' | 'l')
              setQuantity((now) => Math.min(now, stock[value as 'm' | 'l']))
            }}
          />
          <output>{quantity}</output>
        </form>
      )
    }
    render(<Order />)
    const now = () => [shown(), new FormData(screen.getByTestId<HTMLFormElement>('form')).get('quantity'), screen.getByRole('status').textContent]
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Large' }))
    expect(now()).toEqual(['2', '2', '2'])
    await reset(screen.getByTestId('form'))
    await waitFor(() => expect(now()).toEqual(['8', '8', '8']))
    expect(onValueChange.mock.lastCall).toEqual([8])
  })

  it('stepper/form: a number that the app gives in its own handler of the reset stays', async () => {
    const onValueChange = vi.fn()
    function App() {
      const [value, setValue] = useState(5)
      return (
        <form data-testid="form" onReset={() => setValue(3)}>
          <Quantity value={value} onValueChange={onValueChange} />
        </form>
      )
    }
    render(<App />)
    // At the second reset, the app gives the same number: it is the first number now.
    for (let i = 0; i < 2; i += 1) {
      await reset(screen.getByTestId('form'))
      expect(shown()).toBe('3')
    }
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('stepper/limits: a step from a large integer is exact', async () => {
    const onValueChange = vi.fn()
    render(<Stepper label="Quantity" defaultValue={1234567890123} onValueChange={onValueChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increase Quantity' }))
    expect(onValueChange).toHaveBeenCalledWith(1234567890124)
  })

  it('stepper/disabled: a disabled stepper with no cause keeps its help text', () => {
    render(<Quantity help="Up to 9." disabled />)
    expect(part('help')?.textContent).toBe('Up to 9.')
  })

  it('stepper/form: the form sends the number in Latin digits, and a disabled stepper sends nothing', async () => {
    const tree = (disabled: boolean) => (
      <form data-testid="form">
        <Quantity name="quantity" locale="ar-EG" step={0.5} disabled={disabled} />
      </form>
    )
    const { rerender } = render(tree(false))
    const data = () => new FormData(screen.getByTestId<HTMLFormElement>('form')).getAll('quantity')
    await userEvent.setup().click(up())
    expect(data()).toEqual(['1.5'])
    rerender(tree(true))
    expect(data()).toEqual([])
  })

  it('stepper/form: a stepper with no name sends nothing, and a stepper out of its form uses the id of the form', () => {
    render(
      <>
        <form data-testid="form" id="order">
          <Quantity label="Guests" />
        </form>
        <Quantity name="quantity" form="order" defaultValue={4} />
      </>,
    )
    expect([...new FormData(screen.getByTestId<HTMLFormElement>('form'))]).toEqual([['quantity', '4']])
  })

  it('stepper/form: a reset brings the first number back and tells the app if the number changed, with no moment', async () => {
    const onValueChange = vi.fn()
    const onMoment = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <form data-testid="form">
          <Quantity name="quantity" defaultValue={3} onValueChange={onValueChange} />
          <Quantity label="Guests" name="guests" />
        </form>
      </MomentProvider>,
    )
    const form = screen.getByTestId<HTMLFormElement>('form')
    const user = userEvent.setup()
    await user.click(up())
    await user.click(up('Guests'))
    onValueChange.mockClear()
    onMoment.mockClear()
    await reset(form)
    expect([...new FormData(form)]).toEqual([['quantity', '3'], ['guests', '1']])
    expect(onValueChange.mock.calls).toEqual([[3]])
    expect(onMoment).not.toHaveBeenCalled()
    await reset(form)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    await user.click(up())
    expect(shown()).toBe('4')
  })

  it('stepper/form: a reset of a controlled stepper gives the first number to the app', async () => {
    function App() {
      const [value, setValue] = useState(5)
      return (
        <form data-testid="form">
          <Quantity name="quantity" value={value} defaultValue={2} onValueChange={setValue} />
        </form>
      )
    }
    render(<App />)
    await reset(screen.getByTestId('form'))
    expect(shown()).toBe('2')
  })

  it('stepper/form: with no defaultValue, a reset of a controlled stepper gives the number of the first render', async () => {
    const onValueChange = vi.fn()
    function App() {
      const [value, setValue] = useState(5)
      const change = (next: number) => {
        onValueChange(next)
        setValue(next)
      }
      return (
        <form data-testid="form">
          <Quantity name="quantity" value={value} onValueChange={change} />
        </form>
      )
    }
    render(<App />)
    await userEvent.setup().click(up())
    await reset(screen.getByTestId('form'))
    expect(onValueChange.mock.calls).toEqual([[6], [5]])
    expect(shown()).toBe('5')
  })

  it('stepper/role: the attributes: className on the root, and id and each data attribute on the control', () => {
    const { container } = render(<Quantity id="quantity" className="mt-4" data-testid="stepper" data-track="cart" />)
    expect((container.firstElementChild as HTMLElement).className).toContain('mt-4')
    expect(screen.getByTestId('stepper')).toBe(group())
    expect([group().id, group().dataset.track]).toEqual(['quantity', 'cart'])
  })
})
