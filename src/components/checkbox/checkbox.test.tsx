// The tests of the Checkbox. Each name starts with the id of a clause of ir/contracts/checkbox.json. The browser test
// (test/browser/choices.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { Checkbox } from './checkbox'

const contract = loadContract('checkbox')

/** A parent checkbox with three options: the parent is mixed when some options are on. */
function Parent({ onParent }: { onParent?: () => void }) {
  const [on, setOn] = useState([true, true, false])
  const count = on.filter(Boolean).length
  return (
    <div>
      <Checkbox
        label="All products"
        help={`${count} of 3 selected`}
        checked={count === 3}
        mixed={count > 0 && count < 3}
        onCheckedChange={(next) => {
          onParent?.()
          setOn([next, next, next])
        }}
      />
      {['Shoes', 'Bags', 'Hats'].map((n, i) => (
        <Checkbox key={n} label={n} checked={on[i]} onCheckedChange={(next) => setOn(on.map((v, j) => (j === i ? next : v)))} />
      ))}
    </div>
  )
}

/** One task later: the reset of the form is done. */
const nextTask = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))

describe('Checkbox', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'checkbox/role', 'checkbox/use', 'checkbox/keyboard', 'checkbox/target', 'checkbox/focus', 'checkbox/on-sign',
      'checkbox/mixed', 'checkbox/nested', 'checkbox/density', 'checkbox/direction', 'checkbox/motion', 'checkbox/moment',
      'checkbox/no-direct-feedback', 'checkbox/disabled', 'checkbox/form', 'checkbox/error', 'checkbox/necessary', 'checkbox/reset',
    ])
    expect(contract.clauses.map((c: { id: string }) => c.id).filter((id: string) => !tested.has(id))).toEqual([])
  })

  it('checkbox/role: the accessibility tree shows a checkbox with the label as its name and its state', () => {
    render(
      <div>
        <Checkbox label="Shoes" />
        <Checkbox label="Bags" defaultChecked />
        <Checkbox label="All products" mixed />
      </div>,
    )
    expect(screen.getByRole('checkbox', { name: 'Shoes' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('checkbox', { name: 'Bags' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('checkbox', { name: 'All products' }).getAttribute('aria-checked')).toBe('mixed')
  })

  it('checkbox/role: axe finds no violation, off, on, mixed, and disabled', async () => {
    const { container } = render(
      <div>
        <Checkbox label="Shoes" />
        <Checkbox label="Bags" defaultChecked />
        <Checkbox label="All products" mixed help="2 of 3 selected" />
        <Checkbox label="Archived products" disabled disabledReason="Not possible in this view" />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('checkbox/use: the choice of the control is a rule for the screen (review)', () => {
    expect(contract.clauses.find((c: { id: string }) => c.id === 'checkbox/use')?.level).toBe('SHOULD')
  })

  it('checkbox/keyboard: Tab focuses the checkbox; Space changes the state', async () => {
    render(<Checkbox label="Shoes" />)
    const user = userEvent.setup()
    await user.tab()
    const cb = screen.getByRole('checkbox')
    expect(document.activeElement).toBe(cb)
    await user.keyboard(' ')
    expect(cb.getAttribute('aria-checked')).toBe('true')
  })

  it('checkbox/target: a press on the label or the description changes the state', async () => {
    render(<Checkbox label="Shoes" help="Sneakers and boots" />)
    const user = userEvent.setup()
    await user.click(screen.getByText('Shoes'))
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByText('Sneakers and boots'))
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('false')
  })

  it('checkbox/focus: the focus ring is on the box, for keyboard focus only (measured in Chrome)', () => {
    render(<Checkbox label="Shoes" />)
    expect(screen.getByRole('checkbox').className).toContain('focus-visible:outline-solid')
  })

  it('checkbox/on-sign: on shows a check mark; the mark is in the DOM in each state (measured in Chrome)', () => {
    render(<Checkbox label="Bags" defaultChecked />)
    const mark = screen.getByRole('checkbox').querySelector('[data-part="mark"] path')
    expect(mark?.getAttribute('d')).toBe('M4 8.5 6.75 11 12 5.25')
  })

  it('checkbox/mixed: a mixed parent shows a dash and the count; a press turns it and its options on', async () => {
    render(<Parent />)
    const parent = screen.getByRole('checkbox', { name: 'All products' })
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(parent.querySelector('[data-part="mark"] path')?.getAttribute('d')).toBe('M4.5 8h7')
    expect(screen.getByRole('checkbox', { description: '2 of 3 selected' })).toBe(parent)
    await userEvent.setup().click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('checkbox', { name: 'Hats' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('3 of 3 selected')).toBeTruthy()
  })

  it('checkbox/density, checkbox/direction: the box takes its size from the geometry (measured in Chrome)', () => {
    render(<Checkbox label="Shoes" />)
    expect(screen.getByRole('checkbox').className).toContain('size-(--mono-checkbox-box-size)')
  })

  it('checkbox/motion: the mark grows with spring-control, and has no transition with reduced motion', () => {
    render(<Checkbox label="Shoes" />)
    const c = screen.getByRole('checkbox').querySelector('[data-part="mark"]')?.className ?? ''
    expect(c).toContain('ease-(--mono-spring-control)')
    expect(c).toContain('motion-reduce:transition-none')
  })

  it('checkbox/moment: the error emits error one time when it shows, and a disabled checkbox shows no error', () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const field = (error?: string, disabled?: boolean) => (
      <MomentProvider onMoment={onMoment}>
        <Checkbox label="Terms" error={error} disabled={disabled} />
      </MomentProvider>
    )
    const { rerender } = render(field())
    rerender(field('Agree to the terms.'))
    rerender(field('Agree to the terms. Then try again.'))
    expect(onMoment.mock.calls.map(([e]) => [e.moment, e.source])).toEqual([['error', 'checkbox']])
    rerender(field())
    rerender(field('Agree to the terms.', true))
    expect(onMoment).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Agree to the terms.')).toBeNull()
  })

  it('checkbox/moment: a change emits toggle with on or off, at the change of the state', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Checkbox label="Shoes" />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('checkbox'))
    expect(onMoment.mock.calls.map(([e]) => [e.moment, e.variant, e.source])).toEqual([
      ['toggle', 'on', 'checkbox'],
      ['toggle', 'off', 'checkbox'],
    ])
  })

  it('checkbox/no-direct-feedback: a change starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Checkbox label="Shoes" />)
    await userEvent.setup().click(screen.getByRole('checkbox'))
    feedback.expectNone()
  })

  it('checkbox/nested: an option of a parent checkbox starts at the label of the parent (measured in Chrome)', () => {
    render(<Checkbox label="Orders" nested className="own" />)
    const row = screen.getByRole('checkbox', { name: 'Orders' }).closest('[data-mono="checkbox"]') as HTMLElement
    expect(row.className).toContain('ps-[calc(var(--mono-checkbox-box-size)+var(--mono-checkbox-row-gap))]')
    expect(row.className).toContain('own')
  })

  it('checkbox/disabled: a disabled checkbox does not change, and its description tells why', async () => {
    const onChange = vi.fn()
    render(<Checkbox label="Archived products" help="Old items" disabled disabledReason="Not possible in this view" onCheckedChange={onChange} />)
    const cb = screen.getByRole('checkbox', { name: 'Archived products', description: 'Not possible in this view' })
    expect(cb.getAttribute('aria-disabled')).toBe('true')
    await userEvent.setup().click(screen.getByText('Archived products'))
    expect(cb.getAttribute('aria-checked')).toBe('false')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('checkbox/form: when the checkbox is on, the form sends its value with its name', async () => {
    render(
      <form data-testid="form">
        <Checkbox label="Shoes" name="category" value="shoes" />
        <Checkbox label="Bags" name="category" value="bags" defaultChecked />
      </form>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(new FormData(form).getAll('category')).toEqual(['bags'])
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Shoes' }))
    expect(new FormData(form).getAll('category')).toEqual(['shoes', 'bags'])
  })

  it('checkbox/error: the error replaces the help text, and assistive technology reads it with the control', () => {
    const { rerender } = render(<Checkbox label="Terms" help="Read them first" error="Accept the terms to continue" />)
    const control = screen.getByRole('checkbox', { name: 'Terms', description: 'Accept the terms to continue' })
    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(screen.queryByText('Read them first')).toBeNull()
    expect(document.querySelector('[data-part="error"] svg')).toBeTruthy()
    rerender(<Checkbox label="Terms" help="Read them first" />)
    expect(control.hasAttribute('aria-invalid')).toBe(false)
    expect(screen.getByRole('checkbox', { description: 'Read them first' })).toBe(control)
  })

  it('checkbox/error: a change does not remove the error; a disabled control shows the cause, not the error', async () => {
    const { rerender } = render(<Checkbox label="Terms" error="Accept the terms to continue" />)
    await userEvent.setup().click(screen.getByRole('checkbox'))
    expect(screen.getByRole('checkbox').getAttribute('aria-invalid')).toBe('true')
    rerender(<Checkbox label="Terms" error="Accept the terms to continue" disabled disabledReason="Not possible in this view" />)
    expect(screen.getByRole('checkbox', { description: 'Not possible in this view' }).hasAttribute('aria-invalid')).toBe(false)
  })

  it('checkbox/error: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <Checkbox label="Terms" {...props} />)
  })

  it.each(['comes', 'goes'])('checkbox/error: one press on a link in the help text or in the error operates, when the error %s at the blur', async (way) => {
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    const text = (
      <a href="#terms" onClick={onClick}>
        Read the terms
      </a>
    )
    function App() {
      const [isWrong, setIsWrong] = useState(way === 'goes')
      return <Checkbox label="Terms" help={text} error={isWrong ? <b>{text}</b> : undefined} onBlur={() => setIsWrong(way === 'comes')} />
    }
    render(<App />)
    act(() => screen.getByRole('checkbox').focus())
    await userEvent.click(screen.getByRole('link'))
    expect(onClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(document.querySelectorAll('[data-part="error"]')).toHaveLength(way === 'comes' ? 1 : 0))
  })

  it('checkbox/error: axe finds no violation with an error', async () => {
    const { container } = render(<Checkbox label="Terms" error="Accept the terms to continue" />)
    expect(await violations(container)).toEqual([])
  })

  it('checkbox/reset: a reset brings the first state back, on the screen and in the form, with no moment', async () => {
    const onMoment = vi.fn()
    const onChange = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <form data-testid="form">
          <Checkbox label="First on" name="on" defaultChecked onCheckedChange={onChange} />
          <Checkbox label="First off" name="off" />
        </form>
      </MomentProvider>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    const state = () => [
      ...screen.getAllByRole('checkbox').map((control) => control.getAttribute('aria-checked')),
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

  it('checkbox/reset: the app that keeps the state gets the first state; an app that ignores it keeps its state in the form', async () => {
    const onChange = vi.fn()
    const App = ({ checked }: { checked: boolean }) => (
      <form data-testid="form">
        <Checkbox label="Alerts" name="alerts" checked={checked} onCheckedChange={onChange} />
      </form>
    )
    const { rerender } = render(<App checked={false} />)
    rerender(<App checked />)
    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    await nextTask()
    expect(onChange.mock.calls).toEqual([[false]])
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true')
    expect(new FormData(form).get('alerts')).toBe('on')
  })

  it('checkbox/form: with the id of a form, the control outside that form follows it', async () => {
    render(
      <>
        <form id="other" data-testid="form" />
        <Checkbox label="Alerts" name="alerts" value="yes" form="other" />
      </>,
    )
    const form = screen.getByTestId('form') as HTMLFormElement
    await userEvent.setup().click(screen.getByRole('checkbox'))
    expect(new FormData(form).get('alerts')).toBe('yes')
    form.reset()
    await nextTask()
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('false')
  })

  it('checkbox/keyboard: the ref, the id, the description, and the data attributes are on the control; the class is on the row', async () => {
    const ref = createRef<HTMLElement>()
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { container } = render(
      <>
        <Checkbox label="Alerts" help="For each comment" ref={ref} id="alerts" className="row" data-test="one" aria-describedby="more" onFocus={onFocus} onBlur={onBlur} />
        <p id="more">Two each day</p>
      </>,
    )
    const control = screen.getByRole('checkbox', { description: 'Two each day For each comment' })
    expect(ref.current).toBe(control)
    expect(document.getElementById('alerts')).toBe(control)
    expect(control.dataset.test).toBe('one')
    expect((container.firstElementChild as HTMLElement).className).toContain('row')
    await userEvent.setup().tab()
    expect(onFocus).toHaveBeenCalledTimes(1)
    await userEvent.setup().tab()
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('checkbox/necessary: assistive technology tells it, and the browser does not stop the form', () => {
    render(
      <form data-testid="form">
        <Checkbox label="Terms" name="terms" required />
      </form>,
    )
    expect(screen.getByRole('checkbox').getAttribute('aria-required')).toBe('true')
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(true)
  })

  it('checkbox/reset: a parent checkbox follows its options', async () => {
    const onParent = vi.fn()
    render(
      <form data-testid="form">
        <Parent onParent={onParent} />
      </form>,
    )
    const state = () => screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-checked'))
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'All products' }))
    expect(state()).toEqual(['true', 'true', 'true', 'true'])
    onParent.mockClear()
    ;(screen.getByTestId('form') as HTMLFormElement).reset()
    await nextTask()
    expect(state()).toEqual(['mixed', 'true', 'true', 'false'])
    expect(onParent).not.toHaveBeenCalled()
  })
})
