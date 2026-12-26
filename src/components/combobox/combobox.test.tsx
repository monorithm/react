// The tests of the Combobox. Each name starts with the id of a clause of ir/contracts/combobox.json. The browser test
// (test/browser/combobox.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode, StrictMode, Suspense, use } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { matchParts } from '@monorithm/react/lib/match'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Combobox, type ComboboxProps } from './combobox'
import { matchOptions } from './combobox.match'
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
/** A phone in portrait, or in landscape. The result turns it: a phone in landscape has the width of a tablet. */
function phone(narrow = true) {
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: narrow && query === '(width < 768px)',
    addEventListener: (_type: string, run: () => void) => listeners.add(run),
    removeEventListener: (_type: string, run: () => void) => listeners.delete(run),
  }))
  return () =>
    act(() => {
      narrow = !narrow
      for (const run of listeners) run()
    })
}
/** The user types in the HTML of the server before the page runs. The focus is in the field, or the user moved on. */
const typeEarly = (field: ReactNode, text: string, stays: boolean) => {
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = renderToString(field)
  const control = container.querySelector<HTMLInputElement>('[data-part="input"]') as HTMLInputElement
  if (stays) control.focus()
  control.value = text
  return Object.assign(render(field, { container, hydrate: true }), { control })
}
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
/** The lists that close from now on stay in the page, the same as during their fade. jsdom has no transitions. */
const holdFade = () =>
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [{ finished: new Promise(() => {}) }] })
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
  Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations')
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Combobox', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'field', 'early-text', 'match', 'match-sign', 'path', 'empty-query', 'loading', 'no-result', 'list-error', 'locked', 'keyboard',
      'enter', 'escape', 'value', 'active-option', 'list', 'layer', 'screen', 'density', 'count', 'direction', 'motion', 'moment',
      'no-direct-feedback', 'forced-colors', 'disabled', 'disabled-focus', 'error', 'field-focus', 'form', 'reset', 'autofill', 'required', 'language',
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

  it('combobox/role: a text that the app does not have keeps its default in English', async () => {
    const user = userEvent.setup()
    // For example, a translation that is missing.
    render(<Topic messages={{ open: undefined, count: undefined, clear: 'Remove' }} defaultValue="totes" />)
    expect(screen.getByRole('button', { name: 'Remove' })).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Show the options' }))
    await user.clear(input())
    await user.type(input(), 'bags')
    expect(part('count')?.textContent).toBe('3 results')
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

  it('combobox/match: the full name comes first, and then the names that start with the query', () => {
    const options = [
      { value: 'IO', label: 'British Indian Ocean Territory' },
      { value: 'UA', label: 'Ukraine' },
      { value: 'US-IN', label: 'Indiana' },
      { value: 'IN', label: 'India' },
      { value: 'GB', label: 'United Kingdom', keywords: 'GB UK' },
    ]
    const find = (query: string) => matchOptions(options, query).map((option) => option.value)
    expect(find('india')).toEqual(['IN', 'US-IN', 'IO'])
    expect(find('ind')).toEqual(['US-IN', 'IN', 'IO'])
    // A word that does not show comes first only when it is the full query.
    expect([find('uk'), find('u'), find('gb')]).toEqual([['GB', 'UA'], ['UA', 'GB'], ['GB']])
  })

  it('combobox/match: a sign that does not show, and a wide letter, change nothing', () => {
    // The Persian name of Hong Kong has a sign between its two words that does not show.
    const [hong, kong] = ['\u0647\u0646\u06af', '\u06a9\u0646\u06af']
    const options = [`${hong}\u200c${kong}`, 'India'].map((label) => ({ value: label, label }))
    const find = (query: string) => matchOptions(options, query).map((option) => option.label)
    expect([find(`${hong}\u200c${kong}`), find(hong + kong)]).toEqual([[`${hong}\u200c${kong}`], [`${hong}\u200c${kong}`]])
    expect([find('\u200eIndia\u200f'), find('\uff29\uff4e\uff44\uff49\uff41')]).toEqual([['India'], ['India']])
    expect(matchParts('Co\u200cop', 'coop')).toEqual([{ text: 'Co\u200cop', hit: true }])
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

  it('combobox/match: each letter that Unicode does not separate matches its plain letters', () => {
    const plain = {
      '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe', '\u00f0': 'd', '\u00fe': 'th', '\u00f8': 'o', '\u0111': 'd', '\u0127': 'h',
      '\u0131': 'i', '\u0142': 'l', '\u014b': 'n', '\u0167': 't', '\u0253': 'b', '\u0254': 'o', '\u0256': 'd', '\u0257': 'd',
      '\u025b': 'e', '\u0263': 'g', '\u0272': 'n', '\u028b': 'v', '\u0192': 'f', '\u0199': 'k', '\u01b4': 'y',
    }
    const lost = Object.entries(plain).filter(([letter, text]) => matchOptions([{ value: letter, label: `x${letter}x` }], `x${text}x`).length === 0)
    expect(lost).toEqual([])
  })

  it.each([
    ['Hindi, black and banana', '\u0915\u093e\u0932\u093e', '\u0915\u0947\u0932\u093e'],
    ['Thai, forest and aunt', '\u0e1b\u0e48\u0e32', '\u0e1b\u0e49\u0e32'],
    ['Tamil, stone and leg', '\u0b95\u0bb2\u0bcd', '\u0b95\u0bbe\u0bb2\u0bcd'],
    ['Japanese, pa and ba', '\u30d1\u30ea', '\u30d0\u30ea'],
  ])('combobox/match: a mark that is a letter changes the name (%s)', (_, first, second) => {
    const options = [first, second].map((label) => ({ value: label, label }))
    expect(matchOptions(options, second).map((option) => option.label)).toEqual([second])
  })

  it('combobox/match: an accent of Greek, a point of Hebrew, and a vowel sign of Arabic change nothing, and Greek has one sigma', () => {
    const labels = ['\u0391\u03b8\u03ae\u03bd\u03b1', '\u05e9\u05c1\u05b8\u05dc\u05d5\u05b9\u05dd', '\u0631\u064e\u062d\u0652\u0645\u0670\u0646', '\u0398\u03b5\u03c3\u03c3\u03b1\u03bb\u03af\u03b1']
    const options = labels.map((label) => ({ value: label, label }))
    const find = (query: string) => matchOptions(options, query).map((option) => option.label)
    // The last query has capitals, thus its small letters end with the sigma of the end of a word.
    const queries = ['\u03b1\u03b8\u03b7\u03bd\u03b1', '\u05e9\u05dc\u05d5\u05dd', '\u0631\u062d\u0645\u0646', '\u0398\u0395\u03a3']
    expect(queries.map(find)).toEqual(labels.map((label) => [label]))
  })

  it('combobox/match-sign: a vowel sign stays with its letter', () => {
    expect(matchParts('\u0915\u093e\u0932\u093e', '\u0915')).toEqual([{ text: '\u0915\u093e', hit: true }, { text: '\u0932\u093e', hit: false }])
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

  it('combobox/empty-query: with a search on a server and no suggestions, the list tells the user to type', async () => {
    const user = userEvent.setup()
    const search = () => Promise.resolve(topics.slice(0, 1))
    render(<Topic options={undefined} search={search} messages={{ start: 'Type a category.' }} />)
    await user.click(input())
    await waitFor(() => expect(part('start')?.textContent).toBe('Type a category.'))
    expect([part('empty'), part('count')]).toEqual([null, null])
    await waitFor(() => expect(part('status')?.textContent).toBe('Type a category.'))
    await user.keyboard('bag')
    await waitFor(() => expect(names()).toEqual(['Shopping totes']))
    expect(part('start')).toBeNull()
  })

  it.each<[string, Partial<ComboboxProps>, string]>([
    ['suggestions', { suggestions: [{ label: 'Recent', options: topics.slice(0, 1) }] }, 'options'],
    ['a loading state', { loading: true }, 'loading'],
    ['an error', { failed: true }, 'list-error'],
  ])('combobox/empty-query: with a search on a server and %s from the app, the list does not tell the user to type', async (_, props, shown) => {
    const user = userEvent.setup()
    render(<Topic options={undefined} search={() => Promise.resolve([])} {...props} />)
    await user.click(input())
    await waitFor(() => expect(part(shown)).toBeTruthy())
    await wait(250)
    expect(part('status')?.textContent).not.toContain('Type to search.')
    expect(part('start')).toBeNull()
  })

  it('combobox/no-result: only an empty query with a search on a server tells the user to type', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Topic options={undefined} search={() => Promise.resolve([])} />)
    await user.type(input(), 'zzz')
    await waitFor(() => expect(part('empty')?.textContent).toContain('zzz'))
    expect(part('start')).toBeNull()
    // With no search, an empty list has only its count.
    rerender(<Topic key="local" options={[]} />)
    await user.click(input())
    await waitFor(() => expect(part('count')?.textContent).toBe('No results'))
    expect(part('start')).toBeNull()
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

  it('combobox/list-error: in the full-screen search, the focus is in the input after a press on the button that tries again', async () => {
    const user = userEvent.setup()
    const search = vi.fn().mockRejectedValue(new Error('no connection'))
    render(<Topic container="screen" search={search} />)
    await user.click(input())
    const box = within(await screen.findByRole('dialog')).getByRole('combobox')
    await user.type(box, 'bag')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(search).toHaveBeenCalledTimes(2))
    expect(document.activeElement).toBe(box)
  })

  it('combobox/list-error: a search that fails before it gives a promise is also an error', async () => {
    const user = userEvent.setup()
    const search = () => {
      throw new Error('no address')
    }
    render(<Topic options={undefined} search={search} />)
    await user.type(input(), 'bag')
    await waitFor(() => expect(part('list-error')?.textContent).toContain('Cannot load the options.'))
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

  it('combobox/enter: also in the full-screen search, Enter selects no option of the last query', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const { search } = slowSearch()
    render(<Topic container="screen" options={topics} search={search} onValueChange={onValueChange} />)
    await user.click(input())
    const box = within(await screen.findByRole('dialog')).getByRole<HTMLInputElement>('combobox')
    await user.type(box, 'back')
    // The search is not complete: the list still shows the options of the start.
    expect(active()).toBe('Shopping totes')
    await user.keyboard('{Enter}')
    expect([onValueChange.mock.calls, isOpen(), box.value]).toEqual([[], true, 'back'])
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

  it.each([
    ['in a composition', { isComposing: true }, false],
    ['at its end, as in Safari', { keyCode: 229 }, true],
  ])('combobox/enter: Enter of an input method %s selects no option and does not send the form', async (_, init, stopped) => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Topic onValueChange={change} />)
    await user.type(input(), 'back')
    await waitFor(() => expect(active()).toBe('Backpacks'))
    // The browser sends no form in a composition. After it, the field stops the form.
    expect(fireEvent.keyDown(input(), { key: 'Enter', ...init })).toBe(!stopped)
    expect([change.mock.calls, isOpen(), input().value]).toEqual([[], true, 'back'])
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

  it('combobox/enter: Enter goes to an input method that completes a word, also after an error of the list', async () => {
    const user = userEvent.setup()
    const search = vi.fn().mockRejectedValue(new Error('no connection'))
    render(<Topic search={search} />)
    await user.type(input(), 'bag')
    await waitFor(() => expect(part('list-error')).toBeTruthy())
    // The result of fireEvent is false when the field stops the default action of the key.
    expect(fireEvent.keyDown(input(), { key: 'Enter', keyCode: 229, isComposing: true })).toBe(true)
    await wait(20)
    expect(search).toHaveBeenCalledTimes(1)
    expect(fireEvent.keyDown(input(), { key: 'Enter', keyCode: 13 })).toBe(false)
    await waitFor(() => expect(search).toHaveBeenCalledTimes(2))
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

  it('combobox/escape: the second Escape does the same while the list fades out, and the container does not get it', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const outer = vi.fn()
    render(
      <div onKeyDown={(event) => event.key === 'Escape' && !event.isPropagationStopped() && outer()}>
        <Topic defaultValue="backpacks" onValueChange={change} />
      </div>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    holdFade()
    await user.keyboard('{Escape}')
    expect([isOpen(), part('list') !== null, input().value]).toEqual([false, true, 'Backpacks'])
    outer.mockClear()
    await user.keyboard('{Escape}')
    expect([input().value, change.mock.calls, outer.mock.calls.length]).toEqual(['', [[null, null]], 0])
  })

  it('combobox/escape: Escape in an input method corrects only its characters', async () => {
    const user = userEvent.setup()
    render(<Topic defaultValue="backpacks" />)
    await user.tab()
    fireEvent.keyDown(input(), { key: 'Escape', isComposing: true })
    expect(input().value).toBe('Backpacks')
  })

  it('combobox/value: a list that opens again while it fades out shows all the options, because the name is back', async () => {
    const user = userEvent.setup()
    render(<Topic defaultValue="handbags" />)
    await user.tripleClick(input())
    await user.keyboard('back')
    await waitFor(() => expect(names()).toEqual(['Backpacks']))
    holdFade()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(input().value).toBe('Handbags'))
    expect(names()).toEqual(['Backpacks'])
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(names()).toHaveLength(5))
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

  it('combobox/value: the field shows the newest name that the app gives for the selected option', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Topic />)
    await user.type(input(), 'back{Enter}')
    await waitFor(() => expect(input().value).toBe('Backpacks'))
    rerender(<Topic options={[{ value: 'backpacks', label: 'Rucks\u00e4cke', path: 'Reise' }]} />)
    await waitFor(() => expect([input().value, part('help')?.textContent]).toEqual(['Rucks\u00e4cke', 'Reise']))
  })

  it('combobox/value: an option from a server keeps its name when the results go away', async () => {
    const user = userEvent.setup()
    render(<Topic options={undefined} search={() => Promise.resolve([{ value: 'id-7', label: 'Lamps', path: 'Home' }])} />)
    await user.type(input(), 'lamp')
    await waitFor(() => expect(active()).toBe('Lamps'))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(isOpen()).toBe(false))
    await wait(50)
    expect([input().value, part('help')?.textContent]).toEqual(['Lamps', 'Home'])
  })

  it.each(['', null])('combobox/value: an app can give an empty text or null for no value: to remove the text then changes nothing (%o)', async (none) => {
    const user = userEvent.setup()
    const change = vi.fn()
    const outer = vi.fn()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <div onKeyDown={(event) => event.key === 'Escape' && outer()}>
          <Topic value={none} onValueChange={change} />
        </div>
      </MomentProvider>,
    )
    await user.tab()
    await user.keyboard('{Escape}')
    expect([change.mock.calls, events, outer.mock.calls.length]).toEqual([[], [], 1])
    await user.keyboard('x{Backspace}x')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect([input().value, change.mock.calls, events.filter(({ moment }) => moment === 'select')]).toEqual(['', [], []])
  })

  it('combobox/value: the name comes back when the app keeps the value after a press on the clear button', async () => {
    const user = userEvent.setup()
    render(<Topic value="totes" />)
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input().value).toBe('')
    await user.tab()
    expect(input().value).toBe('Shopping totes')
  })

  it('combobox/value: after the selection of a search result, the input shows its name, and the app gets its option', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    // The app does not know the result: it is not in the options.
    render(<Topic options={undefined} search={() => Promise.resolve(topics.slice(2, 3))} onValueChange={onValueChange} />)
    await user.type(input(), 'hand')
    await waitFor(() => expect(active()).toBe('Handbags'))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(isOpen()).toBe(false))
    expect([input().value, onValueChange.mock.calls]).toEqual(['Handbags', [['handbags', topics[2]]]])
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

  it('combobox/early-text: the text that the user typed before the page runs stays, and the list opens with its results', async () => {
    const onValueChange = vi.fn()
    const { control, unmount } = typeEarly(<StrictMode><Topic name="strict" /></StrictMode>, 'back', true)
    await screen.findByRole('listbox')
    expect([control.value, names()]).toEqual(['back', ['Backpacks']])
    unmount()
    const { control: first } = typeEarly(<Topic onValueChange={onValueChange} />, 'back', true)
    await screen.findByRole('listbox')
    expect([first.value, names(), document.activeElement]).toEqual(['back', ['Backpacks'], first])
    await waitFor(() => expect(first.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option').id))
    // The user moved on: a text with no selection goes away, and the name of the selected option comes back.
    const { control: second } = typeEarly(<Topic name="second" defaultValue="totes" />, 'bags', false)
    expect([second.value, screen.getAllByRole('listbox').length]).toEqual(['Shopping totes', 1])
    expect(typeEarly(<Topic name="empty" />, 'bags', false).control.value).toBe('')
    // A disabled field does not open its list.
    expect(typeEarly(<Topic name="third" disabled />, 'bags', true).control.value).toBe('')
    expect([screen.getAllByRole('listbox').length, onValueChange.mock.calls]).toEqual([1, []])
  })

  it('combobox/field-focus: the user can give the focus to the field before the page runs; the field keeps it and tells the blur', () => {
    const calls: string[] = []
    const field = (props?: Partial<ComboboxProps>) => <Topic onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} {...props} />
    const { control, rerender } = typeEarly(field(), '', true)
    // The field becomes disabled: it keeps the focus until the user moves away.
    rerender(field({ disabled: true }))
    expect([document.activeElement, control.disabled, control.readOnly]).toEqual([control, false, true])
    act(() => control.blur())
    expect([calls, control.disabled]).toEqual([['blur'], true])
  })

  it('combobox/field-focus: the app gets the focus message when a part of the page runs later, and React sends the event again', async () => {
    const calls: string[] = []
    let run = () => {}
    let gate: Promise<void> | undefined
    const Wait = ({ children }: { children: ReactNode }) => {
      if (gate) use(gate)
      return children
    }
    const page = (
      <Suspense fallback="Wait">
        <Wait>
          <Topic onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        </Wait>
      </Suspense>
    )
    const container = document.body.appendChild(document.createElement('div'))
    container.innerHTML = renderToString(page)
    gate = new Promise((resolve) => {
      run = resolve
    })
    // In a test with act(), React does not send the event again.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
    const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const app = hydrateRoot(container, page)
    try {
      await later(50)
      const control = container.querySelector<HTMLInputElement>('[data-part="input"]') as HTMLInputElement
      control.focus()
      await later(50)
      expect(calls).toEqual([])
      run()
      await expect.poll(() => calls, { timeout: 20_000 }).toEqual(['focus'])
      control.blur()
      await expect.poll(() => calls, { timeout: 20_000 }).toEqual(['focus', 'blur'])
    } finally {
      app.unmount()
    }
  })

  it('combobox/field-focus: an app that gives the focus back at the blur gets one message for each change', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Topic
          ref={ref}
          onFocus={() => calls.push('focus')}
          onBlur={() => {
            calls.push('blur')
            if (calls.length === 2) ref.current?.focus()
          }}
        />
        <button type="button">Next</button>
      </>,
    )
    const next = screen.getByRole('button', { name: 'Next' })
    await user.click(input())
    await screen.findByRole('listbox')
    act(() => next.focus())
    await wait(50)
    expect([calls, document.activeElement]).toEqual([['focus', 'blur', 'focus'], input()])
    act(() => next.focus())
    await wait(50)
    expect(calls).toEqual(['focus', 'blur', 'focus', 'blur'])
  })

  it('combobox/field-focus: the messages are the same when an app renders the field in a shadow root', async () => {
    const calls: string[] = []
    const shadow = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' })
    const container = shadow.appendChild(document.createElement('div'))
    render(<Topic onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />, { container })
    const [control, open] = ['input', 'open'].map((name) => container.querySelector(`[data-part="${name}"]`) as HTMLElement)
    act(() => control?.focus())
    act(() => open?.focus())
    expect([shadow.activeElement, calls]).toEqual([open, ['focus']])
    act(() => open?.blur())
    await wait(20)
    expect(calls).toEqual(['focus', 'blur'])
  })

  it('combobox/field-focus: a press on the label of a different field sends the blur before the focus of that field', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const tell = (name: string) => ({ onFocus: () => calls.push(`${name} focus`), onBlur: () => calls.push(`${name} blur`) })
    render(
      <>
        <Topic {...tell('first')} />
        <Topic label="Second" name="second" {...tell('second')} />
      </>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    await user.click(screen.getByText('Second'))
    await wait(50)
    expect(calls).toEqual(['first focus', 'first blur', 'second focus'])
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

  it('combobox/reset: a reset from the app removes the typed text and the query, also with the list open', async () => {
    const user = userEvent.setup()
    render(
      <Form>
        <Topic />
      </Form>,
    )
    await user.type(input(), 'hand')
    expect(names()).toEqual(['Handbags'])
    act(() => document.querySelector('form')?.reset())
    await waitFor(() => expect(input().value).toBe(''))
    expect(names()).toHaveLength(topics.length)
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

  it('combobox/field-focus: when the full-screen search starts to close, the focus is in the field, thus Tab goes to the next control', async () => {
    const user = userEvent.setup()
    render(<Topic container="screen" />)
    const control = input()
    holdFade()
    await user.click(control)
    await screen.findByRole('listbox')
    await wait(50)
    expect(document.activeElement).not.toBe(control)
    await user.keyboard('{Escape}')
    expect([part('screen') !== null, document.activeElement]).toEqual([true, control])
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

  it('combobox/field-focus: when a button of the list goes away with the focus, the input gets the focus, and the app no message', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const search = vi.fn().mockRejectedValue(new Error('no connection'))
    render(<Topic search={search} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />)
    await user.type(input(), 'bag')
    const button = await screen.findByRole('button', { name: 'Try again' })
    act(() => button.focus())
    expect(calls).toEqual(['focus'])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(isOpen()).toBe(false))
    expect([document.activeElement === input(), calls]).toEqual([true, ['focus']])
  })

  it('combobox/field-focus: the end of the focus goes to the handler of the last render, also with the list open', async () => {
    const user = userEvent.setup()
    const [first, last] = [vi.fn(), vi.fn()]
    const { rerender } = render(<Topic onBlur={first} />)
    await user.click(input())
    await screen.findByRole('listbox')
    rerender(<Topic onBlur={last} />)
    // A press on a place with no control: the app gets the end after the list goes away.
    await user.click(document.body)
    await waitFor(() => expect(last).toHaveBeenCalledTimes(1))
    expect(first).not.toHaveBeenCalled()
  })

  it('combobox/field-focus: a move of the focus to the clear button sends no message', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Topic container="screen" defaultValue="totes" onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.tab()
    await user.tab()
    expect([document.activeElement?.getAttribute('data-part'), calls]).toEqual(['clear', ['focus']])
    await user.tab()
    expect([document.activeElement?.textContent, calls]).toEqual(['Next', ['focus', 'blur']])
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
    // The area follows the box only while the list is open.
    const frames = vi.spyOn(window, 'requestAnimationFrame')
    await wait(50)
    expect(frames).toHaveBeenCalled()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(part('backdrop')).toBeNull())
    await wait(50)
    frames.mockClear()
    await wait(50)
    expect(frames).not.toHaveBeenCalled()
    frames.mockRestore()
  })

  describe('combobox/language', () => {
    const CAIRO = '\u0627\u0644\u0642\u0627\u0647\u0631\u0629'
    const cities: ComboboxOption[] = [
      { value: 'cairo', label: CAIRO, lang: 'ar', keywords: 'cairo' },
      { value: 'paris', label: 'Paris' },
    ]
    const language = (element: Element | null | undefined) => [element?.getAttribute('lang') ?? null, element?.getAttribute('dir') ?? null]

    it('the name has its language and its direction in the list and in the field, and a query has the language of the page', async () => {
      const user = userEvent.setup()
      render(<Topic options={cities} placeholder="Choose a city" />)
      expect(language(input())).toEqual([null, null])
      await user.type(input(), 'cairo')
      const option = await screen.findByRole('option')
      expect(language(option.querySelector('[data-part="name"]'))[0]).toBe('ar')
      expect(option.querySelector('bdi')?.dir).toBe('rtl')
      expect(language(input())).toEqual([null, null])
      await user.click(option)
      await waitFor(() => expect(input().value).toBe(CAIRO))
      expect(language(input())).toEqual(['ar', 'rtl'])
      // A query again: the user changes the text, and the value stays until the user selects a different option.
      await user.type(input(), 'pa')
      expect(language(input())).toEqual([null, null])
      await user.keyboard('{Escape}')
      await waitFor(() => expect([input().value, ...language(input())]).toEqual([CAIRO, 'ar', 'rtl']))
      expect(document.querySelector('label')?.closest('[lang]')).toBeNull()
    })

    it('in the trigger of a phone, only the name has the language', () => {
      phone()
      render(<Topic options={cities} defaultValue="cairo" container={undefined} help="Help" />)
      const trigger = screen.getByRole('combobox', { name: /Category/ })
      expect(language(trigger)).toEqual([null, null])
      expect(language(trigger.querySelector('bdi'))).toEqual(['ar', 'rtl'])
      expect(trigger.textContent).toBe(CAIRO)
    })
  })

  it('combobox/direction: the list has the language and the direction of the field, also when the direction comes from the CSS', async () => {
    const user = userEvent.setup()
    render(
      <div lang="ar" style={{ direction: 'rtl' }}>
        <Topic />
      </div>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    const place = part('list')?.closest('[dir]')
    expect([place?.getAttribute('lang'), place?.getAttribute('dir')]).toEqual(['ar', 'rtl'])
  })

  it('combobox/role: a screen reader hears the text of the app for the buttons that close the list, and one button in the full-screen search', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Topic messages={{ close: 'Schlie\u00dfen' }} />)
    await user.click(input())
    await screen.findByRole('listbox')
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Schlie\u00dfen' })).toHaveLength(2))
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull()
    rerender(<Topic key="screen" container="screen" messages={{ close: 'Schlie\u00dfen' }} />)
    await user.click(screen.getByRole('combobox', { name: 'Category' }))
    await screen.findByRole('dialog')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull())
    expect(screen.getAllByRole('button', { name: 'Schlie\u00dfen' })).toHaveLength(1)
  })

  it('combobox/screen: a phone that turns keeps the open search, its text, and the focus', async () => {
    const turn = phone()
    const user = userEvent.setup()
    render(<Topic container={undefined} />)
    await user.click(input())
    const search = within(await screen.findByRole('dialog')).getByRole<HTMLInputElement>('combobox')
    await user.type(search, 'back')
    turn()
    await wait(50)
    expect([document.activeElement, search.value, names()]).toEqual([search, 'back', ['Backpacks']])
    // After the end of the search, the field has the container of the new width.
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect([input().tagName, document.activeElement]).toEqual(['INPUT', input()])
    await user.type(input(), 'back{Enter}')
    await waitFor(() => expect(input().value).toBe('Backpacks'))
  })

  it('combobox/keyboard, combobox/field-focus: when the window gets narrow while the list is open, Tab goes to the next field', async () => {
    const turn = phone(false)
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Topic container={undefined} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <input aria-label="After" />
      </>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    turn()
    await wait(50)
    expect([document.activeElement, isOpen()]).toEqual([input(), true])
    await user.tab()
    await wait(50)
    // The field has the container of the new width, but the focus and the next keys are not for it.
    expect([part('trigger')?.tagName, document.activeElement?.getAttribute('aria-label'), calls]).toEqual(['BUTTON', 'After', ['focus', 'blur']])
    await user.keyboard('ba')
    expect([screen.getByLabelText<HTMLInputElement>('After').value, screen.queryByRole('dialog')]).toEqual(['ba', null])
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
    await waitFor(() => expect(names()).toEqual(['Handbags', 'Shopping totes', 'Dresses']))
    expect(onValueChange).not.toHaveBeenCalled()
    // The first result is active, also for the first key: Enter selects it.
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0]?.id))
    await user.keyboard('{Enter}')
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual(['handbags'])
  })

  it('combobox/screen: two fast keys on the closed field are in the search, in their sequence', async () => {
    render(<Topic container="screen" />)
    const trigger = screen.getByRole('combobox', { name: 'Category' })
    act(() => trigger.focus())
    // The search opens at the first key. The second key comes before the search has the focus.
    for (const key of ['d', 'r']) fireEvent.keyDown(trigger, { key })
    const dialog = await screen.findByRole('dialog', { name: 'Category' })
    expect(within(dialog).getByRole<HTMLInputElement>('combobox', { name: 'Category' }).value).toBe('dr')
    expect(names()).toEqual(['Dresses'])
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
    // A press opens the list one frame later.
    await wait(50)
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
    // A press opens the list one frame later.
    await wait(50)
    expect([isOpen(), onSend.mock.calls, onValueChange.mock.calls]).toEqual([false, [], []])
    // The button that opens the list has no focus to keep.
    if (container === 'popover') expect(part('open')?.matches(':disabled')).toBe(true)
    // The app enables the combobox again, and the user continues. The key from before typed nothing.
    rerender(sample(false))
    expect(state()).toEqual([true, false, null, ['totes']])
    await user.keyboard(container === 'screen' ? '{Enter}' : '{ArrowDown}')
    await screen.findByRole('listbox')
    expect(document.querySelector<HTMLInputElement>('input[data-part="input"]')?.value).toBe(container === 'screen' ? '' : 'Shopping totes')
    // An open list closes, and the focus is on the control.
    rerender(sample(true))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await wait(20)
    expect(state()).toEqual([true, false, 'true', []])
    expect(onBlur).not.toHaveBeenCalled()
    act(() => input().blur())
    expect([input().disabled, input().getAttribute('aria-disabled'), onBlur.mock.calls.length]).toEqual([true, null, 1])
  })

  it('combobox/disabled-focus: when the clear button goes away with the focus, the control gets the focus', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Topic container="screen" defaultValue="totes" />)
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(part('clear'))
    // A disabled combobox has no clear button.
    rerender(<Topic container="screen" defaultValue="totes" disabled />)
    expect([part('clear'), document.activeElement === input()]).toEqual([null, true])
  })

  it('combobox/disabled-focus: the button that opens the list is disabled at once, also while the input keeps the focus', () => {
    const { rerender } = render(<Topic />)
    act(() => input().focus())
    rerender(<Topic disabled />)
    expect(document.activeElement).toBe(input())
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Show the options' }).disabled).toBe(true)
  })

  it('combobox/disabled-focus: a key in a disabled full-screen combobox is not the query of the next search', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Topic container="screen" />)
    act(() => input().focus())
    rerender(<Topic container="screen" disabled />)
    await user.keyboard('z')
    rerender(<Topic container="screen" />)
    await user.keyboard('{Enter}')
    const search = within(await screen.findByRole('dialog')).getByRole<HTMLInputElement>('combobox')
    expect([search.value, names().length]).toEqual(['', topics.length])
  })

  it('combobox/disabled-focus: a combobox that becomes disabled keeps the focus also when the user goes to a different window', () => {
    const { rerender } = render(<Topic />)
    act(() => input().focus())
    // The window loses the focus: the input gets this event, and it stays the active element of its document.
    fireEvent.focusOut(input())
    rerender(<Topic disabled />)
    expect([document.activeElement === input(), input().disabled]).toEqual([true, false])
    fireEvent.focusIn(input())
    fireEvent.focusOut(input())
    expect([document.activeElement === input(), input().disabled]).toEqual([true, false])
  })

  it('combobox/disabled-focus: a combobox that becomes disabled while the user is in a different window keeps the focus', () => {
    const { rerender } = render(<Topic />)
    act(() => input().focus())
    // The browser sends the event, but the input stays the active element of its document.
    fireEvent.focusOut(input())
    rerender(<Topic disabled />)
    expect([document.activeElement === input(), input().disabled]).toEqual([true, false])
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

  it.each(['popover', 'screen'] as const)('combobox/error: an error that the app changes at the blur waits for the end of the press (%s)', async (container) => {
    await expectSteadyError((props) => <Topic container={container} {...props} />)
  })
})
