// The tests of the Option group. Each name starts with the id of a clause of the contract option-group. The browser test
// (test/browser/option-group.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, StrictMode, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { OptionGroup, type OptionGroupOption, type OptionGroupProps } from './index'

const contract = loadContract('option-group')
const level = (id: string) => contract.clauses.find((c) => c.id === id)?.level

const sizes: readonly OptionGroupOption[] = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large', disabled: true, disabledReason: 'Not in stock' },
  { value: 'xl', label: 'Extra large' },
]
/** The first option is not available. */
const late: readonly OptionGroupOption[] = [{ value: 'xs', label: 'Extra small', disabled: true }, ...sizes]

const Size = (props: Partial<OptionGroupProps>) => <OptionGroup label="Size" options={sizes} {...props} />

const group = () => screen.getByRole('radiogroup')
const radio = (name: string) => screen.getByRole('radio', { name })
const checked = () => screen.queryAllByRole('radio', { checked: true }).map((r) => r.querySelector('[data-part="text"] > span')?.textContent)
const stops = () => screen.getAllByRole('radio').filter((r) => r.tabIndex === 0)
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`)
const classes = (name: string) => radio(name).className.split(' ')
const formOf = () => screen.getByTestId('form') as HTMLFormElement
/** Resets the form, and waits for the next task: the field then has its first value. */
const reset = () =>
  act(async () => {
    formOf().reset()
    await new Promise((done) => setTimeout(done))
  })

describe('OptionGroup', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'name', 'use', 'keyboard', 'target', 'focus', 'selected-sign', 'unavailable', 'unavailable-cause', 'wrap',
      'direction', 'motion', 'error', 'moment', 'no-direct-feedback', 'disabled', 'form',
    ]
    expect(contract.clauses.map((c) => c.id)).toEqual(tested.map((id) => `option-group/${id}`))
  })

  it('option-group/role: a radio group with its name and its description, and a radio button for each option', () => {
    render(<Size defaultValue="m" help="Large is not in stock." aria-describedby="more" />)
    render(<p id="more">See the table.</p>)
    expect(screen.getByRole('radiogroup', { name: 'Size', description: 'Large is not in stock. See the table.' })).toBe(group())
    // The name is the text one time: the copy in the strong weight is hidden from assistive technology.
    expect(['Small', 'Medium', 'Large', 'Extra large'].map((name) => radio(name).getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false'])
    // The help text is the description of the group only: a screen reader does not read it at each option.
    expect(radio('Small').hasAttribute('aria-describedby')).toBe(false)
  })

  it('option-group/role: with no help text, the group has no description and no empty line', () => {
    render(<Size />)
    expect(group().hasAttribute('aria-describedby')).toBe(false)
    expect(part('help')).toBeNull()
    expect(group().hasAttribute('aria-invalid')).toBe(false)
    expect(group().hasAttribute('aria-required')).toBe(false)
  })

  it('option-group/role: axe finds no violation in each state', async () => {
    const { container } = render(
      <div>
        <Size defaultValue="m" help="Large is not in stock." />
        <Size label="Size with an error" error="Select a size." required />
        <Size label="Disabled size" disabled disabledReason="Select a color first." />
        <Size label="Size that is not available" defaultValue="l" optional />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('option-group/name: the name is on the screen, above the options; an app can translate the word optional', () => {
    const { rerender } = render(<Size optional />)
    expect(part('label')?.textContent).toBe('Size (optional)')
    expect(part('label')?.nextElementSibling).toBe(group())
    rerender(<Size optional optionalLabel="(facultatif)" />)
    expect(screen.getByRole('radiogroup', { name: 'Size (facultatif)' })).toBe(group())
    rerender(<Size optionalLabel="(facultatif)" />)
    expect(part('label')?.textContent).toBe('Size')
  })

  it('option-group/name: className is on the root; id, ref, and data attributes are on the radio group', () => {
    const ref = createRef<HTMLDivElement>()
    const { container } = render(<Size ref={ref} id="size" className="mt-4" data-testid="field" />)
    const root = container.firstElementChild as HTMLElement
    expect([root.dataset.mono, root.classList.contains('mt-4'), root.id]).toEqual(['option-group', true, ''])
    expect(ref.current).toBe(group())
    expect([group().id, group().dataset.testid, group().classList.contains('mt-4')]).toEqual(['size', 'field', false])
  })

  it('option-group/use and option-group/unavailable-cause: rules for the screen, not for one component (review)', () => {
    // A component cannot know the reason of the app for the options, and it cannot write the help text.
    expect(level('option-group/use')).toBe('SHOULD')
    expect(level('option-group/unavailable-cause')).toBe('SHOULD')
  })

  it('option-group/keyboard: Tab goes to the selected option and out; the arrow keys skip an option that is not available', async () => {
    render(
      <div>
        <button type="button">Before</button>
        <Size defaultValue="m" />
        <button type="button">After</button>
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(radio('Medium'))
    await user.keyboard('{ArrowRight}')
    expect([document.activeElement, checked()]).toEqual([radio('Extra large'), ['Extra large']])
    await user.keyboard('{ArrowUp}')
    expect([document.activeElement, checked()]).toEqual([radio('Medium'), ['Medium']])
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(radio('Medium'))
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Before' }))
  })

  it('option-group/keyboard: with no selection, Tab goes to the first available option and selects nothing', async () => {
    render(<Size options={late} />)
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(radio('Small'))
    expect(checked()).toEqual([])
    await user.keyboard(' ')
    expect(checked()).toEqual(['Small'])
  })

  it('option-group/keyboard: the stop of Tab follows a change by the app', () => {
    const { rerender } = render(<Size options={late} value="xl" />)
    expect(stops()).toEqual([radio('Extra large')])
    rerender(<Size options={late} value="m" />)
    expect(stops()).toEqual([radio('Medium')])
    rerender(<Size options={late} value={null} />)
    expect(stops()).toEqual([radio('Small')])
    rerender(<Size options={late.map((o) => ({ ...o, disabled: o.value !== 'xl' }))} value={null} />)
    expect(stops()).toEqual([radio('Extra large')])
  })

  it('option-group/keyboard: focus() of the group goes to the selected option, or to the first available option', () => {
    const ref = createRef<HTMLDivElement>()
    const { rerender } = render(<Size ref={ref} options={late} />)
    act(() => ref.current?.focus())
    expect(document.activeElement).toBe(radio('Small'))
    expect(checked()).toEqual([])
    act(() => (document.activeElement as HTMLElement).blur())
    rerender(<Size ref={ref} options={late} value="xl" />)
    act(() => ref.current?.focus())
    expect(document.activeElement).toBe(radio('Extra large'))
  })

  it('option-group/keyboard: onFocus and onBlur come one time, when the focus comes into the group or leaves it', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const ref = createRef<HTMLDivElement>()
    render(
      <div>
        <Size ref={ref} onFocus={onFocus} onBlur={onBlur} />
        <button type="button">After</button>
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 0])
    await user.tab()
    expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 1])
    act(() => ref.current?.focus())
    expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([2, 1])
  })

  it('option-group/keyboard: from a selected option that is not available, the arrow keys go to the nearest available one', async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    const last = sizes.slice(0, 3)
    for (const [options, dir, key, name] of [
      [last, 'ltr', 'ArrowRight', 'Small'],
      [last, 'ltr', 'ArrowDown', 'Small'],
      [last, 'ltr', 'ArrowLeft', 'Medium'],
      [last, 'rtl', 'ArrowLeft', 'Small'],
      [last, 'rtl', 'ArrowRight', 'Medium'],
      [sizes.slice(2), 'ltr', 'ArrowUp', 'Extra large'],
      [sizes, 'ltr', 'ArrowRight', 'Extra large'],
    ] as const) {
      const { unmount } = render(
        <div dir={dir}>
          <Size options={options} defaultValue="l" onValueChange={onValueChange} />
        </div>,
      )
      await user.tab()
      expect(document.activeElement).toBe(radio('Large'))
      await user.keyboard(`{${key}}`)
      expect([key, dir, document.activeElement, checked()]).toEqual([key, dir, radio(name), [name]])
      unmount()
    }
    expect(onValueChange).toHaveBeenCalledTimes(7)
  })

  it('option-group/keyboard: the arrow keys also leave an option that is not available from now on', async () => {
    const { rerender } = render(<Size defaultValue="xl" />)
    const user = userEvent.setup()
    await user.tab()
    rerender(<Size defaultValue="xl" options={sizes.map((o) => (o.value === 'xl' ? { ...o, disabled: true } : o))} />)
    expect(document.activeElement).toBe(radio('Extra large'))
    // A key of the browser, for example Alt and the left arrow key, stays with the browser.
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(checked()).toEqual(['Extra large'])
    await user.keyboard('{ArrowRight}')
    expect([document.activeElement, checked()]).toEqual([radio('Small'), ['Small']])
  })

  it('option-group/keyboard: when the app removes the option with the focus, the focus goes to the nearest available option', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const ui = (options: readonly OptionGroupOption[]) => <Size defaultValue="xl" options={options} onFocus={onFocus} onBlur={onBlur} />
    const { rerender } = render(ui(sizes))
    await userEvent.setup().tab()
    expect(document.activeElement).toBe(radio('Extra large'))
    // Large is nearer, but it is not available.
    await act(async () => rerender(ui(sizes.slice(0, 3))))
    expect(document.activeElement).toBe(radio('Medium'))
    expect(checked()).toEqual([])
    // With no available option, the focus goes to the first option. With no option, it goes to the group.
    await act(async () => rerender(ui(sizes.slice(2, 3))))
    expect(document.activeElement).toBe(radio('Large'))
    await act(async () => rerender(ui([])))
    expect(document.activeElement).toBe(group())
    // The focus did not leave the group.
    expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 0])
  })

  it('option-group/target: a press on an option selects it; a press between two options changes nothing', async () => {
    const onValueChange = vi.fn()
    render(<Size onValueChange={onValueChange} />)
    const user = userEvent.setup()
    await user.click(group())
    expect([checked(), document.activeElement]).toEqual([[], document.body])
    await user.click(radio('Small'))
    expect(checked()).toEqual(['Small'])
    expect(onValueChange.mock.calls).toEqual([['s']])
    expect(classes('Small')).toEqual(expect.arrayContaining(['min-h-(--mono-size-control-md)', 'min-w-(--mono-size-target-min)', 'text-mono-body']))
  })

  it('option-group/focus: the focus ring is for keyboard focus only (measured in Chrome)', () => {
    render(<Size />)
    expect(classes('Small')).toEqual(expect.arrayContaining(['focus-visible:outline-solid', 'focus-visible:outline-mono-ring']))
  })

  it('option-group/selected-sign: the selected option has the accent border, the tint, the text, and the weight', () => {
    render(<Size defaultValue="m" />)
    const signs = ['border-mono-accent', 'bg-mono-accent-soft', 'text-mono-fg-strong', 'font-mono-strong', 'forced-colors:border-[Highlight]']
    expect(classes('Medium')).toEqual(expect.arrayContaining(signs))
    expect(classes('Small').filter((c) => signs.includes(c))).toEqual([])
    // A copy in each weight keeps the width. Assistive technology does not read the copies.
    const copies = [...radio('Small').querySelectorAll('.invisible')]
    expect(copies.map((copy) => copy.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
  })

  it('option-group/unavailable: the user cannot select the option, and its description tells the cause', async () => {
    const onValueChange = vi.fn()
    render(<Size defaultValue="m" onValueChange={onValueChange} />)
    const option = screen.getByRole('radio', { name: 'Large', description: 'Not in stock' })
    expect(screen.getAllByRole('radio').indexOf(option)).toBe(2)
    expect(option.getAttribute('aria-disabled')).toBe('true')
    expect(classes('Large')).toEqual(expect.arrayContaining(['border-dashed', 'text-mono-fg-muted', 'cursor-not-allowed']))
    expect(option.querySelector('.line-through')?.textContent).toBe('Large')
    expect(option.className).not.toContain('opacity')
    const user = userEvent.setup()
    await user.click(option)
    expect(checked()).toEqual(['Medium'])
    // The press does not move the focus to the option.
    expect(document.activeElement).toBe(document.body)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('option-group/unavailable: a selected option that is not available keeps the two signs, and the form does not send it', () => {
    render(
      <form data-testid="form">
        <Size name="size" value="l" />
      </form>,
    )
    expect(new FormData(formOf()).getAll('size')).toEqual([])
    expect(checked()).toEqual(['Large'])
    expect(classes('Large')).toEqual(expect.arrayContaining(['border-dashed', 'border-mono-accent', 'bg-mono-accent-soft', 'text-mono-fg-muted']))
    expect(classes('Large')).not.toContain('text-mono-fg-strong')
  })

  it('option-group/wrap: the options go to the next line, and a long text goes to a second line (measured in Chrome)', () => {
    render(<Size />)
    expect(group().className).toContain('flex-wrap')
    expect(classes('Small')).toContain('max-w-full')
    expect(classes('Small').filter((c) => /nowrap|truncate/.test(c))).toEqual([])
  })

  it('option-group/direction: in right-to-left, the left arrow key selects the option at the left', async () => {
    render(
      <div dir="rtl">
        <Size defaultValue="s" />
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(checked()).toEqual(['Medium'])
    await user.keyboard('{ArrowRight}')
    expect(checked()).toEqual(['Small'])
    // The text of an option has its own direction: "5+" stays "5+".
    expect(radio('Small').querySelector('[data-part="text"]')?.getAttribute('dir')).toBe('auto')
  })

  it.each(['{ArrowRight}', '{Alt>}{ArrowRight}{/Alt}', '{Control>}{ArrowRight}{/Control}', '{Meta>}{ArrowDown}{/Meta}'])('option-group/keyboard: after %s that moves nothing, a change of the options selects nothing', async (key) => {
    const onValueChange = vi.fn()
    // One option is available, or the key has a modifier: the arrow key moves nothing.
    const before = key === '{ArrowRight}' ? sizes.map((o) => ({ ...o, disabled: o.value !== 'm' })) : sizes
    const { rerender } = render(<Size options={before} defaultValue="m" onValueChange={onValueChange} />)
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard(key)
    expect(document.activeElement).toBe(radio('Medium'))
    // The app removes the selected option. The nearest option gets the focus, and the user did not select it.
    rerender(<Size options={sizes.filter((o) => o.value !== 'm')} defaultValue="m" onValueChange={onValueChange} />)
    await waitFor(() => expect(document.activeElement).toBe(radio('Extra large')))
    expect(checked()).toEqual([])
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('option-group/motion: only the border and the fill have a transition, also with reduced motion (measured in Chrome)', () => {
    render(<Size />)
    expect(classes('Small')).toContain('transition-[border-color,background-color]')
    expect(classes('Small').filter((c) => c.includes('motion'))).toEqual([])
  })

  it('option-group/error: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <Size {...props} />)
  })

  it('option-group/error: the error replaces the help text and stays after a selection', async () => {
    const { rerender } = render(<Size help="Large is not in stock." error="Select a size." />)
    expect(screen.getByRole('radiogroup', { description: 'Select a size.' }).getAttribute('aria-invalid')).toBe('true')
    expect(part('help')).toBeNull()
    expect(part('error')?.firstElementChild?.querySelector('svg')).not.toBeNull()
    const danger = () => ['Small', 'Medium', 'Large', 'Extra large'].filter((name) => classes(name).includes('border-mono-danger'))
    expect(danger()).toEqual(['Small', 'Medium', 'Extra large'])
    await userEvent.setup().click(radio('Medium'))
    expect(part('error')?.textContent).toBe('Select a size.')
    // The border of the selected option is also danger, with no second border color.
    expect(danger()).toEqual(['Small', 'Medium', 'Extra large'])
    expect(classes('Medium')).not.toContain('border-mono-accent')
    rerender(<Size help="Large is not in stock." />)
    expect(group().hasAttribute('aria-invalid')).toBe(false)
    expect(part('help')?.textContent).toBe('Large is not in stock.')
  })

  it('option-group/moment: a change emits select one time; other presses emit no moment', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Size />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(radio('Medium'))
    expect(onMoment.mock.calls).toEqual([[{ moment: 'select', variant: undefined, source: 'option-group' }]])
    await user.click(radio('Medium'))
    await user.click(radio('Large'))
    await user.click(group())
    expect(onMoment).toHaveBeenCalledTimes(1)
    await user.keyboard('{ArrowRight}')
    expect(onMoment).toHaveBeenCalledTimes(2)
  })

  it('option-group/moment: the moment error comes one time, when the error shows', () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const ui = (error?: string) => (
      <StrictMode>
        <MomentProvider onMoment={onMoment}>
          <Size error={error} />
        </MomentProvider>
      </StrictMode>
    )
    const { rerender } = render(ui())
    expect(onMoment).not.toHaveBeenCalled()
    rerender(ui('Select a size.'))
    rerender(ui('Select one size.'))
    expect(onMoment.mock.calls.map(([e]) => e.moment)).toEqual(['error'])
    rerender(ui())
    rerender(ui('Select a size.'))
    expect(onMoment).toHaveBeenCalledTimes(2)
  })

  it('option-group/moment: an error in the first render emits nothing', () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <OptionGroup label="Size" options={[{ value: 's', label: 'Small' }]} error="Select a size" />
      </MomentProvider>,
    )
    expect(screen.getByText('Select a size')).toBeTruthy()
    expect(events).toEqual([])
  })

  it('option-group/no-direct-feedback: a change and an error start no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const { rerender } = render(<Size />)
    await userEvent.setup().click(radio('Medium'))
    rerender(<Size error="Select a size." />)
    feedback.expectNone()
  })

  it('option-group/disabled: the user cannot change the selection, and the cause replaces the help text', async () => {
    const onValueChange = vi.fn()
    render(<Size defaultValue="m" help="Large is not in stock." disabled disabledReason="Select a color first." onValueChange={onValueChange} />)
    expect(screen.getByRole('radiogroup', { description: 'Select a color first.' }).getAttribute('aria-disabled')).toBe('true')
    expect(part('help')?.textContent).toBe('Select a color first.')
    const user = userEvent.setup()
    await user.click(radio('Small'))
    await user.tab()
    // The selected option stays in the focus order. Thus a person with a screen reader finds the group and the cause.
    expect(document.activeElement).toBe(radio('Medium'))
    await user.keyboard('{ArrowLeft} ')
    expect(checked()).toEqual(['Medium'])
    expect(onValueChange).not.toHaveBeenCalled()
    // The group has the opacity one time. Only the option that is not available has a dashed border.
    expect(document.querySelectorAll('[class*="opacity-disabled"]')).toHaveLength(1)
    expect(document.querySelectorAll('.border-dashed')).toHaveLength(1)
  })

  it('option-group/disabled: a disabled group shows its cause and no error', () => {
    render(<OptionGroup label="Size" options={[{ value: 's', label: 'Small' }]} disabled disabledReason="The shop is closed" error="Select a size" />)
    expect(screen.queryByText('Select a size')).toBeNull()
    expect(screen.getByText('The shop is closed')).toBeTruthy()
    expect(screen.getByRole('radiogroup').getAttribute('aria-invalid')).toBeNull()
    expect(classes('Small')).not.toContain('border-mono-danger')
  })

  it('option-group/disabled: a cause does not show when the group is not disabled', () => {
    render(<Size help="Large is not in stock." disabledReason="Select a color first." />)
    expect(part('help')?.textContent).toBe('Large is not in stock.')
  })

  it('option-group/form: the group starts with no selection; the form sends the value with the name', async () => {
    render(
      <form data-testid="form">
        <Size name="size" required />
      </form>,
    )
    expect(new FormData(formOf()).getAll('size')).toEqual([])
    // required is information for assistive technology only: the browser does not stop the form.
    expect(group().getAttribute('aria-required')).toBe('true')
    expect(formOf().checkValidity()).toBe(true)
    await userEvent.setup().click(radio('Medium'))
    expect(new FormData(formOf()).getAll('size')).toEqual(['m'])
  })

  it('option-group/form: a reset brings the first selection back, and tells the app one time', async () => {
    const onValueChange = vi.fn()
    render(
      <form data-testid="form">
        <Size name="size" defaultValue="s" onValueChange={onValueChange} />
      </form>,
    )
    await reset()
    expect(onValueChange).not.toHaveBeenCalled()
    await userEvent.setup().click(radio('Extra large'))
    await reset()
    expect([checked(), stops()]).toEqual([['Small'], [radio('Small')]])
    expect(new FormData(formOf()).getAll('size')).toEqual(['s'])
    expect(onValueChange.mock.calls).toEqual([['xl'], ['s']])
  })

  it('option-group/form: a reset to no selection gives null to onValueChange, also with the property form', async () => {
    const onValueChange = vi.fn()
    render(
      <div>
        <form id="outside" data-testid="form" />
        <Size name="size" form="outside" onValueChange={onValueChange} />
      </div>,
    )
    await userEvent.setup().click(radio('Medium'))
    expect(new FormData(formOf()).getAll('size')).toEqual(['m'])
    await reset()
    await waitFor(() => expect(checked()).toEqual([]))
    expect(new FormData(formOf()).getAll('size')).toEqual([])
    expect(onValueChange.mock.calls).toEqual([['m'], [null]])
  })

  it('option-group/form: the defaultValue null is no selection, also when the app controls the group', async () => {
    const onValueChange = vi.fn()
    render(
      <form data-testid="form">
        <Size value="s" defaultValue={null} onValueChange={onValueChange} />
      </form>,
    )
    await reset()
    expect(onValueChange.mock.calls).toEqual([[null]])
  })

  it('option-group/form: with no defaultValue, a reset brings the first value of the app back', async () => {
    const onValueChange = vi.fn()
    function App({ first }: { first: string | null }) {
      const [value, setValue] = useState(first)
      return (
        <form data-testid="form">
          <Size
            name="size"
            value={value}
            onValueChange={(next) => {
              setValue(next)
              onValueChange(next)
            }}
          />
        </form>
      )
    }
    const { unmount } = render(<App first="s" />)
    await userEvent.setup().click(radio('Extra large'))
    await reset()
    expect(checked()).toEqual(['Small'])
    expect(new FormData(formOf()).getAll('size')).toEqual(['s'])
    expect(onValueChange.mock.calls).toEqual([['xl'], ['s']])
    unmount()
    // The first value null is no selection.
    render(<App first={null} />)
    await userEvent.setup().click(radio('Medium'))
    await reset()
    expect(checked()).toEqual([])
    expect(onValueChange.mock.calls.slice(2)).toEqual([['m'], [null]])
  })

  it('option-group/form: the app controls the value; null is no selection', async () => {
    const onValueChange = vi.fn()
    const { unmount } = render(<Size value={null} defaultValue="s" onValueChange={onValueChange} />)
    expect(checked()).toEqual([])
    await userEvent.setup().click(radio('Medium'))
    // The app did not change the value: the group stays with no selection.
    expect([checked(), onValueChange.mock.calls]).toEqual([[], [['m']]])
    unmount()
    function App() {
      const [value, setValue] = useState<string | null>('s')
      return (
        <div>
          <Size value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue(null)}>
            Clear
          </button>
        </div>
      )
    }
    render(<App />)
    await userEvent.setup().click(radio('Medium'))
    expect(checked()).toEqual(['Medium'])
    await userEvent.setup().click(screen.getByRole('button', { name: 'Clear' }))
    expect(checked()).toEqual([])
  })
})
