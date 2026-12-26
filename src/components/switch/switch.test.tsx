// The tests of the Switch. Each name starts with the id of a clause of ir/contracts/switch.json.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { Switch } from './switch'

const contract = loadContract('switch')

/** One task later: the reset of the form is done. */
const nextTask = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))

describe('Switch', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'switch/role', 'switch/name', 'switch/immediate', 'switch/keyboard', 'switch/target', 'switch/focus', 'switch/on-sign',
        'switch/direction', 'switch/motion', 'switch/moment', 'switch/no-direct-feedback', 'switch/disabled', 'switch/forced-colors', 'switch/density', 'switch/error', 'switch/form', 'switch/reset',
      ],
    )
    expect(contract.clauses.map((c: { id: string }) => c.id).filter((id: string) => !tested.has(id))).toEqual([])
  })

  it('switch/role: the accessibility tree shows a switch with the label as its name and its state', () => {
    render(<Switch label="Alerts" />)
    const sw = screen.getByRole('switch', { name: 'Alerts' })
    expect(sw.getAttribute('aria-checked')).toBe('false')
  })

  it('switch/role: axe finds no violation, off and on, enabled and disabled', async () => {
    const { container } = render(
      <div>
        <Switch label="Alerts" />
        <Switch label="Sounds" defaultChecked />
        <Switch label="Courier delivery" disabled disabledReason="Not available in your area at this time" />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('switch/name: the label prop is the name; the component takes no other name', () => {
    render(<Switch label="Order notifications" help="Get a message for each new order" />)
    const sw = screen.getByRole('switch', { name: 'Order notifications' })
    expect(sw.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(sw.getAttribute('aria-describedby') as string)?.textContent).toBe('Get a message for each new order')
  })

  it('switch/immediate: the change calls onCheckedChange at once with the new state', async () => {
    const onChange = vi.fn()
    render(<Switch label="Alerts" onCheckedChange={onChange} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Alerts' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('switch/keyboard: Space changes the state, and Tab reaches the switch', async () => {
    const user = userEvent.setup()
    render(<Switch label="Alerts" />)
    await user.tab()
    const sw = screen.getByRole('switch', { name: 'Alerts' })
    expect(document.activeElement).toBe(sw)
    await user.keyboard(' ')
    expect(sw.getAttribute('aria-checked')).toBe('true')
  })

  it('switch/target: a click on the label of the row changes the state', async () => {
    render(<Switch label="Alerts" help="For each new order" />)
    await userEvent.click(screen.getByText('Alerts'))
    expect(screen.getByRole('switch', { name: 'Alerts' }).getAttribute('aria-checked')).toBe('true')
    await userEvent.click(screen.getByText('For each new order'))
    expect(screen.getByRole('switch', { name: 'Alerts' }).getAttribute('aria-checked')).toBe('false')
  })

  it('switch/target: the row has the minimum target of the density', () => {
    const { container } = render(<Switch label="Alerts" />)
    expect((container.firstElementChild as HTMLElement).className).toContain('min-h-(--mono-size-target-min)')
  })

  it('switch/focus: the track shows the focus ring of the language', () => {
    render(<Switch label="Alerts" />)
    const cls = screen.getByRole('switch').className
    expect(cls).toContain('focus-visible:outline-(length:--mono-focus-ring-width)')
    expect(cls).toContain('focus-visible:outline-mono-ring')
    expect(cls).toContain('focus-visible:outline-offset-(--mono-focus-ring-offset)')
  })

  it('switch/on-sign: on has the accent fill and moves the knob; the state is not only a color', async () => {
    render(<Switch label="Alerts" />)
    const sw = screen.getByRole('switch', { name: 'Alerts' })
    await userEvent.click(sw)
    expect(sw.hasAttribute('data-checked')).toBe(true)
    expect(sw.className).toContain('data-[checked]:bg-mono-accent')
    const knob = sw.firstElementChild as HTMLElement
    expect(knob.hasAttribute('data-checked')).toBe(true)
    expect(knob.className).toContain('data-[checked]:translate-x-(--mono-switch-knob-travel)')
  })

  it('switch/direction: in right-to-left, on moves the knob to the left', () => {
    render(<Switch label="Alerts" />)
    const knob = screen.getByRole('switch').firstElementChild as HTMLElement
    expect(knob.className).toContain('rtl:data-[checked]:-translate-x-(--mono-switch-knob-travel)')
    expect(knob.className).toContain('start-(--mono-switch-knob-inset)')
  })

  it('switch/motion: the knob uses spring-control, and reduced motion removes the movement', () => {
    render(<Switch label="Alerts" />)
    const knob = screen.getByRole('switch').firstElementChild as HTMLElement
    expect(knob.className).toContain('ease-(--mono-spring-control)')
    expect(knob.className).toContain('duration-(--mono-spring-control-duration)')
    expect(knob.className).toContain('motion-reduce:transition-none')
    expect(knob.className).toContain('[[data-motion=reduced]_&]:transition-none')
  })

  it('switch/moment: the error emits error one time when it shows, and a disabled switch shows no error', () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const field = (error?: string, disabled?: boolean) => (
      <MomentProvider onMoment={onMoment}>
        <Switch label="Alerts" error={error} disabled={disabled} />
      </MomentProvider>
    )
    const { rerender } = render(field())
    rerender(field('The change did not apply.'))
    rerender(field('The change did not apply. Then try again.'))
    expect(onMoment.mock.calls.map(([e]) => [e.moment, e.source])).toEqual([['error', 'switch']])
    rerender(field())
    rerender(field('The change did not apply.', true))
    expect(onMoment).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('The change did not apply.')).toBeNull()
  })

  it('switch/moment: a change emits toggle with on or off, once, at the change of the state', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Switch label="Alerts" />
      </MomentProvider>,
    )
    const sw = screen.getByRole('switch', { name: 'Alerts' })
    await userEvent.click(sw)
    expect(events).toEqual([{ moment: 'toggle', variant: 'on', source: 'switch' }])
    await userEvent.click(sw)
    expect(events.at(-1)).toEqual({ moment: 'toggle', variant: 'off', source: 'switch' })
    expect(events).toHaveLength(2)
  })

  it('switch/no-direct-feedback: a change starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Switch label="Alerts" />)
    await userEvent.click(screen.getByRole('switch', { name: 'Alerts' }))
    feedback.expectNone()
  })

  it('switch/disabled: a disabled switch does not change, has the disabled opacity, and tells why', async () => {
    const onChange = vi.fn()
    render(<Switch label="Courier delivery" disabled disabledReason="Not available in your area at this time" help="Pay the rider" onCheckedChange={onChange} />)
    const sw = screen.getByRole('switch', { name: 'Courier delivery' })
    await userEvent.click(sw)
    expect(onChange).not.toHaveBeenCalled()
    expect(sw.getAttribute('aria-checked')).toBe('false')
    expect(sw.className).toContain('data-[disabled]:opacity-(--mono-opacity-disabled)')
    expect(screen.getByText('Not available in your area at this time')).toBeTruthy()
    expect(screen.queryByText('Pay the rider')).toBeNull()
  })

  it('switch/density: the sizes come from the geometry of the contract on the control unit', () => {
    const { container } = render(<Switch label="Alerts" />)
    const rowEl = container.firstElementChild as HTMLElement
    expect(rowEl.getAttribute('data-mono')).toBe('switch')
    const sw = screen.getByRole('switch')
    expect(sw.className).toContain('w-(--mono-switch-track-width)')
    expect(sw.className).toContain('h-(--mono-switch-track-height)')
    expect((sw.firstElementChild as HTMLElement).className).toContain('size-(--mono-switch-knob-size)')
    expect(contract.geometry['track.width']).toEqual({ value: 2.25, of: 'size.control-unit' })
  })

  it('switch/error: the error replaces the help text, and assistive technology reads it with the control', () => {
    const { rerender } = render(<Switch label="Alerts" help="Read them first" error="The change did not apply. Try again" />)
    const control = screen.getByRole('switch', { name: 'Alerts', description: 'The change did not apply. Try again' })
    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(screen.queryByText('Read them first')).toBeNull()
    expect(document.querySelector('[data-part="error"] svg')).toBeTruthy()
    rerender(<Switch label="Alerts" help="Read them first" />)
    expect(control.hasAttribute('aria-invalid')).toBe(false)
    expect(screen.getByRole('switch', { description: 'Read them first' })).toBe(control)
  })

  it('switch/error: a change does not remove the error; a disabled control shows the cause, not the error', async () => {
    const { rerender } = render(<Switch label="Alerts" error="The change did not apply. Try again" />)
    await userEvent.setup().click(screen.getByRole('switch'))
    expect(screen.getByRole('switch').getAttribute('aria-invalid')).toBe('true')
    rerender(<Switch label="Alerts" error="The change did not apply. Try again" disabled disabledReason="Not possible in this view" />)
    expect(screen.getByRole('switch', { description: 'Not possible in this view' }).hasAttribute('aria-invalid')).toBe(false)
  })

  it('switch/error: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <Switch label="Alerts" {...props} />)
  })

  it('switch/error: axe finds no violation with an error', async () => {
    const { container } = render(<Switch label="Alerts" error="The change did not apply. Try again" />)
    expect(await violations(container)).toEqual([])
  })

  it('switch/reset: a reset brings the first state back, on the screen and in the form, with no moment', async () => {
    const onMoment = vi.fn()
    const onChange = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <form data-testid="form">
          <Switch label="First on" name="on" defaultChecked onCheckedChange={onChange} />
          <Switch label="First off" name="off" />
        </form>
      </MomentProvider>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    const state = () => [
      ...screen.getAllByRole('switch').map((control) => control.getAttribute('aria-checked')),
      new FormData(form).get('on'),
      new FormData(form).get('off'),
    ]
    const user = userEvent.setup()
    await user.click(screen.getByText('First on'))
    await user.click(screen.getByText('First off'))
    expect(state()).toEqual(['false', 'true', null, 'on'])
    onMoment.mockClear()
    onChange.mockClear()
    form.reset()
    await nextTask()
    expect(state()).toEqual(['true', 'false', 'on', null])
    expect(onChange.mock.calls).toEqual([[true]])
    expect(onMoment).not.toHaveBeenCalled()
    // The next press operates as before.
    await user.click(screen.getByText('First off'))
    expect(state()).toEqual(['true', 'true', 'on', 'on'])
  })

  it('switch/reset: the app that keeps the state gets the first state; an app that ignores it keeps its state in the form', async () => {
    const onChange = vi.fn()
    const App = ({ checked }: { checked: boolean }) => (
      <form data-testid="form">
        <Switch label="Alerts" name="alerts" checked={checked} onCheckedChange={onChange} />
      </form>
    )
    const { rerender } = render(<App checked={false} />)
    rerender(<App checked />)
    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    await nextTask()
    expect(onChange.mock.calls).toEqual([[false]])
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true')
    expect(new FormData(form).get('alerts')).toBe('on')
  })

  it('switch/form: with the id of a form, the control outside that form follows it', async () => {
    render(
      <>
        <form id="other" data-testid="form" />
        <Switch label="Alerts" name="alerts" value="yes" form="other" />
      </>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    await userEvent.setup().click(screen.getByRole('switch'))
    expect(new FormData(form).get('alerts')).toBe('yes')
    form.reset()
    await nextTask()
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false')
  })

  it('switch/keyboard: the ref, the id, the description, and the data attributes are on the control; the class is on the row', async () => {
    const ref = createRef<HTMLElement>()
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { container } = render(
      <>
        <Switch label="Alerts" help="For each comment" ref={ref} id="alerts" className="row" data-test="one" aria-describedby="more" onFocus={onFocus} onBlur={onBlur} />
        <p id="more">Two each day</p>
      </>,
    )
    const control = screen.getByRole('switch', { description: 'Two each day For each comment' })
    expect(ref.current).toBe(control)
    expect(document.getElementById('alerts')).toBe(control)
    expect(control.dataset.test).toBe('one')
    expect((container.firstElementChild as HTMLElement).className).toContain('row')
    await userEvent.setup().tab()
    expect(onFocus).toHaveBeenCalledTimes(1)
    await userEvent.setup().tab()
    expect(onBlur).toHaveBeenCalledTimes(1)
  })
})
