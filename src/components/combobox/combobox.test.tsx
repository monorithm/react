// The tests of the Combobox. Each name starts with the id of a clause of ir/contracts/combobox.json. The browser test
// (test/browser/combobox.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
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
/** The values that the form sends. */
const sent = (name = 'category') => new FormData(document.querySelector('form') as HTMLFormElement).getAll(name)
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
/** A search on a server. The test gives each answer. */
function slowSearch() {
  const answers: ((options: ComboboxOption[]) => void)[] = []
  const search = vi.fn((_query: string, _signal: AbortSignal) => new Promise<ComboboxOption[]>((resolve) => answers.push(resolve)))
  return { search, answer: (index: number, options: ComboboxOption[]) => act(async () => answers[index]?.(options)) }
}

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
      'enter', 'escape', 'value', 'active-option', 'list', 'layer', 'screen', 'density', 'count', 'direction', 'motion', 'moment',
      'no-direct-feedback', 'disabled', 'disabled-focus', 'error', 'field-focus', 'form', 'reset', 'autofill', 'required',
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

  it.each(['popover', 'screen'] as const)('combobox/role: the ref, the id, the description, and the data attributes arrive at the control (%s)', (container) => {
    const ref = createRef<HTMLElement>()
    const { rerender } = render(
      <>
        <Topic container={container} ref={ref} id="topic" aria-describedby="note" data-testid="topic" help="Help" className="mine" />
        <p id="note">Note</p>
      </>,
    )
    const control = input()
    expect(ref.current).toBe(control)
    expect(control.id).toBe('topic')
    expect(control.dataset.testid).toBe('topic')
    const described = () => (control.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(described()).toEqual(expect.arrayContaining(['Note', 'Help']))
    expect(document.querySelector('.mine')?.getAttribute('data-mono')).toBe('combobox')
    rerender(<div />)
    expect(ref.current).toBeNull()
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

  it('combobox/match: a letter with a stroke or a hook matches its plain letter, and the bold part is correct', () => {
    const labels = ['\u0141\u00f3d\u017a', 'Troms\u00f8', 'Stra\u00dfe', 'A\u014bl\u0254', '\u00c6r\u00f8', 'Di\u0307yarbak\u0131r']
    const options = labels.map((label) => ({ value: label, label }))
    const find = (query: string) => matchOptions(options, query).map((option) => option.label)
    expect(['lodz', 'TROMSO', 'strasse', 'anlo', 'aero', 'diyarbakir'].map((query) => find(query)[0])).toEqual(labels)
    // The letter of the name finds the same options.
    expect(find('\u0142\u00f3d\u017a')).toEqual(['\u0141\u00f3d\u017a'])
    const bold = (label: string, query: string) => matchParts(label, query).filter((part) => part.hit).map((part) => part.text)
    expect(bold('Troms\u00f8 harbor', 'tromso')).toEqual(['Troms\u00f8'])
    // One letter of the name gives two letters: it is bold also when the query has only the first one.
    expect(bold('Stra\u00dfe', 'stras')).toEqual(['Stra\u00df'])
    expect(bold('Stra\u00dfe', 'strasse')).toEqual(['Stra\u00dfe'])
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

  it('combobox/enter: while a search is not complete, Enter selects no option of the last query', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const onSend = vi.fn()
    const { search, answer } = slowSearch()
    render(
      <Form onSend={onSend}>
        <Topic options={topics} search={search} onValueChange={onValueChange} />
      </Form>,
    )
    // The first query: the list still shows the options of the start.
    await user.type(input(), 'back')
    expect(active()).toBe('Shopping totes')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1))
    await answer(0, topics.slice(1, 2))
    await waitFor(() => expect(names()).toEqual(['Backpacks']))
    // The second query: the list still shows the results of the first one, also when the loading row shows.
    await user.clear(input())
    await user.type(input(), 'back')
    await waitFor(() => expect(search).toHaveBeenCalledTimes(2))
    await answer(1, topics.slice(1, 2))
    await user.type(input(), 'z')
    expect(names()).toEqual(['Backpacks'])
    await user.keyboard('{Enter}')
    await waitFor(() => expect(part('loading')).toBeTruthy())
    await user.keyboard('{Enter}')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onSend).not.toHaveBeenCalled()
    expect(input().value).toBe('backz')
    expect(isOpen()).toBe(true)
    // The results of the query: Enter selects the active option.
    await answer(2, topics.slice(2, 3))
    await waitFor(() => expect(active()).toBe('Handbags'))
    await user.keyboard('{Enter}')
    expect(onValueChange.mock.calls).toEqual([['handbags', topics[2]]])
    expect(onSend).not.toHaveBeenCalled()
  })

  it('combobox/enter: with no active option, Enter keeps the list and the text, and does not send the form; with a closed list, it sends the form', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Topic />
      </Form>,
    )
    await user.click(input())
    await waitFor(() => expect(isOpen()).toBe(true))
    await user.keyboard('{Enter}')
    await user.type(input(), 'zzz')
    expect(part('empty')).toBeTruthy()
    await user.keyboard('{Enter}')
    expect(onSend).not.toHaveBeenCalled()
    expect([isOpen(), input().value]).toEqual([true, 'zzz'])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(isOpen()).toBe(false))
    await user.keyboard('{Enter}')
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('combobox/enter: in the full-screen search, Enter with no result keeps the search and the text', async () => {
    const user = userEvent.setup()
    render(<Topic container="screen" />)
    await user.click(input())
    const search = within(await screen.findByRole('dialog')).getByRole<HTMLInputElement>('combobox')
    await user.type(search, 'zzz{Enter}')
    await wait(50)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(search.value).toBe('zzz')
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

  it.each(['popover', 'screen'] as const)('combobox/value: a saved value with no option stays; the field shows it, and the form sends it (%s)', async (container) => {
    const user = userEvent.setup()
    const { search } = slowSearch()
    const shown = () => (container === 'popover' ? input().value : input().textContent)
    const saved = (options?: ComboboxOption[]) => (
      <Form>
        <Topic container={container} options={options} search={search} defaultValue="handbags" />
      </Form>
    )
    const { rerender } = render(saved())
    expect(sent()).toEqual(['handbags'])
    expect(shown()).toBe('handbags')
    // It also stays when the user looks at the list and leaves.
    await user.click(input())
    await wait(50)
    await user.keyboard('{Escape}')
    await wait(50)
    expect(sent()).toEqual(['handbags'])
    // The app loads the option: its name shows.
    rerender(saved(topics))
    await waitFor(() => expect(shown()).toBe('Handbags'))
    expect(sent()).toEqual(['handbags'])
    rerender(
      <Form>
        <Topic key="empty" container={container} defaultValue="" placeholder="Search" />
      </Form>,
    )
    // An empty text is no value.
    expect(sent()).toEqual([''])
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })

  it('combobox/value: the name comes back when the app keeps the value after a press on the clear button', async () => {
    const user = userEvent.setup()
    render(<Topic value="totes" />)
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input().value).toBe('')
    await user.tab()
    expect(input().value).toBe('Shopping totes')
  })

  it('combobox/form and combobox/reset: the form sends the value; a reset brings the first value back, tells the app, and emits no moment', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <Form>
          <Topic defaultValue="backpacks" onValueChange={onValueChange} />
        </Form>
      </MomentProvider>,
    )
    expect(sent()).toEqual(['backpacks'])
    await user.clear(input())
    await user.type(input(), 'handb{Enter}')
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(sent()).toEqual(['handbags'])
    onValueChange.mockClear()
    events.length = 0
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(sent()).toEqual(['backpacks']))
    expect(input().value).toBe('Backpacks')
    expect(onValueChange.mock.calls).toEqual([['backpacks', topics[1]]])
    expect(events).toEqual([])
    // A second reset changes nothing.
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await wait(20)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('combobox/reset: also with no first value, in the full-screen search, and for a field that is outside its form', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Form>{null}</Form>
        <Topic container="screen" form="order" placeholder="Search" />
      </>,
    )
    await user.click(input())
    await user.click(await screen.findByRole('option', { name: /Backpacks/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect([sent(), input().textContent]).toEqual([['backpacks'], 'Backpacks'])
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect([sent(), input().textContent]).toEqual([[''], 'Search']))
  })

  it('combobox/autofill: an autofill selects the option with the value or the name, but not a locked option', async () => {
    const onValueChange = vi.fn()
    render(<Topic autoComplete="country" onValueChange={onValueChange} />)
    const autofill = async (value: string) => {
      fireEvent.change(document.querySelector('input[autocomplete="country"]') as Element, { target: { value } })
      await wait(20)
    }
    await autofill('handbags')
    await autofill('Backpacks')
    expect(onValueChange.mock.calls).toEqual([
      ['handbags', topics[2]],
      ['backpacks', topics[1]],
    ])
    await autofill('dresses')
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(input().value).toBe('Backpacks')
  })

  it.each(['popover', 'screen'] as const)('combobox/required: assistive technology tells the state, and the browser does no check (%s)', async (container) => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Topic container={container} required />
      </Form>,
    )
    expect(input().getAttribute('aria-required')).toBe('true')
    expect(document.querySelector(':required')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it.each(['popover', 'screen'] as const)('combobox/field-focus: one call when the focus comes, and one when it goes out, not for the list (%s)', async (container) => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Topic container={container} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    const control = input()
    await user.click(control)
    await screen.findByRole('listbox')
    await wait(50)
    // The full-screen search has its own input, and the focus is there.
    expect(document.activeElement === control).toBe(container === 'popover')
    await user.click(screen.getByRole('option', { name: /Backpacks/ }))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await wait(50)
    expect(calls).toEqual(['focus'])
    // The clear button is a part of the field.
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await wait(20)
    expect(calls).toEqual(['focus'])
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
    expect(document.activeElement?.textContent).toBe('Next')
  })

  it('combobox/field-focus: a press on a different control with the list open is one end', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Topic onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.type(input(), 'ba')
    await user.click(screen.getByText('Next'))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
    await wait(50)
    expect([calls, isOpen(), document.activeElement?.textContent]).toEqual([['focus', 'blur'], false, 'Next'])
  })

  it('combobox/layer: in a dialog, the list has the layer of the dialog', async () => {
    const user = userEvent.setup()
    const layer = () => document.querySelector('[data-mono="combobox"]:has([role="listbox"])')?.className.match(/z-\S+/g)
    const { rerender } = render(<Topic />)
    await user.click(input())
    await screen.findByRole('listbox')
    expect([layer(), part('backdrop')]).toEqual([['z-(--mono-layer-popover)'], null])
    rerender(
      <div key="dialog" className="z-(--mono-layer-dialog)">
        <Topic />
      </div>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    expect(layer()).toEqual(['z-(--mono-layer-dialog)'])
    // A dialog that a selection opens gives the focus back to the control of the field.
    expect(document.querySelector('[data-trigger]')?.getAttribute('data-trigger')).toBe(input().id)
    // The area below it catches a press out of it: the dialog stays open (measured in Chrome).
    expect(part('backdrop')?.className).toContain('z-(--mono-layer-dialog)')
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

  it('combobox/moment: the error emits one moment when it shows, not at the first render, and not in a disabled combobox', () => {
    const events: string[] = []
    const sample = (props: Partial<ComboboxProps>) => (
      <MomentProvider onMoment={({ source, moment }) => events.push(`${source}:${moment}`)}>
        <Topic {...props} />
      </MomentProvider>
    )
    const { rerender } = render(sample({ error: 'Select a category' }))
    expect(events).toEqual([])
    rerender(sample({}))
    rerender(sample({ error: 'Select a category' }))
    rerender(sample({ error: 'Select a different category' }))
    expect(events).toEqual(['combobox:error'])
    rerender(sample({}))
    rerender(sample({ disabled: true, error: 'Select a category' }))
    expect(events).toHaveLength(1)
  })

  it('combobox/no-direct-feedback: the combobox starts no haptic and no sound', async () => {
    const user = userEvent.setup()
    const feedback = watchFeedback()
    render(<Topic />)
    await user.type(input(), 'bag{Enter}')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    feedback.expectNone()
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

  it.each(['popover', 'screen'] as const)('combobox/disabled-focus: a combobox that becomes disabled keeps the focus, and the user cannot change or send it (%s)', async (container) => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur] = [vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <Form onSend={onSend}>
        <Topic container={container} defaultValue="totes" disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
      </Form>
    )
    const { rerender } = render(sample(false))
    const state = () => [document.activeElement === input(), input().disabled, input().getAttribute('aria-disabled'), sent()]
    act(() => input().focus())
    rerender(sample(true))
    expect(state()).toEqual([true, false, 'true', []])
    expect(part('box')?.hasAttribute('data-disabled')).toBe(true)
    await user.keyboard('x{ArrowDown}{Escape}{Backspace}{Enter}')
    await user.click(input())
    expect([isOpen(), onSend.mock.calls, onValueChange.mock.calls]).toEqual([false, [], []])
    // The app enables the combobox again, and the user continues.
    rerender(sample(false))
    expect(state()).toEqual([true, false, null, ['totes']])
    await user.keyboard(container === 'screen' ? '{Enter}' : '{ArrowDown}')
    await screen.findByRole('listbox')
    // An open list closes, and the focus is on the control.
    rerender(sample(true))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await wait(20)
    expect(state()).toEqual([true, false, 'true', []])
    expect(onBlur).not.toHaveBeenCalled()
    act(() => input().blur())
    expect([input().disabled, input().getAttribute('aria-disabled'), onBlur.mock.calls.length]).toEqual([true, null, 1])
  })

  it.each(['popover', 'screen'] as const)('combobox/disabled: a disabled combobox shows the cause, not the error (%s)', (container) => {
    render(<Topic container={container} disabled error="Select a category" disabledReason="An order uses this category" />)
    expect([part('error'), part('help')?.textContent]).toEqual([null, 'An order uses this category'])
    expect(document.querySelector('[aria-invalid="true"], [data-invalid]')).toBeNull()
  })

  it('combobox/error: the error replaces the help text and is the description of the input', () => {
    render(<Topic help="Help" error="Select a category" />)
    expect(part('help')).toBeNull()
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toBe('Select a category')
  })
})
