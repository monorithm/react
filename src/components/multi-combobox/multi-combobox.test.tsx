// The tests of the Multi-combobox. Each name starts with the id of a clause of ir/contracts/multi-combobox.json. The browser
// test (test/browser/multi-combobox.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import type { ComboboxOption } from '../combobox/combobox.types'
import { MultiCombobox, type MultiComboboxProps } from './multi-combobox'

const contract = loadContract('multi-combobox')
const regions: ComboboxOption[] = ['North', 'East', 'South', 'West', 'Coast', 'Islands'].map((label) => ({ value: label.toLowerCase(), label }))
const Regions = (props: Partial<MultiComboboxProps>) => (
  <MultiCombobox label="Regions" options={regions} name="regions" container="popover" placeholder="Search the regions" {...props} />
)

const input = () => screen.getByRole<HTMLInputElement>('combobox', { name: /Regions/ })
const chips = () => [...document.querySelectorAll('[data-part="chip"]')].map((chip) => chip.textContent)
const part = (name: string) => document.querySelector(`[data-part="${name}"]`)
const isOpen = () => input().getAttribute('aria-expanded') === 'true'
const option = (name: string) => screen.getByRole('option', { name })
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))
/** The values that the form sends. */
const sent = () => new FormData(document.querySelector('form') as HTMLFormElement).getAll('regions')
/** A form that tells each time that it sends. */
const Form = ({ onSend, children }: { onSend?: () => void; children: ReactNode }) => (
  <form
    id="order"
    onSubmit={(event) => {
      event.preventDefault()
      onSend?.()
    }}
  >
    {children}
    <button type="submit">Send</button>
    <button type="reset">Reset</button>
  </form>
)

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('MultiCombobox', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'chip', 'more', 'stay-open', 'checkbox', 'backspace', 'remove', 'keyboard', 'count', 'match', 'screen', 'layer', 'form',
      'field-focus', 'reset', 'required', 'field', 'direction', 'motion', 'moment', 'no-direct-feedback', 'disabled', 'disabled-focus', 'error',
    ].map((id) => `multi-combobox/${id}`)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id))).toEqual([])
  })

  it('multi-combobox/role: a combobox, and a listbox with more than one value', async () => {
    const user = userEvent.setup()
    render(<Regions defaultValue={['east']} />)
    await user.click(input())
    const list = await screen.findByRole('listbox', { name: 'Regions' })
    expect(list.getAttribute('aria-multiselectable')).toBe('true')
    expect(within(list).getAllByRole('option', { selected: true }).map((o) => o.textContent)).toEqual(['East'])
  })

  it.each(['popover', 'screen'] as const)('multi-combobox/role: the ref, the id, the description, and the data attributes arrive at the control (%s)', (container) => {
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Regions container={container} ref={ref} id="regions" aria-describedby="note" data-testid="regions" help="Help" defaultValue={['north']} />
        <p id="note">Note</p>
      </>,
    )
    const control = input()
    expect(ref.current).toBe(control)
    expect(control.id).toBe('regions')
    expect(control.dataset.testid).toBe('regions')
    const described = (control.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(expect.arrayContaining(['Note', 'Help', '1 selected: North']))
  })

  it('multi-combobox/role: axe finds no violation with chips, with the list open, and in the full-screen search', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Regions defaultValue={['north', 'east', 'south', 'west']} help="Help" />)
    expect(await violations(document.body)).toEqual([])
    await user.click(input())
    await screen.findByRole('listbox')
    expect(await violations(document.body)).toEqual([])
    rerender(<Regions key="screen" container="screen" defaultValue={['north']} />)
    expect(await violations(document.body)).toEqual([])
    await user.click(screen.getByRole('combobox', { name: 'Regions' }))
    await screen.findByRole('dialog', { name: 'Regions' })
    expect(await violations(document.body)).toEqual([])
  })

  it('multi-combobox/chip and multi-combobox/more: three chips, the number of the others, and all the names for assistive technology', () => {
    render(<Regions value={['north', 'east', 'south', 'west', 'coast']} />)
    expect(chips()).toEqual(['North', 'East', 'South'])
    expect(part('more')?.textContent).toBe('+ 2 more')
    const described = (input().getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described).toContain('5 selected: North, East, South, West, Coast')
    expect(input().placeholder).toBe('')
  })

  it('multi-combobox/chip: a value that is not in the options stays, and its chip shows the value', () => {
    render(
      <Form>
        <Regions options={undefined} search={() => new Promise(() => {})} defaultValue={['lake']} />
      </Form>,
    )
    expect([chips(), sent()]).toEqual([['lake'], ['lake']])
  })

  it('multi-combobox/stay-open and multi-combobox/checkbox: the list stays open, the query stays selected, a second selection removes the value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Regions onValueChange={onValueChange} />)
    await user.type(input(), 'st')
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['East', 'West', 'Coast'])
    await user.click(option('West'))
    expect(onValueChange).toHaveBeenLastCalledWith(['west'], [regions[3]])
    expect(isOpen()).toBe(true)
    expect(option('West').getAttribute('aria-selected')).toBe('true')
    expect(option('West').querySelector('[data-part="checkbox"]')).toBeTruthy()
    expect(document.activeElement).toBe(input())
    expect(input().value).toBe('st')
    expect([input().selectionStart, input().selectionEnd]).toEqual([0, 2])
    await user.click(option('West'))
    expect(onValueChange).toHaveBeenLastCalledWith([], [])
    await user.keyboard('n')
    expect(input().value).toBe('n')
  })

  it('multi-combobox/backspace: it removes the last value, also a value with no chip; with text, it removes only text', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Regions defaultValue={['north', 'east', 'south', 'west', 'coast']} onValueChange={onValueChange} />)
    await user.type(input(), 'x{Backspace}')
    expect(onValueChange).not.toHaveBeenCalled()
    await user.keyboard('{Backspace}')
    expect(onValueChange.mock.calls[0]?.[0]).toEqual(['north', 'east', 'south', 'west'])
    await user.keyboard('{Backspace}{Backspace}')
    expect(chips()).toEqual(['North', 'East'])
  })

  it('multi-combobox/remove: the button has the name of the value, and the focus goes to the input', async () => {
    const user = userEvent.setup()
    render(<Regions defaultValue={['north', 'east']} />)
    await user.click(screen.getByRole('button', { name: 'Remove North' }))
    expect(chips()).toEqual(['East'])
    expect(document.activeElement).toBe(input())
  })

  it('multi-combobox/keyboard: Enter adds the active option; Escape closes, then removes the text, and the values stay; Tab does not select', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <>
        <Regions defaultValue={['north']} onValueChange={onValueChange} />
        <button type="button">Next</button>
      </>,
    )
    await user.type(input(), 'co')
    await user.keyboard('{Enter}')
    expect(onValueChange).toHaveBeenLastCalledWith(['north', 'coast'], [regions[0], regions[4]])
    expect(isOpen()).toBe(true)
    await user.type(input(), 'is')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(isOpen()).toBe(false))
    await wait(50)
    expect(input().value).toContain('is')
    await user.keyboard('{Escape}')
    expect(input().value).toBe('')
    expect(chips()).toEqual(['North', 'Coast'])
    onValueChange.mockClear()
    await user.type(input(), 'isl')
    await user.tab()
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(onValueChange).not.toHaveBeenCalled()
    await waitFor(() => expect(input().value).toBe(''))
  })

  it('multi-combobox/keyboard: with no active option, Enter keeps the list and the text, and does not send the form', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Regions defaultValue={['north']} />
      </Form>,
    )
    await user.type(input(), 'zzz{Enter}')
    expect(onSend).not.toHaveBeenCalled()
    expect([isOpen(), input().value, chips()]).toEqual([true, 'zzz', ['North']])
    // With a closed list, Enter sends the form.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(isOpen()).toBe(false))
    await user.keyboard('{Enter}')
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('multi-combobox/count: the number of the selected values, the news of a change, and the number of results', async () => {
    const user = userEvent.setup()
    render(<Regions defaultValue={['north']} />)
    await user.click(input())
    await screen.findByRole('listbox')
    expect(part('count')?.textContent).toBe('1 of 6 selected')
    await user.click(option('East'))
    expect(part('count')?.textContent).toBe('2 of 6 selected')
    expect(part('news')?.textContent).toBe('East added')
    await user.click(option('North'))
    expect(part('news')?.textContent).toBe('North removed')
    await user.type(input(), 'st')
    await waitFor(() => expect(part('status')?.textContent).toBe('3 results'))
  })

  it('multi-combobox/match: the bold match, the locked option, and the empty result of the combobox', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Regions options={[...regions, { value: 'valley', label: 'Valley', locked: 'Approval needed' }]} onValueChange={onValueChange} />)
    await user.type(input(), 'val{Enter}')
    expect(part('match')?.textContent).toBe('Val')
    expect(part('lock')?.textContent).toBe('Approval needed')
    expect(onValueChange).not.toHaveBeenCalled()
    await user.type(input(), 'zz')
    expect(part('empty')?.textContent).toContain('valzz')
  })

  it('multi-combobox/match: while a search is not complete, Enter adds no option of the last query', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const answers: ((options: ComboboxOption[]) => void)[] = []
    const search = vi.fn(() => new Promise<ComboboxOption[]>((resolve) => answers.push(resolve)))
    render(<Regions search={search} onValueChange={onValueChange} />)
    // The list still shows the options of the start, and the first one is active.
    await user.type(input(), 'isl')
    expect(input().getAttribute('aria-activedescendant')).toBeTruthy()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1))
    await user.keyboard('{Enter}')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(input().value).toBe('isl')
    await act(async () => answers[0]?.(regions.slice(5)))
    await waitFor(() => expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Islands']))
    await user.keyboard('{Enter}')
    expect(onValueChange.mock.calls).toEqual([[['islands'], [regions[5]]]])
  })

  it('multi-combobox/screen: the full-screen search has the same options, and Done closes it', async () => {
    const user = userEvent.setup()
    render(<Regions container="screen" defaultValue={['north']} />)
    const trigger = screen.getByRole('combobox', { name: 'Regions' })
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Regions' })
    await user.click(within(dialog).getByRole('option', { name: 'East' }))
    await user.type(within(dialog).getByRole('combobox'), 'coa')
    await user.click(within(dialog).getByRole('option', { name: 'Coast' }))
    expect(within(dialog).getByRole<HTMLInputElement>('combobox').value).toBe('coa')
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(chips()).toEqual(['North', 'East', 'Coast'])
    await user.click(screen.getByRole('button', { name: 'Remove East' }))
    expect(chips()).toEqual(['North', 'Coast'])
    expect(document.activeElement).toBe(trigger)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('multi-combobox/form: the form sends each value under the name of the field', () => {
    const { container } = render(
      <form>
        <Regions defaultValue={['north', 'east', 'south', 'west']} />
      </form>,
    )
    expect(new FormData(container.querySelector('form') as HTMLFormElement).getAll('regions')).toEqual(['north', 'east', 'south', 'west'])
  })

  it.each(['popover', 'screen'] as const)('multi-combobox/reset: the first values come back, the text goes away, the app gets the values, and there is no moment (%s)', async (container) => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <Form>
          <Regions container={container} defaultValue={['north']} onValueChange={onValueChange} />
        </Form>
      </MomentProvider>,
    )
    await user.click(input())
    await user.click(await screen.findByRole('option', { name: 'East' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    if (container === 'popover') await user.type(input(), 'co')
    expect(sent()).toEqual(['north', 'east'])
    onValueChange.mockClear()
    events.length = 0
    await user.click(screen.getByText('Reset'))
    await waitFor(() => expect(sent()).toEqual(['north']))
    expect(chips()).toEqual(['North'])
    if (container === 'popover') expect(input().value).toBe('')
    expect(onValueChange.mock.calls).toEqual([[['north'], [regions[0]]]])
    expect(events.filter((event) => event.moment === 'select')).toEqual([])
    // A second reset changes nothing.
    await user.click(screen.getByText('Reset'))
    await wait(20)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('multi-combobox/reset: the first values come back when the app gives a new array at each render, and keeps its own values', async () => {
    const user = userEvent.setup()
    const App = () => {
      const [values, setValues] = useState('north')
      const [resets, setResets] = useState(0)
      return (
        <form onReset={() => setResets(resets + 1)}>
          <Regions value={values.split(' ')} onValueChange={(next) => setValues(next.join(' '))} />
          <button type="reset">Reset</button>
          <output>{resets}</output>
        </form>
      )
    }
    render(<App />)
    await user.type(input(), 'east{Enter}{Escape}')
    expect(sent()).toEqual(['north', 'east'])
    await user.click(screen.getByText('Reset'))
    await waitFor(() => expect(sent()).toEqual(['north']))
    expect(document.querySelector('output')?.textContent).toBe('1')
  })

  it.each(['popover', 'screen'] as const)('multi-combobox/required: assistive technology tells the state, and the browser does no check (%s)', async (container) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Regions container={container} required />
      </Form>,
    )
    expect(input().getAttribute('aria-required')).toBe('true')
    expect(document.querySelector(':required')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it.each(['popover', 'screen'] as const)('multi-combobox/field-focus: one call when the focus comes, and one when it goes out, not for the list or a chip (%s)', async (container) => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Regions container={container} defaultValue={['north']} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.click(input())
    await user.click(await screen.findByRole('option', { name: 'East' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Remove North' }))
    await wait(50)
    expect(calls).toEqual(['focus'])
    await user.click(screen.getByText('Next'))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
  })

  it('multi-combobox/layer: in a dialog, the list has the layer of the dialog', async () => {
    const user = userEvent.setup()
    render(
      <div className="z-(--mono-layer-dialog)">
        <Regions />
      </div>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    expect(document.querySelector('[data-mono="combobox"]:has([role="listbox"])')?.className.match(/z-\S+/g)).toEqual(['z-(--mono-layer-dialog)'])
    expect(document.querySelector('[data-trigger]')?.getAttribute('data-trigger')).toBe(input().id)
    // The area below it catches a press out of it: the dialog stays open (measured in Chrome).
    expect(part('backdrop')?.className).toContain('z-(--mono-layer-dialog)')
  })

  it('multi-combobox/moment and multi-combobox/no-direct-feedback: open, select for each change, and close; no haptic and no sound', async () => {
    const user = userEvent.setup()
    const feedback = watchFeedback()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <Regions />
      </MomentProvider>,
    )
    await user.type(input(), 'st{ArrowDown}{Enter}{Enter}')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(events.map((event) => `${event.source}:${event.moment}`)).toEqual(['open', 'select', 'select', 'close'].map((moment) => `multi-combobox:${moment}`))
    feedback.expectNone()
  })

  it('multi-combobox/moment: the error emits one moment when it shows, not at the first render, and not in a disabled field', () => {
    const events: string[] = []
    const sample = (props: Partial<MultiComboboxProps>) => (
      <MomentProvider onMoment={({ source, moment }) => events.push(`${source}:${moment}`)}>
        <Regions {...props} />
      </MomentProvider>
    )
    const { rerender } = render(sample({ error: 'Select one region or more' }))
    expect(events).toEqual([])
    rerender(sample({}))
    rerender(sample({ error: 'Select one region or more' }))
    rerender(sample({ error: 'Select two regions' }))
    expect(events).toEqual(['multi-combobox:error'])
    rerender(sample({}))
    rerender(sample({ disabled: true, error: 'Select one region or more' }))
    expect(events).toHaveLength(1)
  })

  it.each(['popover', 'screen'] as const)('multi-combobox/disabled-focus: a field that becomes disabled keeps the focus, and the user cannot change or send it (%s)', async (container) => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur] = [vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <Form onSend={onSend}>
        <Regions container={container} defaultValue={['north', 'east']} disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
      </Form>
    )
    const { rerender } = render(sample(false))
    const state = () => [document.activeElement === input(), input().disabled, input().getAttribute('aria-disabled'), sent()]
    // The remove button with the focus goes away: the focus moves to the control.
    act(() => screen.getByRole('button', { name: 'Remove East' }).focus())
    rerender(sample(true))
    expect(state()).toEqual([true, false, 'true', []])
    expect(part('box')?.hasAttribute('data-disabled')).toBe(true)
    await user.keyboard('x{ArrowDown}{ArrowLeft}{Escape}{Backspace}{Enter}')
    await user.click(input())
    expect([isOpen(), chips(), onSend.mock.calls, onValueChange.mock.calls]).toEqual([false, ['North', 'East'], [], []])
    rerender(sample(false))
    expect(state()).toEqual([true, false, null, ['north', 'east']])
    await user.keyboard(container === 'screen' ? '{Enter}' : '{ArrowDown}')
    await screen.findByRole('listbox')
    rerender(sample(true))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await wait(20)
    expect(state()).toEqual([true, false, 'true', []])
    expect(onBlur).not.toHaveBeenCalled()
    act(() => input().blur())
    expect([input().disabled, input().getAttribute('aria-disabled'), onBlur.mock.calls.length]).toEqual([true, null, 1])
  })

  it('multi-combobox/disabled and multi-combobox/error: no remove button and the cause; the error replaces the help text', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Regions disabled defaultValue={['north']} disabledReason="Finish the open orders first" />)
    expect(input().disabled).toBe(true)
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull()
    await user.click(input())
    expect(isOpen()).toBe(false)
    expect(part('help')?.textContent).toBe('Finish the open orders first')
    // A disabled field shows the cause, not the error.
    rerender(<Regions key="cause" disabled error="Select one region or more" disabledReason="Finish the open orders first" />)
    expect([part('error'), part('help')?.textContent]).toEqual([null, 'Finish the open orders first'])
    expect(document.querySelector('[aria-invalid="true"], [data-invalid]')).toBeNull()
    rerender(<Regions key="error" help="Help" error="Select one region or more" />)
    expect(part('help')).toBeNull()
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(part('error')?.textContent).toBe('Select one region or more')
  })
})
