// The tests of the Radio group. Each name starts with the id of a clause of ir/contracts/radio-group.json. The browser
// test (test/browser/choices.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { RadioGroup } from './radio-group'
import { Radio } from './radio-group.radio'

const contract = loadContract('radio-group')

const Delivery = (props: Partial<Parameters<typeof RadioGroup>[0]>) => (
  <RadioGroup label="Delivery method" name="delivery" {...props}>
    <Radio value="pickup" label="Pickup" description="At the shop" detail="Free" />
    <Radio value="standard" label="Standard" description="In 3 days" detail="$25.00" />
    <Radio value="courier" label="Courier" description="Today" disabled disabledReason="Not available in your area at this time" />
    <Radio value="express" label="Express" description="Tomorrow" detail="$40.00" />
  </RadioGroup>
)

/** One task later: the reset of the form is done. */
const nextTask = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))

describe('RadioGroup', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'radio-group/role', 'radio-group/name', 'radio-group/label', 'radio-group/use', 'radio-group/keyboard', 'radio-group/target',
      'radio-group/focus', 'radio-group/selected-sign', 'radio-group/contrast', 'radio-group/density', 'radio-group/direction', 'radio-group/motion',
      'radio-group/moment', 'radio-group/no-direct-feedback', 'radio-group/disabled', 'radio-group/forced-colors', 'radio-group/form', 'radio-group/help', 'radio-group/optional', 'radio-group/error', 'radio-group/necessary', 'radio-group/focus-stays', 'radio-group/reset',
    ])
    expect(contract.clauses.map((c: { id: string }) => c.id).filter((id: string) => !tested.has(id))).toEqual([])
  })

  it('radio-group/role and radio-group/name: a radio group with its name, and a radio button for each option', () => {
    render(<Delivery defaultValue="standard" />)
    expect(screen.getByRole('radiogroup', { name: 'Delivery method' })).toBeTruthy()
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false'])
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeTruthy()
  })

  it('radio-group/role: axe finds no violation in the two variants', async () => {
    const { container } = render(
      <div>
        <Delivery defaultValue="pickup" />
        <Delivery variant="cards" defaultValue="standard" name="delivery-2" label="Delivery method, cards" />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('radio-group/use: the choice of the control is a rule for the screen (review)', () => {
    expect(contract.clauses.find((c: { id: string }) => c.id === 'radio-group/use')?.level).toBe('SHOULD')
  })

  it('radio-group/keyboard: Tab goes to the selected option; the arrow keys move the focus and the selection', async () => {
    render(
      <div>
        <button type="button">Before</button>
        <Delivery defaultValue="standard" />
        <button type="button">After</button>
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Standard' }))
    await user.keyboard('{ArrowDown}')
    // radio-group/disabled: the arrow key skips the disabled option.
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Express' }))
    expect(screen.getByRole('radio', { name: 'Express' }).getAttribute('aria-checked')).toBe('true')
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('radio', { name: 'Standard' }).getAttribute('aria-checked')).toBe('true')
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }))
  })

  it('radio-group/target: a press on the label, the description, or the detail selects the option', async () => {
    render(<Delivery variant="cards" />)
    const user = userEvent.setup()
    await user.click(screen.getByText('Pickup'))
    expect(screen.getByRole('radio', { name: 'Pickup' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByText('In 3 days'))
    expect(screen.getByRole('radio', { name: 'Standard' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByText('$40.00'))
    expect(screen.getByRole('radio', { name: 'Express' }).getAttribute('aria-checked')).toBe('true')
  })

  it('radio-group/focus: a row has the ring on the ring of the option; a card has it on the card (measured in Chrome)', () => {
    render(
      <div>
        <Delivery />
        <Delivery variant="cards" label="Cards" />
      </div>,
    )
    const [row, , , , card] = screen.getAllByRole('radio')
    expect(row?.className).toContain('focus-visible:outline-solid')
    expect(card?.closest('label')?.className).toContain('has-[[role=radio]:focus-visible]:outline-solid')
  })

  it('radio-group/selected-sign: the selected option has the dot (colors measured in Chrome)', () => {
    render(<Delivery defaultValue="pickup" />)
    expect(screen.getByRole('radio', { name: 'Pickup' }).querySelector('[data-part="dot"]')?.hasAttribute('data-checked')).toBe(true)
  })

  it('radio-group/density and radio-group/direction: the ring takes its size from the geometry (measured in Chrome)', () => {
    render(<Delivery />)
    expect(screen.getAllByRole('radio')[0]?.className).toContain('size-(--mono-radio-group-ring-size)')
  })

  it('radio-group/motion: a key selects spring-quick for the dot, and a pointer selects spring-control', async () => {
    render(<Delivery defaultValue="pickup" />)
    const group = screen.getByRole('radiogroup')
    const user = userEvent.setup()
    expect(group.dataset.input).toBe('pointer')
    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(group.dataset.input).toBe('keyboard')
    await user.click(screen.getByText('Pickup'))
    expect(group.dataset.input).toBe('pointer')
    const dot = screen.getByRole('radio', { name: 'Pickup' }).querySelector('[data-part="dot"]')?.className ?? ''
    expect(dot).toContain('[[data-input=keyboard]_&]:ease-(--mono-spring-quick)')
    expect(dot).toContain('motion-reduce:transition-none')
  })

  it('radio-group/moment: the error emits error one time when it shows, and a disabled radio group shows no error', () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const field = (error?: string, disabled?: boolean) => (
      <MomentProvider onMoment={onMoment}>
        <Delivery error={error} disabled={disabled} />
      </MomentProvider>
    )
    const { rerender } = render(field())
    rerender(field('Select a delivery.'))
    rerender(field('Select a delivery. Then try again.'))
    expect(onMoment.mock.calls.map(([e]) => [e.moment, e.source])).toEqual([['error', 'radio-group']])
    rerender(field())
    rerender(field('Select a delivery.', true))
    expect(onMoment).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Select a delivery.')).toBeNull()
  })

  it('radio-group/moment: a change of the selection emits select one time', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Delivery defaultValue="pickup" />
      </MomentProvider>,
    )
    await userEvent.setup().click(screen.getByText('Standard'))
    expect(onMoment.mock.calls).toEqual([[{ moment: 'select', variant: undefined, source: 'radio-group' }]])
  })

  it('radio-group/no-direct-feedback: a change starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Delivery />)
    await userEvent.setup().click(screen.getByText('Standard'))
    feedback.expectNone()
  })

  it('radio-group/disabled: the user cannot select a disabled option, and its description tells why', async () => {
    const onValueChange = vi.fn()
    render(<Delivery defaultValue="pickup" onValueChange={onValueChange} />)
    const courier = screen.getByRole('radio', { name: 'Courier', description: 'Not available in your area at this time' })
    expect(courier.getAttribute('aria-disabled')).toBe('true')
    await userEvent.setup().click(screen.getByText('Courier'))
    expect(courier.getAttribute('aria-checked')).toBe('false')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('radio-group/form: the form sends the value of the selected option with the name of the group', async () => {
    render(
      <form data-testid="form">
        <Delivery defaultValue="pickup" />
      </form>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(new FormData(form).get('delivery')).toBe('pickup')
    await userEvent.setup().click(screen.getByText('Express'))
    expect(new FormData(form).get('delivery')).toBe('express')
  })

  it('radio-group/help: the help text is the description of the group; the cause replaces it when the group is disabled', () => {
    const { rerender } = render(<Delivery help="You can change it later" />)
    const group = screen.getByRole('radiogroup', { description: 'You can change it later' })
    expect(screen.getByRole('radio', { name: 'Express' }).compareDocumentPosition(screen.getByText('You can change it later'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    rerender(<Delivery help="You can change it later" disabled disabledReason="The order is on its way" />)
    expect(screen.getByRole('radiogroup', { description: 'The order is on its way' })).toBe(group)
    expect(screen.queryByText('You can change it later')).toBeNull()
  })

  it('radio-group/optional: the name of an optional group ends with the word optional; the app can translate it', () => {
    const { rerender } = render(<Delivery optional />)
    expect(screen.getByRole('radiogroup', { name: 'Delivery method (optional)' })).toBeTruthy()
    rerender(<Delivery label="Livraison" optional optionalLabel="(facultatif)" />)
    expect(screen.getByRole('radiogroup', { name: 'Livraison (facultatif)' })).toBeTruthy()
  })

  it('radio-group/error: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <Delivery {...props} />)
  })

  it.each(['list', 'cards'] as const)('radio-group/error: the error replaces the help text and marks each available option (%s)', async (variant) => {
    const { container, rerender } = render(<Delivery variant={variant} help="You can change it later" error="Select a delivery method" />)
    const group = screen.getByRole('radiogroup', { description: 'Select a delivery method' })
    expect(group.getAttribute('aria-invalid')).toBe('true')
    expect(screen.queryByText('You can change it later')).toBeNull()
    expect(container.querySelector('[data-part="error"] svg')).toBeTruthy()
    const marked = () =>
      screen.getAllByRole('radio').map((radio) => (variant === 'list' ? radio : (radio.closest('[data-part="option"]') as HTMLElement)).hasAttribute('data-invalid'))
    expect(marked()).toEqual([true, true, false, true])
    expect(await violations(container)).toEqual([])
    // The app removes the error, not the selection.
    await userEvent.setup().click(screen.getByText('Pickup'))
    expect(marked()).toEqual([true, true, false, true])
    rerender(<Delivery variant={variant} error="Select a delivery method" disabled disabledReason="The order is on its way" />)
    expect(screen.getByRole('radiogroup', { description: 'The order is on its way' }).hasAttribute('aria-invalid')).toBe(false)
    expect(marked()).toEqual([false, false, false, false])
  })

  it('radio-group/necessary: assistive technology tells it, and the browser does not stop the form', () => {
    render(
      <form data-testid="form">
        <Delivery required />
      </form>,
    )
    expect(screen.getByRole('radiogroup').getAttribute('aria-required')).toBe('true')
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(true)
  })

  it('radio-group/reset: a reset brings the first selection back, and Tab goes to it', async () => {
    const onMoment = vi.fn()
    const onValueChange = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <form data-testid="form">
          <Delivery defaultValue="standard" onValueChange={onValueChange} />
        </form>
      </MomentProvider>,
    )
    const user = userEvent.setup()
    const form = screen.getByTestId('form') as HTMLFormElement
    await user.click(screen.getByText('Express'))
    await user.tab()
    onMoment.mockClear()
    onValueChange.mockClear()
    form.reset()
    await nextTask()
    expect(screen.getByRole('radio', { name: 'Standard' }).getAttribute('aria-checked')).toBe('true')
    expect(new FormData(form).get('delivery')).toBe('standard')
    expect(onValueChange.mock.calls).toEqual([['standard']])
    expect(onMoment).not.toHaveBeenCalled()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Standard' }))
  })

  it('radio-group/reset: a group with no first selection goes back to no selection', async () => {
    const onValueChange = vi.fn()
    render(
      <form data-testid="form">
        <Delivery onValueChange={onValueChange} />
      </form>,
    )
    const user = userEvent.setup()
    const form = screen.getByTestId('form') as HTMLFormElement
    await user.click(screen.getByText('Express'))
    form.reset()
    await nextTask()
    expect(screen.getAllByRole('radio').some((radio) => radio.getAttribute('aria-checked') === 'true')).toBe(false)
    expect(new FormData(form).get('delivery')).toBeNull()
    expect(onValueChange).toHaveBeenLastCalledWith(null)
    await user.click(screen.getByText('Express'))
    expect(new FormData(form).get('delivery')).toBe('express')
  })

  it('radio-group/reset: an app that ignores the reset keeps its value in the form', async () => {
    const App = ({ value }: { value: string }) => (
      <form data-testid="form">
        <Delivery value={value} />
      </form>
    )
    const { rerender } = render(<App value="pickup" />)
    rerender(<App value="express" />)
    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    await nextTask()
    expect(screen.getByRole('radio', { name: 'Express' }).getAttribute('aria-checked')).toBe('true')
    expect(new FormData(form).get('delivery')).toBe('express')
  })

  it('radio-group/form: with the id of a form, the group outside that form follows it', async () => {
    render(
      <>
        <form id="other" data-testid="form" />
        <Delivery form="other" defaultValue="pickup" />
      </>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    await userEvent.setup().click(screen.getByText('Express'))
    expect(new FormData(form).get('delivery')).toBe('express')
    form.reset()
    await nextTask()
    expect(new FormData(form).get('delivery')).toBe('pickup')
  })

  it('radio-group/focus-stays: when the option with the focus goes away, the nearest available option gets the focus', async () => {
    const App = ({ values }: { values: string[] }) => (
      <RadioGroup label="Size" defaultValue="m">
        {values.map((value) => (
          <Radio key={value} value={value} label={value} disabled={value === 'l'} />
        ))}
      </RadioGroup>
    )
    const { rerender } = render(<App values={['s', 'm', 'l']} />)
    await userEvent.setup().tab()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'm' }))
    rerender(<App values={['s', 'l']} />)
    await nextTask()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 's' }))
  })

  it('radio-group/keyboard: Tab goes to the option that the app selects; the ref follows it', async () => {
    const ref = createRef<HTMLElement>()
    const { rerender } = render(<Delivery value={null} ref={ref} />)
    expect(ref.current).toBe(screen.getByRole('radio', { name: 'Pickup' }))
    rerender(<Delivery value="express" ref={ref} />)
    expect(ref.current).toBe(screen.getByRole('radio', { name: 'Express' }))
    await userEvent.setup().tab()
    expect(document.activeElement).toBe(ref.current)
  })

  it('radio-group/keyboard: with a value that is not an option, Tab goes to an option', async () => {
    render(<Delivery value="none" />)
    await userEvent.setup().tab()
    expect(document.activeElement?.getAttribute('role')).toBe('radio')
  })

  it('radio-group/keyboard: a ref that sets a state gets the option one time', () => {
    const seen: (string | null | undefined)[] = []
    function App() {
      const [option, setOption] = useState<HTMLElement | null>(null)
      seen.push(option?.getAttribute('aria-checked'))
      return <Delivery defaultValue="standard" ref={setOption} />
    }
    render(<App />)
    expect(seen).toEqual([undefined, 'true'])
  })

  it('radio-group/keyboard: onFocus and onBlur tell the focus of the group, not the moves in it', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    render(<Delivery defaultValue="pickup" onFocus={onFocus} onBlur={onBlur} />)
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 0])
    await user.tab()
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('radio-group/role: the group and the option take an id, a description, a data attribute, a class, and a ref', () => {
    const option = createRef<HTMLElement>()
    render(
      <>
        <RadioGroup label="Size" id="size" className="group" data-test="group" aria-describedby="more" help="The usual size is M">
          <Radio value="s" label="S" id="small" className="option" data-test="option" aria-describedby="more" description="36" ref={option} />
        </RadioGroup>
        <p id="more">A size guide is available</p>
      </>,
    )
    const group = screen.getByRole('radiogroup', { description: 'A size guide is available The usual size is M' })
    expect([group.id, group.dataset.test, group.classList.contains('group')]).toEqual(['size', 'group', true])
    const radio = screen.getByRole('radio', { description: 'A size guide is available 36' })
    expect(option.current).toBe(radio)
    expect([radio.id, radio.dataset.test, radio.closest('label')?.classList.contains('option')]).toEqual(['small', 'option', true])
  })
})
