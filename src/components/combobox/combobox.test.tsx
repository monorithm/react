// The tests of the Combobox. Each name starts with the id of a clause of ir/contracts/combobox.json. The browser test
// (test/browser/combobox.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Combobox, type ComboboxProps } from './combobox'
import { matchOptions, matchParts } from './combobox.match'
import type { ComboboxOption } from './combobox.types'

const contract = loadContract('combobox')

const topics: ComboboxOption[] = [
  { value: 'totes', label: 'Shopping totes', path: 'Luggage and bags' },
  { value: 'backpacks', label: 'Backpacks', path: 'Luggage and bags' },
  { value: 'handbags', label: 'Handbags', path: 'Clothing > Accessories' },
  { value: 'dresses', label: 'Dresses', path: 'Clothing', locked: 'Approval needed' },
  { value: 'cafe', label: 'Caf\u00e9 tables', path: 'Furniture' },
]

const Topic = (props: Partial<ComboboxProps>) => <Combobox label="Category" options={topics} name="category" container="popover" {...props} />

const input = () => screen.getByRole<HTMLInputElement>('combobox', { name: /Category/ })
const names = () => [...document.querySelectorAll('[role="option"] [data-part="name"]')].map((e) => e.textContent)
const active = () => {
  const id = input().getAttribute('aria-activedescendant')
  return id ? (document.getElementById(id)?.querySelector('[data-part="name"]')?.textContent ?? null) : null
}
const isOpen = () => input().getAttribute('aria-expanded') === 'true'
const part = (name: string) => document.querySelector(`[data-part="${name}"]`)
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Combobox', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'field', 'match', 'match-sign', 'path', 'empty-query', 'loading', 'no-result', 'list-error', 'locked', 'keyboard',
      'escape', 'value', 'active-option', 'list', 'screen', 'density', 'count', 'direction', 'motion', 'moment',
      'no-direct-feedback', 'disabled', 'error',
    ].map((id) => `combobox/${id}`)
    const other = contract.clauses.filter((clause) => clause.level === 'SHOULD').map((clause) => clause.id)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id) && !other.includes(id))).toEqual([])
  })

  it('combobox/role: a combobox with the label as its name, and a listbox with the name, the path, and the state of each option', async () => {
    const user = userEvent.setup()
    render(<Topic defaultValue="backpacks" />)
    expect(input().getAttribute('aria-autocomplete')).toBe('list')
    expect(isOpen()).toBe(false)
    await user.click(input())
    const list = await screen.findByRole('listbox', { name: 'Category' })
    expect(input().getAttribute('aria-controls')).toBe(list.id)
    expect(within(list).getByRole('option', { name: 'Backpacks Luggage and bags', selected: true })).toBeTruthy()
    expect(within(list).getAllByRole('option', { selected: false })).toHaveLength(4)
  })

  it('combobox/role: axe finds no violation at rest, with the list open, with no result, and in the full-screen search', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Topic defaultValue="backpacks" optional />)
    expect(await violations(document.body)).toEqual([])
    await user.click(input())
    await screen.findByRole('listbox')
    expect(await violations(document.body)).toEqual([])
    await user.clear(input())
    await user.type(input(), 'zzz')
    expect(await violations(document.body)).toEqual([])
    rerender(<Topic key="screen" container="screen" suggestions={[{ label: 'Recent', options: topics.slice(0, 2) }]} error="Select a category" />)
    await user.click(screen.getByRole('combobox', { name: 'Category' }))
    await screen.findByRole('dialog', { name: 'Category' })
    expect(await violations(document.body)).toEqual([])
  })

  it('combobox/match: each word must be in the path or the name; case and accents change nothing; a match in the name comes first', () => {
    const find = (query: string) => matchOptions(topics, query).map((option) => option.value)
    expect(find('BAG')).toEqual(['handbags', 'totes', 'backpacks'])
    expect(find('luggage tote')).toEqual(['totes'])
    expect(find('cafe')).toEqual(['cafe'])
    expect(find('caf\u00e9')).toEqual(['cafe'])
    expect(find('luggage dress')).toEqual([])
    expect(find('  ')).toEqual(topics.map((option) => option.value))
  })

  it('combobox/match-sign: only the matched part of the name is bold, also with an accent', async () => {
    const user = userEvent.setup()
    render(<Topic />)
    await user.type(input(), 'cafe')
    expect(document.querySelector('[data-part="match"]')?.tagName).toBe('B')
    expect(document.querySelector('[data-part="match"]')?.textContent).toBe('Caf\u00e9')
    // The accent is a separate character in this name.
    expect(matchParts('Cafe\u0301 bar', 'cafe')).toEqual([{ text: 'Cafe\u0301', hit: true }, { text: ' bar', hit: false }])
    expect(matchParts('Shopping totes', 'to sho').filter((p) => p.hit).map((p) => p.text)).toEqual(['Sho', 'to'])
  })

  it('combobox/path: the path is below the name, and below the box when the option is selected', async () => {
    const user = userEvent.setup()
    render(<Topic help="Buyers filter by it" />)
    expect(part('help')?.textContent).toBe('Buyers filter by it')
    await user.type(input(), 'handb')
    expect(part('path')?.textContent).toBe('Clothing > Accessories')
    await user.keyboard('{Enter}')
    expect(input().value).toBe('Handbags')
    expect(part('help')?.textContent).toBe('Clothing > Accessories')
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toBe('Clothing > Accessories')
  })

  it('combobox/empty-query: the groups of the app show before the user types, then the results replace them', async () => {
    const user = userEvent.setup()
    render(<Topic suggestions={[{ label: 'Recent', options: topics.slice(0, 1) }, { label: 'From your products', options: topics.slice(2, 3) }]} />)
    await user.click(input())
    expect(within(await screen.findByRole('group', { name: 'Recent' })).getAllByRole('option')).toHaveLength(1)
    expect(names()).toEqual(['Shopping totes', 'Handbags'])
    expect(part('count')).toBeNull()
    await user.type(input(), 'back')
    expect(names()).toEqual(['Backpacks'])
    expect(screen.queryByRole('group', { name: 'Recent' })).toBeNull()
    expect(part('count')?.textContent).toBe('1 result')
  })

  it('combobox/loading: the search waits 200 ms, the loading row shows after 300 ms, and the last results stay', async () => {
    vi.useFakeTimers()
    const answers: ((options: ComboboxOption[]) => void)[] = []
    const search = vi.fn((_query: string, _signal: AbortSignal) => new Promise<ComboboxOption[]>((resolve) => answers.push(resolve)))
    render(<Topic options={undefined} search={search} />)
    const type = (value: string) => fireEvent.input(input(), { target: { value }, inputType: 'insertText' })
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    fireEvent.focus(input())
    type('b')
    await pass(100)
    type('ba')
    await pass(199)
    expect(search).not.toHaveBeenCalled()
    await pass(1)
    expect(search.mock.calls.map((call) => call[0])).toEqual(['ba'])
    expect(part('empty')).toBeNull()
    await pass(299)
    expect(part('loading')).toBeNull()
    await pass(1)
    expect(part('loading')?.textContent).toBe('Searching')
    answers[0]?.(topics.slice(0, 2))
    await pass(0)
    expect(part('loading')).toBeNull()
    expect(names()).toEqual(['Shopping totes', 'Backpacks'])
    type('bac')
    await pass(600)
    // The last results stay with the loading row.
    expect(part('loading')).toBeTruthy()
    expect(names()).toEqual(['Shopping totes', 'Backpacks'])
    type('back')
    expect(search.mock.calls[1]?.[1].aborted).toBe(true)
  })

  it('combobox/no-result: the list repeats the query and tells what to do', async () => {
    const user = userEvent.setup()
    render(<Topic />)
    await user.type(input(), 'kite')
    expect(part('empty')?.textContent).toBe('No option matches \u201ckite\u201d. Use a shorter word, or a different word.')
    expect(names()).toEqual([])
  })

  it('combobox/list-error: the error has a button, Enter tries again, and the typed text stays', async () => {
    const user = userEvent.setup()
    const search = vi.fn(() => Promise.reject(new Error('offline')) as Promise<ComboboxOption[]>)
    render(<Topic options={undefined} search={search} messages={{ error: 'Cannot load the categories.' }} />)
    await user.type(input(), 'bag')
    await waitFor(() => expect(part('list-error')?.textContent).toContain('Cannot load the categories.'))
    expect(input().value).toBe('bag')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(search).toHaveBeenCalledTimes(2))
    expect(document.activeElement).toBe(input())
    await waitFor(() => expect(part('list-error')).toBeTruthy())
    search.mockImplementation(() => Promise.resolve(topics.slice(0, 1)))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(names()).toEqual(['Shopping totes']))
    expect(input().value).toBe('bag')
  })

  it('combobox/locked: the arrow keys move to a locked option, and Enter or a press on it changes nothing', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Topic onValueChange={onValueChange} />)
    await user.type(input(), 'clothing')
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(active()).toBe('Dresses'))
    const option = screen.getByRole('option', { name: /Dresses/ })
    expect(option.getAttribute('aria-disabled')).toBe('true')
    expect(option.querySelector('[data-part="lock"]')?.textContent).toBe('Approval needed')
    await user.keyboard('{Enter}')
    await user.click(option)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(isOpen()).toBe(true)
    expect(part('lock')).toBeTruthy()
  })

  it('combobox/keyboard: the focus stays in the input; the arrows move, the first result is active, Enter selects, Tab does not', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <>
        <Topic onValueChange={onValueChange} />
        <button type="button">Next</button>
      </>,
    )
    await user.tab()
    expect(document.activeElement).toBe(input())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(isOpen()).toBe(true))
    await waitFor(() => expect(active()).toBe('Shopping totes'))
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(active()).toBe('Backpacks'))
    await user.keyboard('{ArrowUp}{ArrowUp}')
    await waitFor(() => expect(active()).toBe('Shopping totes'))
    expect(document.activeElement).toBe(input())
    await user.type(input(), 'handb')
    await waitFor(() => expect(active()).toBe('Handbags'))
    await user.tab()
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(document.activeElement).not.toBe(input())
    await user.click(input())
    await user.type(input(), 'handb{Enter}')
    expect(onValueChange).toHaveBeenCalledWith('handbags', topics[2])
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(document.activeElement).toBe(input())
  })

  it('combobox/escape: the first Escape closes the list, and the second removes the text and the value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const outer = vi.fn()
    render(
      <div onKeyDown={(event) => event.key === 'Escape' && outer()}>
        <Topic defaultValue="backpacks" onValueChange={onValueChange} />
      </div>,
    )
    await user.click(input())
    await waitFor(() => expect(isOpen()).toBe(true))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(input().value).toBe('Backpacks')
    expect(onValueChange).not.toHaveBeenCalled()
    await wait(50)
    await user.keyboard('{Escape}')
    expect(input().value).toBe('')
    expect(onValueChange).toHaveBeenCalledWith(null, null)
    outer.mockClear()
    await user.keyboard('{Escape}')
    expect(outer).toHaveBeenCalledTimes(1)
  })

  it('combobox/value: the name of the option comes back, an empty input has no value, and the form sends the value', async () => {
    const user = userEvent.setup()
    const { container, rerender } = render(
      <form>
        <Topic defaultValue="backpacks" />
      </form>,
    )
    const data = () => new FormData(container.querySelector('form') as HTMLFormElement).get('category')
    expect(input().value).toBe('Backpacks')
    expect(data()).toBe('backpacks')
    await user.type(input(), 'x')
    await user.click(document.body)
    await waitFor(() => expect(input().value).toBe('Backpacks'))
    expect(data()).toBe('backpacks')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input().value).toBe('')
    expect(data()).toBe('')
    expect(document.activeElement).toBe(input())
    // The app gives the value.
    rerender(<Topic key="controlled" value="totes" />)
    expect(input().value).toBe('Shopping totes')
    rerender(<Topic key="controlled" value="handbags" />)
    expect(input().value).toBe('Handbags')
  })

  it('combobox/screen: at a width of less than 768 px, a tap opens a full-screen search with the same options', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width < 768px)', addEventListener() {}, removeEventListener() {} }))
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Topic container={undefined} onValueChange={onValueChange} placeholder="Search the categories" />)
    const trigger = screen.getByRole('combobox', { name: 'Category' })
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.textContent).toBe('Search the categories')
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Category' })
    const search = within(dialog).getByRole('combobox', { name: 'Category' })
    await waitFor(() => expect(document.activeElement).toBe(search))
    await user.type(search, 'back')
    await user.click(within(dialog).getByRole('option', { name: /Backpacks/ }))
    expect(onValueChange).toHaveBeenCalledWith('backpacks', topics[1])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(trigger.textContent).toBe('Backpacks')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    await user.click(trigger)
    // The search starts empty, with all the options.
    await waitFor(() => expect(names()).toHaveLength(5))
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // A key on the closed field opens the search with that character. It does not select an option.
    onValueChange.mockClear()
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    await user.keyboard('h')
    await waitFor(() => expect(names()).toEqual(['Shopping totes', 'Handbags', 'Dresses']))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('combobox/count: the live region tells the number after the user stops typing', async () => {
    const user = userEvent.setup()
    render(<Topic />)
    await user.click(input())
    await screen.findByRole('listbox')
    const status = () => part('status')?.textContent
    await user.type(input(), 'bag')
    expect(part('count')?.textContent).toBe('3 results')
    expect(status()).not.toBe('3 results')
    await waitFor(() => expect(status()).toBe('3 results'))
    expect(part('status')?.getAttribute('aria-live')).toBe('polite')
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1)
  })

  it('combobox/moment: open, then select before close; the arrows and the keys emit no moment', async () => {
    const user = userEvent.setup()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <Topic />
      </MomentProvider>,
    )
    await user.type(input(), 'bag{ArrowDown}{Enter}')
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(events.map((event) => `${event.source}:${event.moment}`)).toEqual(['combobox:open', 'combobox:select', 'combobox:close'])
  })

  it('combobox/no-direct-feedback: the combobox starts no haptic and no sound', async () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { vibrate }))
    render(<Topic />)
    fireEvent.click(input())
    expect(vibrate).not.toHaveBeenCalled()
    expect(contract.clauses.find((clause) => clause.id === 'combobox/no-direct-feedback')?.level).toBe('NEVER')
  })

  it('combobox/disabled: the list does not open, and the help text tells the cause', async () => {
    const user = userEvent.setup()
    render(<Topic disabled defaultValue="totes" help="Help" disabledReason="An order uses this category" />)
    expect(input().disabled).toBe(true)
    await user.click(input())
    await user.click(screen.getByRole('button', { name: 'Show the options' }))
    expect(isOpen()).toBe(false)
    expect(part('help')?.textContent).toBe('An order uses this category')
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })

  it('combobox/error: the error replaces the help text and is the description of the input', () => {
    render(<Topic help="Help" error="Select a category" />)
    expect(part('help')).toBeNull()
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toBe('Select a category')
  })
})
