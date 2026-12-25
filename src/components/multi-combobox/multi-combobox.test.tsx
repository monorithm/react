// The tests of the Multi-combobox. Each name starts with the id of a clause of ir/contracts/multi-combobox.json. The browser
// test (test/browser/multi-combobox.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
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

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

describe('MultiCombobox', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'chip', 'more', 'stay-open', 'checkbox', 'backspace', 'remove', 'keyboard', 'count', 'match', 'screen', 'form', 'field',
      'direction', 'motion', 'moment', 'no-direct-feedback', 'disabled', 'error',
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

  it('multi-combobox/moment and multi-combobox/no-direct-feedback: open, select for each change, and close; no haptic', async () => {
    const user = userEvent.setup()
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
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
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('multi-combobox/disabled and multi-combobox/error: no remove button and the cause; the error replaces the help text', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Regions disabled defaultValue={['north']} disabledReason="Finish the open orders first" />)
    expect(input().disabled).toBe(true)
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull()
    await user.click(input())
    expect(isOpen()).toBe(false)
    expect(part('help')?.textContent).toBe('Finish the open orders first')
    rerender(<Regions key="error" help="Help" error="Select one region or more" />)
    expect(part('help')).toBeNull()
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(part('error')?.textContent).toBe('Select one region or more')
  })
})
