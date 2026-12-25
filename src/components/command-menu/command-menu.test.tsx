// The tests of the Command menu. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/command-menu.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Button } from '../button/button'
import { Dialog } from '../dialog/dialog'
import { CommandMenu, type CommandMenuProps } from './command-menu'
import type { CommandMenuGroup } from './command-menu.types'

const contract = loadContract('command-menu')
const none = () => undefined
const sample = (onSelect: (id: string) => void = none): readonly CommandMenuGroup[] => [
  {
    label: 'Pages',
    commands: [
      { id: 'orders', label: 'Orders', detail: '3 new', icon: <svg />, keywords: 'sales', onSelect: () => onSelect('orders') },
      { id: 'reglages', label: 'R\u00e9glages', keywords: 'options report', onSelect: () => onSelect('reglages') },
    ],
  },
  {
    label: 'Actions',
    commands: [
      { id: 'create', label: 'Create a report', shortcut: 'C', onSelect: () => onSelect('create') },
      { id: 'delete', label: 'Delete the report', onSelect: () => onSelect('delete') },
    ],
  },
]
const Menu = (props: Partial<CommandMenuProps>) => (
  <div>
    <CommandMenu groups={sample()} {...props} />
    <button type="button">Before</button>
    <input aria-label="Name" />
  </div>
)
const menu = () => screen.queryByRole('dialog', { name: 'Command menu' })
const input = () => screen.getByRole('combobox') as HTMLInputElement
const labels = () => screen.queryAllByRole('option').map((option) => option.querySelector('[data-part="label"]')?.textContent)
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.querySelector('[data-part="label"]')?.textContent
const status = () => document.querySelector('[data-part="status"]')?.textContent
const ctrlK = '{Control>}k{/Control}'
// Base UI moves the focus in an animation frame. A frame of a fake clock that never comes also stops the next tests.
const TIMERS = { toFake: ['setTimeout', 'clearTimeout'] } satisfies Parameters<typeof vi.useFakeTimers>[0]
const gone = () => waitFor(() => expect(menu()).toBeNull())

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  Reflect.deleteProperty(navigator, 'platform')
})

describe('CommandMenu', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'open-keys', 'open-block', 'slash-off', 'trigger', 'focus', 'keyboard', 'escape', 'pointer', 'select', 'match', 'match-sign', 'no-result',
        'loading', 'count', 'reset', 'commands', 'danger', 'look', 'position', 'active', 'end', 'density', 'hints', 'phone', 'direction', 'motion',
        'motion-reduced', 'moment', 'no-direct-feedback', 'forced-colors', 'tv', 'car', 'watch', 'xr',
      ].map((id) => `command-menu/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('command-menu/role: a modal dialog with a combobox that controls a listbox, and groups with a name', async () => {
    render(<Menu defaultOpen />)
    expect(menu()?.getAttribute('aria-modal')).toBe('true')
    const list = screen.getByRole('listbox', { name: 'Command menu' })
    expect(input().getAttribute('aria-controls')).toBe(list.id)
    expect(screen.getByRole('combobox', { name: 'Type a command or search' })).toBeTruthy()
    expect(within(list).getAllByRole('group').map((group) => document.getElementById(group.getAttribute('aria-labelledby') as string)?.textContent)).toEqual(['Pages', 'Actions'])
    // The detail is a part of the name, and the icon is not.
    expect(screen.getByRole('option', { name: 'Orders 3 new' }).querySelector('[aria-hidden="true"] svg')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Create a report' }).getAttribute('aria-keyshortcuts')).toBe('C')
    await waitFor(() => expect(active()).toBe('Orders'))
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false'])
  })

  it('command-menu/role: the ref, the id, the description, and the data attributes arrive at the surface', async () => {
    const user = userEvent.setup()
    const ref = createRef<HTMLElement>()
    const element = (id?: string) => <CommandMenu groups={sample()} trigger={<Button>Search</Button>} ref={ref} id={id} className="own" aria-describedby="note" data-testid="menu" />
    const { unmount } = render(element('commands'))
    const button = () => screen.getByRole('button', { name: 'Search', hidden: true })
    expect(ref.current).toBeNull()
    await user.click(button())
    const surface = menu() as HTMLElement
    expect([ref.current, screen.getByTestId('menu')]).toEqual([surface, surface])
    expect([surface.id, surface.classList.contains('own'), surface.getAttribute('aria-describedby')]).toEqual(['commands', true, 'note'])
    expect(button().getAttribute('aria-controls')).toBe('commands')
    await user.keyboard('{Escape}')
    await gone()
    expect(ref.current).toBeNull()
    unmount()
    // With no id from the app, the button also controls the surface.
    render(element())
    await user.click(button())
    expect([menu()?.id !== '', button().getAttribute('aria-controls')]).toEqual([true, menu()?.id])
  })

  it('command-menu/role: axe finds no violation: closed, open, and with no result', async () => {
    const { baseElement } = render(<Menu trigger={<Button>Search</Button>} />)
    expect(await violations(baseElement)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(menu()).toBeTruthy()
    expect(await violations(baseElement)).toEqual([])
    await userEvent.keyboard('zzz')
    expect(labels()).toEqual([])
    expect(await violations(baseElement)).toEqual([])
  })

  it('command-menu/open-keys: Ctrl K and Command K open the menu from each place, and a second press closes it', async () => {
    const user = userEvent.setup()
    render(<Menu />)
    await user.keyboard(ctrlK)
    expect(menu()).toBeTruthy()
    await user.keyboard(ctrlK)
    await gone()
    await user.click(screen.getByLabelText('Name'))
    await user.keyboard('{Meta>}k{/Meta}')
    expect(menu()).toBeTruthy()
    expect((document.querySelector('[aria-label="Name"]') as HTMLInputElement).value).toBe('')
  })

  it('command-menu/open-keys: the / key opens the menu, but not in a field', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Menu />
        <textarea aria-label="Text" />
        <div contentEditable suppressContentEditableWarning aria-label="Editor" role="textbox" tabIndex={0}>
          <b>Bold</b>
        </div>
        <input type="checkbox" aria-label="Check" />
      </>,
    )
    for (const name of ['Name', 'Text']) {
      await user.click(screen.getByLabelText(name))
      await user.keyboard('/')
      expect(menu()).toBeNull()
      expect((screen.getByLabelText(name) as HTMLInputElement).value).toBe('/')
    }
    fireEvent.keyDown(screen.getByText('Bold'), { key: '/' })
    expect(menu()).toBeNull()
    act(() => screen.getByLabelText('Check').focus())
    await user.keyboard('/')
    expect(menu()).toBeTruthy()
    // The key does not go into the input of the menu, and in the open menu it types.
    expect(input().value).toBe('')
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await user.keyboard('/')
    expect([input().value, menu() !== null]).toEqual(['/', true])
  })

  it('command-menu/open-keys: the keys that are not for the menu do nothing', () => {
    render(<Menu />)
    const press = (init: KeyboardEventInit) => fireEvent.keyDown(document.body, init)
    // fireEvent gives false when the menu takes the key.
    expect(press({ key: 'k' })).toBe(true)
    expect(press({ key: 'K', ctrlKey: true, shiftKey: true })).toBe(true)
    expect(press({ key: 'k', ctrlKey: true, altKey: true })).toBe(true)
    expect(press({ key: '/', ctrlKey: true })).toBe(true)
    expect(press({ key: 'l', code: 'KeyK', ctrlKey: true })).toBe(true)
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })
    event.preventDefault()
    act(() => void document.body.dispatchEvent(event))
    expect(menu()).toBeNull()
    // A key that the user holds down opens the menu one time only.
    expect(press({ key: 'k', ctrlKey: true, repeat: true })).toBe(false)
    expect(menu()).toBeNull()
    // A keyboard with a different alphabet: the place of the key counts.
    expect(press({ key: '\u043b', code: 'KeyK', ctrlKey: true })).toBe(false)
    expect(menu()).toBeTruthy()
  })

  it('command-menu/open-keys: in a text on a Mac, Control K stays the key of the text, and Command K opens the menu', () => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true })
    render(<Menu />)
    expect(fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'k', ctrlKey: true })).toBe(true)
    expect(menu()).toBeNull()
    expect(fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'k', metaKey: true })).toBe(false)
    expect(menu()).toBeTruthy()
  })

  it('command-menu/open-block: the keys do nothing while a different dialog is open', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Menu />
        <Dialog defaultOpen title="Delete the report?" description="You cannot get it back." confirmLabel="Delete report" cancelLabel="Keep report" />
      </>,
    )
    await user.keyboard(ctrlK)
    await user.keyboard('/')
    expect(menu()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Keep report' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await user.keyboard(ctrlK)
    expect(menu()).toBeTruthy()
  })

  it('command-menu/slash-off: the app turns off the / key, or the two keys', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Menu openKeys="ctrl-k" />)
    await user.keyboard('/')
    expect(menu()).toBeNull()
    await user.keyboard(ctrlK)
    expect(menu()).toBeTruthy()
    await user.keyboard(ctrlK)
    await gone()
    rerender(<Menu openKeys="none" />)
    await user.keyboard(`/${ctrlK}`)
    expect(menu()).toBeNull()
  })

  it('command-menu/trigger: a button opens the menu and tells its keys', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Menu trigger={<Button>Search</Button>} />)
    const button = screen.getByRole('button', { name: 'Search' })
    expect([button.getAttribute('aria-haspopup'), button.getAttribute('aria-keyshortcuts')]).toEqual(['dialog', 'Control+K Meta+K /'])
    await user.click(button)
    expect(menu()).toBeTruthy()
    await user.keyboard('{Escape}')
    await gone()
    expect(document.activeElement).toBe(button)
    rerender(<Menu trigger={<Button>Search</Button>} openKeys="none" />)
    expect(button.hasAttribute('aria-keyshortcuts')).toBe(false)
  })

  it('command-menu/focus: the focus goes to the input, stays there, and goes back', async () => {
    const user = userEvent.setup()
    render(<Menu />)
    const before = screen.getByRole('button', { name: 'Before' })
    act(() => before.focus())
    await user.keyboard(ctrlK)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(document.activeElement).toBe(input())
    await user.keyboard('{Escape}')
    await gone()
    expect(document.activeElement).toBe(before)
  })

  it('command-menu/focus: when the place of the user goes away or hides while the menu is open, the trigger gets the focus, or the nearest item', async () => {
    const places: unknown[] = []
    const place = () => (document.activeElement === document.body ? 'body' : document.activeElement?.textContent)
    const note: readonly CommandMenuGroup[] = [{ label: 'Pages', commands: [{ id: 'orders', label: 'Orders', onSelect: () => places.push(place()) }] }]
    const Page = ({ row, trigger }: { row: 'shows' | 'hidden' | 'gone'; trigger: boolean }) => (
      <div>
        {row === 'gone' ? null : (
          <p hidden={row === 'hidden'}>
            <button type="button">Row</button>
          </p>
        )}
        <CommandMenu groups={note} trigger={trigger ? <button type="button">Search</button> : undefined} />
        <button type="button">After</button>
      </div>
    )
    for (const trigger of [true, false]) {
      for (const row of ['hidden', 'gone'] as const) {
        for (const key of ['{Enter}', '{Escape}']) {
          const user = userEvent.setup()
          const { rerender, unmount } = render(<Page row="shows" trigger={trigger} />)
          act(() => screen.getByRole('button', { name: 'Row' }).focus())
          await user.keyboard(ctrlK)
          await waitFor(() => expect(document.activeElement).toBe(input()))
          rerender(<Page row={row} trigger={trigger} />)
          await user.keyboard(key)
          await gone()
          expect([trigger, row, key, place()]).toEqual([trigger, row, key, trigger ? 'Search' : 'After'])
          unmount()
        }
      }
    }
    // The command starts with the focus at this place.
    expect(places).toEqual(['Search', 'Search', 'After', 'After'])
  })

  it('command-menu/keyboard: the active command stays the same command when the commands change, and Enter does it', async () => {
    const user = userEvent.setup()
    const done = vi.fn()
    const [pages, actions] = sample(done) as [CommandMenuGroup, CommandMenuGroup]
    const orders = { label: 'Recent', commands: ['A', 'B', 'C'].map((name) => ({ id: name, label: `Order ${name}`, onSelect: () => done(name) })) }
    const element = (groups: readonly CommandMenuGroup[]) => <Menu defaultOpen groups={groups} />
    const { rerender } = render(element([pages, actions]))
    await waitFor(() => expect(document.activeElement).toBe(input()))
    /** The active command after a change. A task of the browser comes before it. */
    const after = async (groups: readonly CommandMenuGroup[]) => {
      rerender(element(groups))
      await act(() => new Promise((resolve) => setTimeout(resolve)))
      expect(screen.getAllByRole('option', { selected: true })).toHaveLength(1)
      return active()
    }
    // The first command, also when the user did not move to it.
    expect([active(), await after([orders, pages, actions])]).toEqual(['Orders', 'Orders'])
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(active()).toBe('Create a report')
    // A group above it goes away, a group moves, and a group comes above it.
    expect([await after([pages, actions]), await after([actions, pages]), await after([orders, actions, pages])]).toEqual(Array(3).fill('Create a report'))
    // The next key continues from there.
    await user.keyboard('{ArrowUp}')
    expect(active()).toBe('Order C')
    // A command that goes away: the first command is active.
    expect(await after([actions, pages])).toBe('Create a report')
    await user.hover(screen.getByRole('option', { name: /^Orders/ }))
    expect([active(), await after([orders, actions, pages])]).toEqual(['Orders', 'Orders'])
    await user.keyboard('{Enter}')
    expect(done.mock.calls).toEqual([['orders']])
    await gone()
  })

  it('command-menu/keyboard: with a server, the first command of a new query is active, until the user moves', async () => {
    const user = userEvent.setup()
    const groups = (...names: string[]) => [{ label: 'Results', commands: names.map((name) => ({ id: name, label: name, onSelect: none })) }]
    const element = (loading: boolean, ...names: string[]) => <Menu defaultOpen filter={false} loading={loading} groups={groups(...names)} />
    const { rerender } = render(element(false, 'Menu', 'Members', 'Memory'))
    await waitFor(() => expect(document.activeElement).toBe(input()))
    const after = async (loading: boolean, ...names: string[]) => {
      rerender(element(loading, ...names))
      await act(() => new Promise((resolve) => setTimeout(resolve)))
      return active()
    }
    // The active command of the last query is not the best one for the new query.
    await user.keyboard('{ArrowDown}m')
    expect([active(), await after(true, 'Menu', 'Members', 'Memory')]).toEqual(['Menu', 'Menu'])
    expect([await after(true, 'Members', 'Menu'), await after(true, 'Memory', 'Members', 'Menu')]).toEqual(['Members', 'Memory'])
    // The answer is complete. A group that comes later does not change the active command.
    expect([await after(false, 'Memory', 'Members', 'Menu'), await after(false, 'Map', 'Memory', 'Members')]).toEqual(['Memory', 'Memory'])
    // The user moves before the answer comes.
    await user.keyboard('e{ArrowDown}')
    expect(active()).toBe('Memory')
    expect([await after(true, 'Merge', 'Map', 'Memory'), await after(false, 'Memory', 'Merge')]).toEqual(['Memory', 'Memory'])
    // The phone corrects the word. Base UI does not make the first command active after this change.
    await user.keyboard('{ArrowDown}')
    expect(active()).toBe('Merge')
    fireEvent.input(input(), { target: { value: 'men' }, inputType: 'insertReplacementText' })
    expect([await after(true, 'Memory', 'Merge'), await after(false, 'Mentions', 'Memory')]).toEqual(['Memory', 'Mentions'])
    // An app that does not tell that it loads.
    await user.keyboard('m')
    expect([await after(false, 'Members', 'Memory'), await after(false, 'Map', 'Members')]).toEqual(['Members', 'Members'])
  })

  it('command-menu/keyboard: the arrow keys move the active command and continue at the other end, and Enter does it', async () => {
    const user = userEvent.setup()
    const done = vi.fn()
    render(<Menu defaultOpen groups={sample(done)} />)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await user.keyboard('{ArrowDown}')
    expect(active()).toBe('R\u00e9glages')
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(active()).toBe('Delete the report')
    await user.keyboard('{ArrowDown}')
    expect(active()).toBe('Orders')
    // One command is always active: also after a key that types.
    await user.keyboard('crea')
    await waitFor(() => expect(active()).toBe('Create a report'))
    await user.keyboard('{Enter}')
    expect(done.mock.calls).toEqual([['create']])
    await gone()
  })

  it('command-menu/escape: Escape closes the menu, also with a text, and tells the app one time', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Menu defaultOpen onOpenChange={onOpenChange} />)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await user.keyboard('ord{Escape}')
    await gone()
    expect(onOpenChange.mock.calls).toEqual([[false]])
  })

  it('command-menu/pointer: a press on a command does it, and a press on the scrim or on the close button closes the menu', async () => {
    const user = userEvent.setup()
    const done = vi.fn()
    render(<Menu groups={sample(done)} />)
    await user.keyboard(ctrlK)
    await user.click(screen.getByRole('option', { name: 'Delete the report' }))
    await gone()
    expect(done.mock.calls).toEqual([['delete']])
    await user.keyboard(ctrlK)
    await user.click(document.querySelector('[data-part="scrim"]') as Element)
    await gone()
    await user.keyboard(ctrlK)
    await user.click(screen.getByRole('button', { name: 'Close Esc' }))
    await gone()
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('command-menu/select and command-menu/moment: select, close, the focus at its place, and then the command', async () => {
    const user = userEvent.setup()
    const log: string[] = []
    const place = () => document.activeElement?.textContent
    render(
      <MomentProvider onMoment={(e: MomentEvent) => log.push(`${e.source} ${e.moment}`)}>
        <Menu groups={sample((id) => log.push(`${id}, focus: ${place()}`))} onOpenChange={(open) => log.push(open ? 'app open' : 'app close')} />
      </MomentProvider>,
    )
    act(() => screen.getByRole('button', { name: 'Before' }).focus())
    await user.keyboard(ctrlK)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    // A move of the active command and a key that types emit no moment.
    await user.keyboard('rep{ArrowDown}{ArrowUp}{Enter}')
    await gone()
    expect(log).toEqual(['app open', 'command-menu open', 'command-menu select', 'app close', 'command-menu close', 'create, focus: Before'])
  })

  it('command-menu/focus: a command can move the focus', async () => {
    const user = userEvent.setup()
    render(<Menu groups={sample(() => screen.getByLabelText('Name').focus())} />)
    act(() => screen.getByRole('button', { name: 'Before' }).focus())
    await user.keyboard(ctrlK)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await user.keyboard('{Enter}')
    await gone()
    expect(document.activeElement).toBe(screen.getByLabelText('Name'))
  })

  it('command-menu/danger and command-menu/focus: a dialog confirms the action, then the focus is at the first place', async () => {
    const user = userEvent.setup()
    const deleted = vi.fn()
    function Page() {
      const [asks, setAsks] = useState(false)
      return (
        <>
          <Menu groups={sample((id) => id === 'delete' && setAsks(true))} />
          <Dialog open={asks} onOpenChange={setAsks} title="Delete the report?" description="You cannot get it back." confirmLabel="Delete report" cancelLabel="Keep report" onConfirm={deleted} />
        </>
      )
    }
    render(<Page />)
    const before = screen.getByRole('button', { name: 'Before' })
    act(() => before.focus())
    await user.keyboard(ctrlK)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await user.keyboard('delete{Enter}')
    const dialog = await screen.findByRole('alertdialog')
    expect([menu(), deleted.mock.calls.length]).toEqual([null, 0])
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Keep report' })))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(before))
  })

  it('command-menu/match: each word, with no case and no accents, in the label, the detail, or the other names', async () => {
    const user = userEvent.setup()
    render(<Menu defaultOpen />)
    const search = async (text: string) => {
      await user.clear(input())
      if (text) await user.type(input(), text)
      return labels()
    }
    expect(await search('')).toEqual(['Orders', 'R\u00e9glages', 'Create a report', 'Delete the report'])
    expect(await search('REGL')).toEqual(['R\u00e9glages'])
    expect(await search('new 3')).toEqual(['Orders'])
    expect(await search('sales')).toEqual(['Orders'])
    expect(await search('report del')).toEqual(['Delete the report'])
    // A match in the label comes before a match in a name that does not show, and a group with no command goes away.
    expect(await search('report')).toEqual(['Create a report', 'Delete the report', 'R\u00e9glages'])
    expect(await search('create')).toEqual(['Create a report'])
    expect(screen.queryByText('Pages')).toBeNull()
    expect(await search('  ')).toHaveLength(4)
  })

  it('command-menu/match-sign: the matched part of the label is bold', async () => {
    render(<Menu defaultOpen />)
    await userEvent.type(input(), 'regl')
    expect([...document.querySelectorAll('[data-part="match"]')].map((part) => part.textContent)).toEqual(['R\u00e9gl'])
    expect(labels()).toEqual(['R\u00e9glages'])
  })

  it('command-menu/no-result: the list repeats the query and tells the user what to do', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Menu defaultOpen />)
    await user.type(input(), ' zzz ')
    const text = document.querySelector('[data-part="empty"]')?.textContent
    expect(text).toBe('No command matches \u201czzz\u201d. Use a shorter word, or a different word.')
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.keyboard('{Enter}')
    expect(menu()).toBeTruthy()
    // The app gives the texts in the language of the user.
    rerender(<Menu defaultOpen messages={{ empty: (query) => `Rien pour ${query}` }} />)
    expect(document.querySelector('[data-part="empty"]')?.textContent).toBe('Rien pour zzz')
  })

  it('command-menu/loading: after 300 ms a spinner replaces the search icon, and the commands stay', async () => {
    vi.useFakeTimers(TIMERS)
    const { rerender } = render(<Menu defaultOpen filter={false} loading />)
    const icon = () => document.querySelector('[data-part="spinner"], [data-part="search-icon"]')?.getAttribute('data-part')
    expect([icon(), labels().length]).toEqual(['search-icon', 4])
    await act(() => vi.advanceTimersByTimeAsync(299))
    expect(icon()).toBe('search-icon')
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect([icon(), labels().length, screen.getByRole('listbox').getAttribute('aria-busy')]).toEqual(['spinner', 4, 'true'])
    await act(() => vi.advanceTimersByTimeAsync(200))
    expect(status()).toBe('Searching')
    // No command and no answer: the menu does not tell that nothing matches.
    fireEvent.change(input(), { target: { value: 'abc' } })
    rerender(<Menu defaultOpen filter={false} loading groups={[]} />)
    expect(document.querySelector('[data-part="empty"]')?.textContent).toBe('Searching')
    rerender(<Menu defaultOpen filter={false} groups={[]} />)
    expect(icon()).toBe('search-icon')
    expect(document.querySelector('[data-part="empty"]')?.textContent).toContain('\u201cabc\u201d')
  })

  it('command-menu/loading: the app or its server finds the commands', async () => {
    const onQueryChange = vi.fn()
    render(<Menu defaultOpen filter={false} onQueryChange={onQueryChange} />)
    await userEvent.type(input(), 'zz')
    expect(onQueryChange.mock.calls).toEqual([['z'], ['zz']])
    expect(labels()).toHaveLength(4)
  })

  it('command-menu/count: one live region tells the number of results after the user stops typing', async () => {
    vi.useFakeTimers(TIMERS)
    render(<Menu defaultOpen />)
    await act(() => vi.advanceTimersByTimeAsync(500))
    expect(status()).toBe('')
    fireEvent.change(input(), { target: { value: 'rep' } })
    fireEvent.change(input(), { target: { value: 'create' } })
    await act(() => vi.advanceTimersByTimeAsync(199))
    expect(status()).toBe('')
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(status()).toBe('1 result')
    expect(document.querySelectorAll('[role="dialog"] [role="status"], [role="dialog"] [aria-live]')).toHaveLength(1)
    fireEvent.change(input(), { target: { value: 'zzz' } })
    await act(() => vi.advanceTimersByTimeAsync(200))
    expect(status()).toContain('No command matches')
  })

  it('command-menu/reset: a menu that opens again has an empty input, and the app knows it', async () => {
    const user = userEvent.setup()
    const onQueryChange = vi.fn()
    render(<Menu onQueryChange={onQueryChange} />)
    await user.keyboard(ctrlK)
    await user.type(input(), 'cr')
    await user.keyboard('{Escape}')
    await gone()
    await user.keyboard(ctrlK)
    expect([input().value, labels().length]).toEqual(['', 4])
    expect(onQueryChange.mock.calls).toEqual([['c'], ['cr'], ['']])
  })

  it('command-menu/end: a detail and a key at the end side', () => {
    render(<Menu defaultOpen />)
    const parts = (name: string) => [...screen.getByRole('option', { name }).children].map((part) => part.getAttribute('data-part'))
    expect(parts('Orders 3 new')).toEqual(['icon', 'label', 'detail'])
    expect(parts('Create a report')).toEqual(['label', 'shortcut'])
  })

  it('command-menu/hints: the footer is not for assistive technology, and the app gives its texts', () => {
    // A translation that is missing keeps the default text.
    render(<Menu defaultOpen messages={{ label: undefined, move: 'Bouger', open: 'Ouvrir', enterKey: 'Entr\u00e9e', escapeKey: '\u00c9chap', close: 'Fermer' }} />)
    const footer = document.querySelector('[data-part="footer"]')
    expect([footer?.getAttribute('aria-hidden'), footer?.textContent]).toEqual(['true', '\u2191\u2193BougerEntr\u00e9eOuvrir'])
    expect(screen.getByRole('button', { name: 'Fermer \u00c9chap' })).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Command menu' })).toBeTruthy()
  })

  it('command-menu/phone: Back closes the menu', async () => {
    const watchers: { onclose: (() => void) | null; destroyed: boolean }[] = []
    vi.stubGlobal(
      'CloseWatcher',
      class {
        onclose: (() => void) | null = null
        destroyed = false
        constructor() {
          watchers.push(this)
        }
        destroy() {
          this.destroyed = true
        }
      },
    )
    render(<Menu />)
    expect(watchers).toHaveLength(0)
    await userEvent.keyboard(ctrlK)
    act(() => watchers[0]?.onclose?.())
    await gone()
    expect(watchers.map((watcher) => watcher.destroyed)).toEqual([true])
    watchers.length = 0
    // The app can keep the menu open, for example to go back to the first page of the menu. Each Back arrives.
    const onOpenChange = vi.fn()
    render(<Menu open onOpenChange={onOpenChange} />)
    for (const count of [1, 2, 3]) {
      await waitFor(() => expect(watchers).toHaveLength(count))
      act(() => watchers[count - 1]?.onclose?.())
      expect(onOpenChange.mock.calls).toEqual(Array(count).fill([false]))
    }
  })

  it('command-menu/density and command-menu/direction: the menu gets the axes of its place in the page', () => {
    render(
      <div data-theme="light" data-density="touch" data-motion="reduced" dir="rtl">
        <Menu defaultOpen />
      </div>,
    )
    const portal = menu()?.closest('[data-theme]') as HTMLElement
    expect([portal.dataset.theme, portal.dataset.density, portal.dataset.motion, portal.dir]).toEqual(['light', 'touch', 'reduced', 'rtl'])
    expect(portal.querySelector('[data-part="scrim"]')).toBeTruthy()
  })

  it('command-menu/moment: the app controls the menu, and a refused close emits nothing', async () => {
    const events: string[] = []
    const onOpenChange = vi.fn()
    const element = (open: boolean) => (
      <MomentProvider onMoment={(e: MomentEvent) => events.push(e.moment)}>
        <Menu open={open} onOpenChange={onOpenChange} />
      </MomentProvider>
    )
    const { rerender } = render(element(false))
    await userEvent.keyboard(ctrlK)
    expect([menu(), events, onOpenChange.mock.calls]).toEqual([null, [], [[true]]])
    rerender(element(true))
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await userEvent.keyboard('{Escape}')
    expect(menu()).toBeTruthy()
    expect(events).toEqual(['open'])
    rerender(element(false))
    await gone()
    expect(events).toEqual(['open', 'close'])
  })

  it('command-menu/no-direct-feedback: the menu starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Menu />)
    await userEvent.keyboard(ctrlK)
    await waitFor(() => expect(document.activeElement).toBe(input()))
    await userEvent.keyboard('{Enter}')
    await gone()
    feedback.expectNone()
  })

  it('command-menu/tv, command-menu/car, command-menu/watch, and command-menu/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) {
      expect((contract.clauses.find((c) => c.id === `command-menu/${id}`) as Clause & { classes?: string[] }).classes).toEqual([id])
    }
  })
})
