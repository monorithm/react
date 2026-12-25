// The tests of the Composer. Each name starts with the id of a clause of the contract composer. The browser test
// (test/browser/composer.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Composer, type ComposerProps } from './index'

const contract = loadContract('composer')
const level = (id: string) => contract.clauses.find((c) => c.id === id)?.level

const Comment = (props: Partial<ComposerProps>) => <Composer label="Add a comment" onSend={() => {}} {...props} />

const field = (name = 'Add a comment') => screen.getByRole<HTMLTextAreaElement>('textbox', { name })
const button = (name = 'Send') => screen.getByRole('button', { name })
const part = (name: string) => document.querySelector<HTMLElement>(`[data-mono="composer"] [data-part="${name}"]`)
const alert = () => screen.getByRole('alert').textContent
/** What the composer tells when the text is out. The spinner has its own region. */
const told = () => part('announcer')?.textContent
const descriptionOf = (element: HTMLElement) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)

/** The texts that come into a live region from now on. */
function listen(region: HTMLElement) {
  const texts: string[] = []
  new MutationObserver((changes) => {
    for (const change of changes) for (const node of change.addedNodes) if (node.textContent) texts.push(node.textContent)
  }).observe(region, { childList: true, subtree: true })
  return async () => {
    await act(async () => {})
    return texts.splice(0)
  }
}

/** A promise of the app that the test ends. */
function request() {
  let end = { resolve: () => {}, reject: () => {} }
  const promise = new Promise<void>((resolve, reject) => {
    end = { resolve, reject: () => reject(new Error('No answer')) }
  })
  return { promise, resolve: () => act(async () => end.resolve()), reject: () => act(async () => end.reject()) }
}
/** The main pointer of the device. */
const pointer = (kind: 'fine' | 'coarse') =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === `(pointer: ${kind})`, addEventListener() {}, removeEventListener() {} }))
const reset = (form: HTMLFormElement) =>
  act(async () => {
    form.reset()
    await new Promise((done) => setTimeout(done))
  })

afterEach(() => vi.unstubAllGlobals())

describe('Composer', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'hint', 'use', 'grow', 'place', 'enter', 'composition', 'empty', 'text', 'sending', 'failure', 'error', 'focus-stays', 'limit',
      'density', 'focus', 'forced-colors', 'contrast', 'disabled', 'form', 'early-text', 'direction', 'motion', 'moment', 'no-direct-feedback',
    ]
    expect(contract.clauses.map((c) => c.id)).toEqual(tested.map((id) => `composer/${id}`))
  })

  it('composer/role: a text field for more than one line with the label as its name, and a button with the name of its action', () => {
    render(<Comment messages={{ send: 'Send the comment' }} aria-describedby="more" id="comment" />)
    render(<p id="more">All can read it.</p>)
    expect(field().tagName).toBe('TEXTAREA')
    expect(field().id).toBe('comment')
    expect(descriptionOf(field())).toEqual(['All can read it.'])
    expect(field().hasAttribute('aria-invalid')).toBe(false)
    expect(button('Send the comment').getAttribute('type')).toBe('button')
    // The hidden copy of the text is not for assistive technology.
    expect(part('copy')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('composer/role: axe finds no violation in each state', async () => {
    const { container } = render(
      <div>
        <Comment />
        <Comment label="A comment with a text" defaultValue="It is blue." />
        <Comment label="A comment with an error" defaultValue="It is blue." error="Remove the link." />
        <Comment label="A disabled comment" disabled disabledReason="Sign in to write a comment." />
        <Comment label="A comment near the limit" defaultValue="It is blue." limit={12} />
        <Comment label="A comment over the limit" defaultValue="It is blue." limit={8} />
        <Comment label="A comment that goes out" defaultValue="It is blue." onSend={() => new Promise(() => {})} />
      </div>,
    )
    await userEvent.click(screen.getAllByRole('button', { name: 'Send' }).at(-1) as HTMLElement)
    expect(screen.getAllByText('Sending').length).toBeGreaterThan(0)
    expect(await violations(container)).toEqual([])
  })

  it('composer/hint: the label shows in the empty field; a hint of the app takes its place, and the name stays', () => {
    const { rerender } = render(<Comment />)
    expect(field().placeholder).toBe('Add a comment')
    // No label shows above the field.
    expect(part('notes')?.textContent).toBe('')
    rerender(<Comment placeholder="Write to the shop, in the language of your choice" />)
    expect(field().placeholder).toBe('Write to the shop, in the language of your choice')
    // The field has the height of its hint, thus a long hint goes to a second line.
    expect(part('copy')?.textContent).toBe('Write to the shop, in the language of your choice\u200b')
  })

  it('composer/grow: a hidden copy of the text gives the height, and the app can give a different number of lines', async () => {
    const { rerender } = render(<Comment />)
    await userEvent.type(field(), 'One{Shift>}{Enter}{/Shift}')
    expect(field().value).toBe('One\n')
    // The last character gives a height to the empty second line.
    expect(part('copy')?.textContent).toBe('One\n\u200b')
    const root = document.querySelector<HTMLElement>('[data-mono="composer"]')
    expect(root?.getAttribute('style')).toBeNull()
    rerender(<Comment maxLines={3} />)
    expect(root?.style.getPropertyValue('--composer-text')).toBe('calc(3 * var(--mono-line-height-body))')
    rerender(<Comment maxLines={0} />)
    expect(root?.style.getPropertyValue('--composer-text')).toBe('calc(1 * var(--mono-line-height-body))')
  })

  it('composer/grow: the copy of a very long text has only the first part, thus each key stays fast', () => {
    const long = 'a\n'.repeat(20_000)
    const { rerender } = render(<Comment value={long} />)
    expect([field().value.length, part('copy')?.textContent?.length]).toEqual([40_000, 5001])
    rerender(<Comment value={long} maxLines={40} />)
    expect(part('copy')?.textContent?.length).toBe(20_001)
  })

  it('composer/place: the message comes before the row, and Send comes after the field', () => {
    render(<Comment defaultValue="It is blue." error="Remove the link." />)
    const places = [part('error'), field(), button()] as [HTMLElement, HTMLElement, HTMLElement]
    const follows = (a: HTMLElement, b: HTMLElement) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect([follows(places[0], places[1]), follows(places[1], places[2])]).toEqual([true, true])
  })

  it('composer/enter: with a mouse, Enter sends, and Shift and Enter make a new line', async () => {
    pointer('fine')
    const onSend = vi.fn()
    render(<Comment onSend={onSend} />)
    await userEvent.type(field(), 'One{Shift>}{Enter}{/Shift}Two')
    expect(onSend).not.toHaveBeenCalled()
    await userEvent.keyboard('{Enter}')
    expect(onSend.mock.calls).toEqual([['One\nTwo']])
    expect(field().value).toBe('')
  })

  it('composer/enter: on a touch screen, Enter makes a new line; with Control or Command it sends', async () => {
    pointer('coarse')
    const onSend = vi.fn()
    render(<Comment onSend={onSend} />)
    await userEvent.type(field(), 'One{Enter}Two')
    expect(field().value).toBe('One\nTwo')
    expect(onSend).not.toHaveBeenCalled()
    await userEvent.keyboard('{Control>}{Enter}{/Control}')
    await userEvent.keyboard('Three{Meta>}{Enter}{/Meta}')
    expect(onSend.mock.calls).toEqual([['One\nTwo'], ['Three']])
  })

  it('composer/enter: a key that stays down sends one time, and the app can keep the key', () => {
    const onSend = vi.fn()
    // The app keeps the text, thus only the repeat of the key can stop the second send.
    const { rerender } = render(<Comment value="One" onSend={onSend} />)
    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false)
    expect(fireEvent.keyDown(field(), { key: 'Enter', repeat: true })).toBe(false)
    expect(onSend).toHaveBeenCalledTimes(1)
    // Alt and Enter have a meaning in some systems.
    expect(fireEvent.keyDown(field(), { key: 'Enter', altKey: true })).toBe(true)
    rerender(<Comment value="One" onSend={onSend} onKeyDown={(event) => event.preventDefault()} />)
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('composer/composition: during the composition of an input method editor, Enter confirms the candidate and does not send', () => {
    const onSend = vi.fn()
    render(<Comment defaultValue={'\u304b\u3070\u3093'} onSend={onSend} />)
    // The key stays with the input method editor: the composer does not stop its default.
    expect(fireEvent.keyDown(field(), { key: 'Enter', isComposing: true })).toBe(true)
    // Safari sends this key after the end of the composition.
    expect(fireEvent.keyDown(field(), { key: 'Enter', keyCode: 229 })).toBe(true)
    expect(onSend).not.toHaveBeenCalled()
    fireEvent.keyDown(field(), { key: 'Enter', keyCode: 13 })
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(level('composer/composition')).toBe('NEVER')
  })

  it('composer/empty: with no text or only spaces, Send is not active and tells the cause, and Enter does nothing', async () => {
    const onSend = vi.fn()
    render(<Comment onSend={onSend} />)
    expect(button().getAttribute('aria-disabled')).toBe('true')
    expect(descriptionOf(button())).toEqual(['Write a text first'])
    await userEvent.type(field(), '  {Enter}')
    await userEvent.click(button())
    expect([field().value, onSend.mock.calls.length, button().getAttribute('aria-disabled')]).toEqual(['  ', 0, 'true'])
    await userEvent.type(field(), 'a')
    expect(button().getAttribute('aria-disabled')).toBe('false')
    expect(descriptionOf(button())).toEqual([])
  })

  it('composer/text: the app gets the text with no spaces at its start and its end', async () => {
    const onSend = vi.fn()
    render(<Comment defaultValue={'\n  It is  blue.\n\nThank you. \n'} onSend={onSend} />)
    await userEvent.click(button())
    expect(onSend.mock.calls).toEqual([['It is  blue.\n\nThank you.']])
  })

  it('composer/sending: with no promise, the field is empty immediately, and assistive technology tells it', async () => {
    const onValueChange = vi.fn()
    render(<Comment onValueChange={onValueChange} />)
    expect(told()).toBe('')
    await userEvent.type(field(), 'Hi{Enter}')
    expect([field().value, told()]).toEqual(['', 'Sent'])
    expect(onValueChange.mock.calls).toEqual([['H'], ['Hi'], ['']])
    // The next text removes it. Thus the next "Sent" is a new text for the screen reader.
    await userEvent.type(field(), 'a')
    expect(told()).toBe('')
    await userEvent.type(field(), '{Backspace}')
    expect(told()).toBe('')
    await userEvent.type(field(), 'b{Enter}')
    expect(told()).toBe('Sent')
  })

  it('composer/sending: with a promise, the text stays until it resolves, and the user cannot change it or send it again', async () => {
    const one = request()
    const onSend = vi.fn(() => one.promise)
    const onValueChange = vi.fn()
    render(<Comment defaultValue="It is blue." onSend={onSend} onValueChange={onValueChange} />)
    await userEvent.click(button())
    expect(field().value).toBe('It is blue.')
    expect([field().getAttribute('aria-readonly'), field().readOnly]).toEqual(['true', false])
    expect([button().getAttribute('aria-busy'), button().getAttribute('data-loading')]).toEqual(['true', 'true'])
    expect(descriptionOf(button())).toEqual(['Sending'])
    await userEvent.type(field(), ' And red.{Enter}')
    await userEvent.click(button())
    expect([field().value, onSend.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['It is blue.', 1, 0])
    await one.resolve()
    expect([field().value, told(), field().hasAttribute('aria-readonly'), button().hasAttribute('aria-busy')]).toEqual(['', 'Sent', false, false])
    expect(onValueChange.mock.calls).toEqual([['']])
  })

  it('composer/sending: a text that the app puts in the field during the wait stays, and the user can change and send it', async () => {
    const [one, two] = [request(), request()]
    const onSend = vi.fn<(text: string) => unknown>()
    const onValueChange = vi.fn()
    // One composer for two conversations, with one draft for each.
    const App = ({ chat }: { chat: 'a' | 'b' }) => {
      const [drafts, setDrafts] = useState({ a: 'Hello', b: 'A draft' })
      const change = (next: string) => {
        onValueChange(chat, next)
        setDrafts((now) => ({ ...now, [chat]: next }))
      }
      return <Comment value={drafts[chat]} onValueChange={change} onSend={onSend} />
    }
    const { rerender } = render(<App chat="a" />)
    onSend.mockReturnValueOnce(one.promise)
    await userEvent.type(field(), '{Enter}')
    rerender(<App chat="b" />)
    expect([field().hasAttribute('aria-readonly'), button().getAttribute('aria-disabled')]).toEqual([false, 'false'])
    await one.reject()
    // The message is not about this text.
    expect([field().value, alert(), onValueChange.mock.calls]).toEqual(['A draft', '', []])
    await userEvent.type(field(), '!')
    rerender(<App chat="a" />)
    onSend.mockReturnValueOnce(two.promise)
    await userEvent.type(field(), '{Enter}')
    rerender(<App chat="b" />)
    await two.resolve()
    expect([field().value, onValueChange.mock.calls]).toEqual(['A draft!', [['b', 'A draft!']]])
    // The first text comes back: the field is not in the wait.
    rerender(<App chat="a" />)
    expect([field().value, field().hasAttribute('aria-readonly')]).toEqual(['Hello', false])
  })

  it('composer/sending: an app can empty the field at the start of the wait; after a failure, the text comes back', async () => {
    const requests = [request(), request()] as const
    let count = 0
    const onValueChange = vi.fn()
    const App = () => {
      const [text, setText] = useState('One')
      return (
        <Comment
          value={text}
          onValueChange={(next) => {
            onValueChange(next)
            setText(next)
          }}
          onSend={() => {
            setText('')
            return requests[count++]?.promise
          }}
        />
      )
    }
    render(<App />)
    await userEvent.type(field(), '{Enter}')
    expect([field().value, field().hasAttribute('aria-readonly'), told()]).toEqual(['', false, ''])
    await requests[0].reject()
    expect([field().value, alert(), onValueChange.mock.calls]).toEqual(['One', 'Not sent. Try again.', [['One']]])
    await userEvent.type(field(), '{Enter}')
    await requests[1].resolve()
    expect([field().value, alert(), told(), onValueChange.mock.calls.length]).toEqual(['', '', 'Sent', 1])
  })

  it('composer/sending: the composer tells that a text is out one time, also when the app changes the text after it', async () => {
    const tree = (text: string) => <Comment value={text} />
    const { rerender } = render(tree('One'))
    await userEvent.type(field(), '{Enter}')
    rerender(tree(''))
    expect(told()).toBe('Sent')
    // The app starts to edit an old text, and stops.
    rerender(tree('An old text'))
    rerender(tree(''))
    expect(told()).toBe('')
  })

  it('composer/sending: at the end, the composer uses the newest function of the app, also after it left the page', async () => {
    const [one, two] = [request(), request()]
    const [first, last, gone] = [vi.fn(), vi.fn(), vi.fn()]
    const { rerender, unmount } = render(<Comment value="One" onSend={() => one.promise} onValueChange={first} />)
    await userEvent.click(button())
    rerender(<Comment value="One" onSend={() => two.promise} onValueChange={last} />)
    await one.resolve()
    expect([first.mock.calls, last.mock.calls]).toEqual([[], [['']]])
    await userEvent.click(button())
    rerender(<Comment value="One" onSend={() => {}} onValueChange={gone} />)
    unmount()
    await two.resolve()
    // The text is out, thus the draft of the app is empty when the composer comes back.
    expect(gone.mock.calls).toEqual([['']])
  })

  it('composer/failure: the text stays, and a message tells it until the user sends again', async () => {
    const requests = [request(), request(), request()] as const
    let count = 0
    render(<Comment defaultValue="It is blue." onSend={() => requests[count++]?.promise} />)
    // The region is there before the message: a screen reader then hears the text.
    const region = screen.getByRole('alert')
    await userEvent.click(button())
    await requests[0].reject()
    expect([field().value, region.textContent, told()]).toEqual(['It is blue.', 'Not sent. Try again.', ''])
    expect(descriptionOf(field())).toEqual(['Not sent. Try again.'])
    // The text is correct: only the way to the server failed.
    expect(field().hasAttribute('aria-invalid')).toBe(false)
    expect(button().getAttribute('aria-disabled')).toBe('false')
    await userEvent.type(field(), ' And red.')
    expect(alert()).toBe('Not sent. Try again.')
    await userEvent.click(button())
    expect(alert()).toBe('')
    await requests[1].reject()
    expect(alert()).toBe('Not sent. Try again.')
    await userEvent.click(button())
    await requests[2].resolve()
    expect([field().value, alert(), told()]).toEqual(['', '', 'Sent'])
  })

  it('composer/failure: the message goes away when the user or the app removes the text, and it does not come back with a new text', async () => {
    const App = () => {
      const [text, setText] = useState('One')
      return (
        <>
          <Comment value={text} onValueChange={setText} onSend={() => Promise.reject(new Error('No answer'))} />
          <button type="button" onClick={() => setText('')}>
            Remove
          </button>
          <button type="button" onClick={() => setText('@Sam ')}>
            Reply
          </button>
        </>
      )
    }
    render(<App />)
    for (const remove of [() => userEvent.clear(field()), () => userEvent.click(button('Remove'))]) {
      await userEvent.type(field(), 'Two{Enter}')
      expect(alert()).toBe('Not sent. Try again.')
      await remove()
      expect(alert()).toBe('')
      await userEvent.type(field(), 'Three')
      expect(alert()).toBe('')
    }
    await userEvent.type(field(), '{Enter}')
    await userEvent.click(button('Remove'))
    await userEvent.click(button('Reply'))
    expect([field().value, alert()]).toEqual(['@Sam ', ''])
  })

  it('composer/failure: an error in the function of the app is a failure, and the developer gets the error', async () => {
    const cause = new Error('The socket connects')
    const report = vi.fn()
    vi.stubGlobal('reportError', report)
    const onSend = vi.fn(() => {
      throw cause
    })
    render(<Comment defaultValue="One" onSend={onSend} />)
    button().focus()
    await userEvent.keyboard('{Enter}')
    expect([field().value, alert(), document.activeElement]).toEqual(['One', 'Not sent. Try again.', field()])
    expect(report.mock.calls).toEqual([[cause]])
    const heard = listen(screen.getByRole('alert'))
    await userEvent.keyboard('{Enter}')
    expect(await heard()).toEqual(['Not sent. Try again.'])
    onSend.mockImplementationOnce(() => undefined as never)
    await userEvent.keyboard('{Enter}')
    expect([field().value, alert(), told()]).toEqual(['', '', 'Sent'])
  })

  it('composer/error: the error of the app has an icon and stays until the app removes it', async () => {
    const { rerender } = render(<Comment defaultValue="It is blue." error="Remove the link." onSend={() => Promise.reject(new Error('Refused'))} />)
    expect(alert()).toBe('Remove the link.')
    expect(part('error-icon')?.querySelector('svg')).toBeTruthy()
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(descriptionOf(field())).toEqual(['Remove the link.'])
    expect(part('field')?.getAttribute('data-invalid')).toBe('true')
    // It takes the place of the text for a failure, and that text does not come after it: the user knows the cause.
    const heard = listen(screen.getByRole('alert'))
    await userEvent.type(field(), '{Enter}')
    expect(alert()).toBe('Remove the link.')
    // The app refuses the same text a second time: a screen reader hears it again.
    expect(await heard()).toEqual(['Remove the link.'])
    rerender(<Comment defaultValue="It is blue." error={false} />)
    expect([alert(), field().hasAttribute('aria-invalid')]).toEqual(['', false])
  })

  it('composer/error: an app that refuses the text tells the cause, also when its error comes after the end of the promise', async () => {
    const one = request()
    const App = () => {
      const [error, setError] = useState('')
      const send = async () => {
        await one.promise.catch(() => setTimeout(() => setError('Remove the link.')))
        throw new Error('Refused')
      }
      return <Comment defaultValue="It is blue." error={error} onValueChange={() => setError('')} onSend={send} />
    }
    render(<App />)
    await userEvent.type(field(), '{Enter}')
    await one.reject()
    await vi.waitFor(() => expect(alert()).toBe('Remove the link.'))
    // The user corrects the text.
    await userEvent.type(field(), '{Backspace}')
    expect(alert()).toBe('')
  })

  it('composer/focus-stays: after Send, the focus is in the field, with the mouse, with the keyboard, and during the wait', async () => {
    const one = request()
    const onSend = vi.fn<() => unknown>(() => {})
    render(<Comment onSend={onSend} />)
    const user = userEvent.setup()
    await user.type(field(), 'One')
    await user.click(button())
    expect(document.activeElement).toBe(field())
    // The press does not take the focus: the keyboard of a phone stays open.
    const press = createEvent.mouseDown(button())
    fireEvent(button(), press)
    expect(press.defaultPrevented).toBe(true)
    onSend.mockReturnValueOnce(one.promise)
    await user.type(field(), 'Two')
    await user.tab()
    expect(document.activeElement).toBe(button())
    await user.keyboard('{Enter}')
    expect([document.activeElement, field().value]).toEqual([field(), 'Two'])
    await one.reject()
    expect(document.activeElement).toBe(field())
    expect(onSend).toHaveBeenCalledTimes(2)
  })

  it('composer/focus-stays: if the focus was not in the composer, it does not move', async () => {
    render(
      <>
        <Comment defaultValue="One" />
        <button type="button">Other</button>
      </>,
    )
    button('Other').focus()
    fireEvent.click(button())
    expect(field().value).toBe('')
    expect(document.activeElement).toBe(button('Other'))
  })

  it('composer/limit: a counter shows from 90 % on, and it counts the characters that the reader sees', () => {
    const counter = () => part('counter')?.querySelector('[aria-hidden]')?.textContent
    const { rerender } = render(<Comment value={'a'.repeat(1799)} limit={2000} />)
    expect(counter()).toBeUndefined()
    rerender(<Comment value={'a'.repeat(1800)} limit={2000} />)
    expect([counter(), descriptionOf(field())[0]]).toEqual(['1,800 / 2,000', '1,800 / 2,0001,800 of 2,000 characters'])
    rerender(<Comment value={'a'.repeat(1930)} limit={2000} locale="de" messages={{ counter: (count, limit) => `${count} von ${limit} Zeichen` }} />)
    expect(part('counter')?.textContent).toBe('1.930 / 2.0001.930 von 2.000 Zeichen')
    // One family is one character, and it has 11 code units.
    const family = '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}'
    rerender(<Comment value={family.repeat(8)} limit={10} />)
    expect(counter()).toBeUndefined()
    rerender(<Comment value={family.repeat(9)} limit={10} />)
    expect(counter()).toBe('9 / 10')
  })

  it('composer/limit: a longer text is not cut and does not go out, and assistive technology tells it one time and at each Enter', async () => {
    const onSend = vi.fn()
    render(<Comment limit={10} onSend={onSend} />)
    const heard = listen(part('announcer') as HTMLElement)
    await userEvent.type(field(), 'abcdefghij')
    expect([part('counter')?.hasAttribute('data-over'), field().hasAttribute('aria-invalid'), button().getAttribute('aria-disabled')]).toEqual([false, false, 'false'])
    await userEvent.paste('klm')
    await userEvent.type(field(), 'n')
    expect(field().value).toBe('abcdefghijklmn')
    expect([part('counter')?.hasAttribute('data-over'), field().getAttribute('aria-invalid'), part('field')?.hasAttribute('data-invalid')]).toEqual([true, 'true', true])
    expect([descriptionOf(button()), await heard()]).toEqual([['4 characters over the limit'], ['3 characters over the limit']])
    await userEvent.type(field(), '{Enter}')
    await userEvent.click(button())
    expect([onSend.mock.calls.length, await heard()]).toEqual([0, ['4 characters over the limit']])
    // The user makes the text shorter.
    await userEvent.type(field(), '{Backspace}{Backspace}{Backspace}')
    expect([descriptionOf(button()), told()]).toEqual([['1 character over the limit'], '4 characters over the limit'])
    await userEvent.type(field(), '{Backspace}')
    expect([field().hasAttribute('aria-invalid'), told()]).toEqual([false, ''])
    await userEvent.type(field(), '{Enter}')
    expect([onSend.mock.calls, told()]).toEqual([[['abcdefghij']], 'Sent'])
  })

  it('composer/limit: during the composition of an input method editor, the count does not change', () => {
    render(<Comment defaultValue="abcdefghij" limit={10} />)
    fireEvent.compositionStart(field())
    fireEvent.change(field(), { target: { value: 'abcdefghijh' } })
    expect([part('counter')?.querySelector('[aria-hidden]')?.textContent, told()]).toEqual(['10 / 10', ''])
    fireEvent.compositionEnd(field())
    expect([part('counter')?.querySelector('[aria-hidden]')?.textContent, told()]).toEqual(['11 / 10', '1 character over the limit'])
  })

  it('composer/disabled: the user cannot write or send, and a text tells the cause', async () => {
    const onSend = vi.fn()
    render(<Comment defaultValue="One" disabled disabledReason="Sign in to write a comment." error="Remove the link." limit={3} onSend={onSend} />)
    expect(field().disabled).toBe(true)
    expect(part('help')?.textContent).toBe('Sign in to write a comment.')
    expect([descriptionOf(field()), descriptionOf(button())]).toEqual([['Sign in to write a comment.'], ['Sign in to write a comment.']])
    // The cause takes the place of the error and of the counter.
    expect([alert(), part('counter'), field().hasAttribute('aria-invalid')]).toEqual(['', null, false])
    await userEvent.click(button())
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('composer/disabled: the number 0 is a cause, and an empty text is not', () => {
    const { rerender } = render(<Comment disabled disabledReason={0} />)
    expect([part('help')?.textContent, descriptionOf(field()), descriptionOf(button())]).toEqual(['0', ['0'], ['0']])
    rerender(<Comment disabled disabledReason="" />)
    expect([part('help'), descriptionOf(field()), descriptionOf(button())]).toEqual([null, [], []])
  })

  it('composer/disabled: a field that got the focus before the page runs also keeps it', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    root.innerHTML = renderToString(<Comment />)
    field().focus()
    const page = await act(async () => hydrateRoot(root, <Comment />))
    await act(async () => page.render(<Comment disabled />))
    expect([document.activeElement, field().disabled, field().getAttribute('aria-disabled')]).toEqual([field(), false, 'true'])
    act(() => page.unmount())
    root.remove()
  })

  it('composer/disabled: a field that becomes disabled while it has the focus keeps the focus until the blur', async () => {
    const onSend = vi.fn()
    const tree = (disabled: boolean) => (
      <form data-testid="form">
        <Comment name="comment" defaultValue="One" disabled={disabled} disabledReason="The shop closed the comments." onSend={onSend} />
      </form>
    )
    const { rerender } = render(tree(false))
    await userEvent.click(field())
    // The region is there before the cause: a screen reader then hears it.
    const heard = listen(part('notes')?.querySelector('[role=status]') as HTMLElement)
    rerender(tree(true))
    expect(await heard()).toEqual(['The shop closed the comments.'])
    expect(document.activeElement).toBe(field())
    expect([field().disabled, field().readOnly, field().getAttribute('aria-disabled')]).toEqual([false, true, 'true'])
    // The form gets no text from a disabled field, and Enter sends nothing.
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).has('comment')).toBe(false)
    await userEvent.keyboard('{Enter}')
    expect(onSend).not.toHaveBeenCalled()
    act(() => field().blur())
    expect(field().disabled).toBe(true)
  })

  it('composer/form: the form sends the text; Enter and Send do not send the form', async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(
      <>
        <form id="draft" data-testid="form" onSubmit={onSubmit}>
          <Comment name="comment" />
        </form>
        <Comment label="A note" name="note" form="draft" />
      </>,
    )
    await userEvent.type(field(), 'It is blue.')
    await userEvent.type(field('A note'), 'It is red.')
    expect(Object.fromEntries(new FormData(screen.getByTestId<HTMLFormElement>('form')))).toEqual({ comment: 'It is blue.', note: 'It is red.' })
    await userEvent.type(field(), '{Enter}')
    await userEvent.type(field(), 'It is green.')
    for (const send of screen.getAllByRole('button', { name: 'Send' })) await userEvent.click(send)
    expect([field().value, field('A note').value, onSubmit.mock.calls.length]).toEqual(['', '', 0])
  })

  it('composer/form: a reset brings the first text back, removes the message, and drops the text that goes out', async () => {
    const requests = [request(), request()] as const
    let count = 0
    const onValueChange = vi.fn()
    render(
      <form data-testid="form">
        <Comment defaultValue="One" onSend={() => requests[count++]?.promise} onValueChange={onValueChange} />
      </form>,
    )
    const form = screen.getByTestId<HTMLFormElement>('form')
    await userEvent.type(field(), ' two{Enter}')
    await requests[0].reject()
    expect(alert()).toBe('Not sent. Try again.')
    await reset(form)
    expect([field().value, alert(), onValueChange.mock.lastCall]).toEqual(['One', '', ['One']])
    await userEvent.type(field(), ' three{Enter}')
    expect(button().getAttribute('aria-busy')).toBe('true')
    await reset(form)
    expect([field().value, button().hasAttribute('aria-busy')]).toEqual(['One', false])
    // The answer of the server comes after the reset. The first text stays.
    await requests[1].resolve()
    expect([field().value, told()]).toEqual(['One', ''])
  })

  it('composer/form: a text that the app sets in its own reset stays', async () => {
    const App = () => {
      const [text, setText] = useState('One')
      return (
        <form data-testid="form" onReset={() => setText('Draft')}>
          <Comment value={text} onValueChange={setText} />
        </form>
      )
    }
    render(<App />)
    await userEvent.type(field(), ' two')
    await reset(screen.getByTestId('form'))
    expect(field().value).toBe('Draft')
  })

  it('composer/early-text: a text that the user types before the page runs stays, and the app gets it', async () => {
    const onValueChange = vi.fn()
    const onSend = vi.fn()
    const App = () => {
      const [text, setText] = useState('')
      return (
        <Comment
          value={text}
          onSend={onSend}
          onValueChange={(next) => {
            onValueChange(next)
            setText(next)
          }}
        />
      )
    }
    const root = document.createElement('div')
    document.body.append(root)
    root.innerHTML = renderToString(<App />)
    // composer/grow: the HTML of the server has the hidden copy, thus the field has its height before the page runs.
    expect(part('copy')?.textContent).toBe('Add a comment\u200b')
    field().value = 'It is blue.'
    const page = await act(async () => hydrateRoot(root, <App />))
    expect([field().value, onValueChange.mock.calls]).toEqual(['It is blue.', [['It is blue.']]])
    await userEvent.click(button())
    expect(onSend.mock.calls).toEqual([['It is blue.']])
    await act(async () => page.unmount())
    root.remove()
  })

  it.each(['value', 'defaultValue'] as const)('composer/early-text: the text of the user also stays when the composer has a first text, with %s', async (kept) => {
    const onValueChange = vi.fn()
    const App = () => {
      const [text, setText] = useState('It is blue.')
      const change = (next: string) => {
        onValueChange(next)
        setText(next)
      }
      return <StrictMode>{kept === 'value' ? <Comment value={text} onValueChange={change} /> : <Comment defaultValue="It is blue." onValueChange={onValueChange} />}</StrictMode>
    }
    const root = document.createElement('div')
    document.body.append(root)
    root.innerHTML = renderToString(<App />)
    field().value = 'It is blue. And red.'
    const page = await act(async () => hydrateRoot(root, <App />))
    expect([field().value, onValueChange.mock.calls]).toEqual(['It is blue. And red.', [['It is blue. And red.']]])
    act(() => page.unmount())
    root.remove()
  })

  it('composer/direction: the text has its own direction, and the hint has the direction of the layout', async () => {
    render(<Comment />)
    expect(field().hasAttribute('dir')).toBe(false)
    await userEvent.type(field(), 'a')
    expect(field().getAttribute('dir')).toBe('auto')
  })

  it('composer/moment: send when the text goes to the app, and error one time for each failure', async () => {
    const events: MomentEvent[] = []
    const requests = [request(), request()] as const
    let count = 0
    const tree = (props: Partial<ComposerProps>) => (
      <MomentProvider onMoment={(event) => void events.push(event)}>
        <Comment {...props} />
      </MomentProvider>
    )
    const { rerender } = render(tree({ onSend: () => void events.push({ moment: 'press', source: 'app' }) }))
    await userEvent.type(field(), 'One{Enter}')
    // The moment comes in the frame of the key, before the function of the app.
    expect(events.splice(0).map((e) => `${e.source}/${e.moment}`)).toEqual(['composer/send', 'app/press'])
    rerender(tree({ onSend: () => requests[count++]?.promise }))
    await userEvent.type(field(), 'Two')
    await userEvent.click(button())
    await requests[0].reject()
    await userEvent.type(field(), ' three')
    await userEvent.click(button())
    await requests[1].reject()
    const once = ['icon-button/press', 'composer/send', 'composer/error']
    expect(events.splice(0).map((e) => `${e.source}/${e.moment}`)).toEqual([...once, ...once])
    // The app refuses the same text two times.
    rerender(tree({ onSend: () => Promise.reject(new Error('Refused')), error: 'Remove the link.' }))
    await userEvent.type(field(), '{Enter}')
    await userEvent.type(field(), '{Enter}')
    expect(events.splice(0).map((e) => `${e.source}/${e.moment}`)).toEqual(['composer/send', 'composer/error', 'composer/send', 'composer/error'])
  })

  it('composer/moment: Enter emits nothing when no text goes out: with no text, over the limit, during the wait, and when disabled', async () => {
    const events: MomentEvent[] = []
    const tree = (props: Partial<ComposerProps>) => (
      <MomentProvider onMoment={(event) => void events.push(event)}>
        <Comment limit={4} {...props} />
      </MomentProvider>
    )
    const { rerender } = render(tree({}))
    await userEvent.type(field(), ' {Enter}')
    await userEvent.type(field(), 'Three{Enter}')
    expect([field().value, events]).toEqual([' Three', []])
    rerender(tree({ limit: 10, onSend: () => new Promise(() => {}) }))
    await userEvent.type(field(), '{Enter}')
    expect(events.splice(0).map((e) => e.moment)).toEqual(['send'])
    await userEvent.type(field(), '{Enter}')
    rerender(tree({ disabled: true }))
    expect(document.activeElement).toBe(field())
    await userEvent.type(field(), '{Enter}')
    expect(events).toEqual([])
  })

  it('composer/moment: a disabled composer emits nothing, and an error at the first render emits nothing', () => {
    const events: MomentEvent[] = []
    const tree = (props: Partial<ComposerProps>) => (
      <StrictMode>
        <MomentProvider onMoment={(event) => void events.push(event)}>
          <Comment defaultValue="One" {...props} />
        </MomentProvider>
      </StrictMode>
    )
    const { rerender } = render(tree({ error: 'Remove the link.' }))
    rerender(tree({}))
    rerender(tree({ disabled: true, error: 'Remove the link.' }))
    expect(events).toEqual([])
    rerender(tree({ error: 'Remove the link.' }))
    expect(events).toEqual([{ moment: 'error', source: 'composer', variant: undefined }])
  })

  it('composer/no-direct-feedback: the composer starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Comment onSend={() => Promise.reject(new Error('No answer'))} />)
    await userEvent.type(field(), 'One{Enter}')
    await userEvent.click(button())
    feedback.expectNone()
    expect(level('composer/no-direct-feedback')).toBe('NEVER')
  })
})
