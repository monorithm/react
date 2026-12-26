// The tests of the Text field and of the Money field with the answers of an app: it limits, refuses, or corrects a value, at
// once or later, it saves, it disables the field, and it hydrates the HTML of a server. Each name starts with the id of a
// clause of the contract.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextField, type TextFieldSingleLineProps } from './text-field'
import { MoneyField, type MoneyFieldProps } from './text-field.money'

const IN_USE = 'This name is in use.'
const Price = (props: Partial<MoneyFieldProps>) => (
  <form>
    <MoneyField label="Price" name="price" currency="EUR" locale="en" {...props} />
  </form>
)
const Name = (props: Partial<TextFieldSingleLineProps>) => <TextField label="Name" {...props} />
const input = () => screen.getAllByRole<HTMLInputElement>('textbox')[0] as HTMLInputElement
const sent = () => new FormData(document.querySelector('form') as HTMLFormElement).get('price')
const message = () => document.querySelector('[data-part="error"]')?.textContent ?? null
/** Waits for the tasks and the promises of the app. */
const settle = (ms = 0) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))
/** The user writes a text and goes to the next control. */
async function write(text: string) {
  const user = userEvent.setup()
  await user.clear(input())
  if (text) await user.type(input(), text)
  await user.tab()
  await settle()
}
/** The user goes into the field and out of it, and types nothing. */
async function visit() {
  const user = userEvent.setup()
  await user.click(input())
  await user.tab()
  await settle()
}

afterEach(() => vi.useRealTimers())

describe('the answers of the app', () => {
  it('text-field/money-format: an amount that the app gives while the user types does not change the text', async () => {
    /** The rule of the app comes after the key: in an effect, or from a server. */
    function Late({ rule, delay, ...props }: { rule: (minor: number) => number; delay?: number } & Partial<MoneyFieldProps>) {
      const [value, setValue] = useState<number | null>(null)
      useEffect(() => {
        if (value === null || rule(value) === value) return undefined
        if (delay === undefined) return setValue(rule(value))
        const timer = setTimeout(() => setValue(rule(value)), delay)
        return () => clearTimeout(timer)
      }, [value, rule, delay])
      return <Price {...props} value={value} onValueChange={setValue} />
    }
    const limit = (minor: number) => Math.min(minor, 5000)
    const tens = (minor: number) => Math.round(minor / 10) * 10
    for (const [app, keys, text, minor] of [
      [<Late rule={limit} />, '900', '50.00', '5000'],
      [<Late rule={limit} delay={1} />, '900', '50.00', '5000'],
      [<Late rule={tens} currency="JPY" locale="ja" />, '1280', '1,280', '1280'],
    ] as const) {
      const { unmount } = render(app)
      const user = userEvent.setup()
      await user.click(input())
      for (const [n, key] of [...keys].entries()) {
        await user.keyboard(key)
        await settle(3)
        expect(input().value).toBe(keys.slice(0, n + 1))
      }
      await user.tab()
      await settle()
      expect([input().value, sent()]).toEqual([text, minor])
      unmount()
    }
  })

  it('text-field/money-limit: an app that disables the field during the edit gets its amount on the screen after the blur', async () => {
    function App({ disabled }: { disabled: boolean }) {
      const [value, setValue] = useState<number | null>(5000)
      return <Price value={value} disabled={disabled} onValueChange={(minor) => setValue(minor === null ? null : Math.min(minor, 5000))} />
    }
    const { rerender } = render(<App disabled={false} />)
    const user = userEvent.setup()
    await user.clear(input())
    await user.type(input(), '900')
    rerender(<App disabled />)
    await user.tab()
    rerender(<App disabled={false} />)
    expect([input().value, sent()]).toEqual(['50.00', '5000'])
  })

  it('text-field/money-value: an amount that the app gives during the edit goes to the form only until the next key', async () => {
    const change: { set: (value: number | null) => void } = { set: () => {} }
    function App() {
      const [value, setValue] = useState<number | null>(null)
      change.set = setValue
      return <Price value={value} onValueChange={setValue} />
    }
    render(<App />)
    const user = userEvent.setup()
    await user.type(input(), '2.555')
    act(() => change.set(5000))
    // The text of the user is not an amount. The form must not send the amount of the app for it.
    await user.type(input(), '5')
    expect([input().value, sent()]).toEqual(['2.5555', ''])
  })

  it('text-field/money-negative: the user can write the negative amount of the app again', async () => {
    render(<Price defaultValue={-500} />)
    const user = userEvent.setup()
    await user.click(input())
    await user.keyboard('1')
    expect(sent()).toBe('')
    await user.keyboard('{Backspace}')
    await user.tab()
    expect([input().value, sent(), message()]).toEqual(['\u22125.00', '-500', null])
    // A different negative amount stays an error.
    await write('-6')
    expect([sent(), message()]).toEqual(['', 'Type an amount, for example 25.50.'])
  })

  it('text-field/money-currency: a new locale does not make an amount from a text that is an error', async () => {
    const onValueChange = vi.fn()
    const { rerender } = render(<Price onValueChange={onValueChange} />)
    await write('1.234')
    expect([sent(), message()]).toEqual(['', 'Type an amount, for example 25.50.'])
    onValueChange.mockClear()
    // In German, 1.234 is one thousand.
    rerender(<Price locale="de" onValueChange={onValueChange} />)
    await visit()
    expect([input().value, sent(), message()]).toEqual(['1.234', '', 'Type an amount, for example 25,50.'])
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('text-field/composition: an amount that the app gives during a composition does not change the text', () => {
    const change: { set: (value: number | null) => void } = { set: () => {} }
    function App() {
      const [value, setValue] = useState<number | null>(null)
      change.set = setValue
      return <Price currency="JPY" locale="ja" value={value} onValueChange={setValue} />
    }
    render(<App />)
    act(() => input().focus())
    fireEvent.compositionStart(input())
    fireEvent.input(input(), { target: { value: '\uff12\uff15' } })
    act(() => change.set(9900))
    expect(input().value).toBe('\uff12\uff15')
  })

  it('text-field/save: the app shows the failure of a save as an error, and the corrected value saves', async () => {
    const calls: string[] = []
    function App() {
      const [error, setError] = useState<string>()
      return (
        <Name
          error={error}
          onSave={async (text) => {
            calls.push(text)
            setError(undefined)
            await Promise.resolve()
            if (text !== 'sam') return
            setError(IN_USE)
            throw new Error('409')
          }}
        />
      )
    }
    render(<App />)
    await write('sam')
    expect([calls, message()]).toEqual([['sam'], IN_USE])
    await write('samantha')
    expect([calls, message()]).toEqual([['sam', 'samantha'], null])
  })

  it('text-field/save: an error of the check stops the save', async () => {
    const onSave = vi.fn()
    render(<Name validate={(text) => (text.length < 3 ? 'Type three letters.' : null)} onSave={onSave} />)
    await write('ab')
    expect(onSave).not.toHaveBeenCalled()
    await write('abc')
    expect(onSave).toHaveBeenCalledExactlyOnceWith('abc')
  })

  it('text-field/save: two saves are in progress and fail, and the first new value saves again', async () => {
    const jobs: { text: string; fail: () => void; ok: () => void }[] = []
    render(<Name defaultValue="A" onSave={(text) => new Promise<void>((ok, no) => jobs.push({ text, ok, fail: () => no(new Error('offline')) }))} />)
    await write('B')
    await write('C')
    await act(async () => {
      jobs[0]?.fail()
      jobs[1]?.fail()
    })
    // The app has A: the value B is a change.
    await write('B')
    expect(jobs.map((job) => job.text)).toEqual(['B', 'C', 'B'])
    // A later save is complete. The failure of an older save changes nothing.
    await write('D')
    await act(async () => jobs[3]?.ok())
    await act(async () => jobs[2]?.fail())
    await visit()
    expect(jobs.map((job) => job.text)).toEqual(['B', 'C', 'B', 'D'])
  })

  it('text-field/save: during a save, the first value is a change, and the value of the save is not', async () => {
    const jobs: { text: string; ok: () => void }[] = []
    render(<Name defaultValue="A" onSave={(text) => new Promise<void>((ok) => jobs.push({ text, ok }))} />)
    const texts = () => jobs.map((job) => job.text)
    await write('B')
    await write('B')
    expect(texts()).toEqual(['B'])
    // The app gets B at the end of the save. Thus the field must send A after it.
    await write('A')
    expect(texts()).toEqual(['B', 'A'])
    // The answers come in a different sequence. The last value that the field sent is the value of the app.
    await act(async () => jobs[1]?.ok())
    await act(async () => jobs[0]?.ok())
    await write('A')
    expect(texts()).toEqual(['B', 'A'])
    await write('B')
    expect(texts()).toEqual(['B', 'A', 'B'])
  })

  it('text-field/save: the app corrects the text at the blur, the save fails, and the next blur saves the correct text', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue()
    function App() {
      const [value, setValue] = useState('')
      return <Name value={value} onValueChange={setValue} onBlur={() => setValue((text) => text.trim())} onSave={onSave} />
    }
    render(<App />)
    await write('Sam ')
    expect(input().value).toBe('Sam')
    await visit()
    await visit()
    expect(onSave.mock.calls).toEqual([['Sam '], ['Sam']])
  })

  it('text-field/save: the text of the last save is a change when the app gave a different value after it', async () => {
    const change: { set: (value: string) => void } = { set: () => {} }
    const onSave = vi.fn()
    function App() {
      const [value, setValue] = useState('')
      change.set = setValue
      return <Name value={value} onValueChange={setValue} onSave={onSave} />
    }
    render(<App />)
    await write('Sam')
    const user = userEvent.setup()
    await user.type(input(), 'x')
    act(() => change.set('Alex'))
    await user.clear(input())
    await user.type(input(), 'Sam')
    await user.tab()
    await settle()
    expect(onSave.mock.calls).toEqual([['Sam'], ['Sam']])
    // The app refuses a text: it gives the saved value again, and there is nothing to save.
    await user.type(input(), 'y')
    act(() => change.set('Sam'))
    await user.tab()
    await settle()
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('text-field/save: the app corrects a wrong text at the blur, and the next blur saves it', async () => {
    const onSave = vi.fn()
    function App() {
      const [value, setValue] = useState('')
      const check = (text: string) => (text === text.trim() ? null : 'Remove the space.')
      return <Name value={value} onValueChange={setValue} onBlur={() => setValue((text) => text.trim())} validate={check} onSave={onSave} />
    }
    render(<App />)
    await write('Sam ')
    expect([input().value, onSave.mock.calls]).toEqual(['Sam', []])
    await visit()
    expect(onSave.mock.calls).toEqual([['Sam']])
  })

  it('text-field/error-timing: an error of the app after Enter shows at once, also when the field has the focus', async () => {
    function App() {
      const [error, setError] = useState<string>()
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setTimeout(() => setError(IN_USE), 1)
          }}
        >
          <Name error={error} />
        </form>
      )
    }
    render(<App />)
    const user = userEvent.setup()
    await user.type(input(), 'sam{Enter}')
    await settle(5)
    expect([document.activeElement === input(), message(), input().getAttribute('aria-invalid')]).toEqual([true, IN_USE, 'true'])
  })

  it('text-field/error-timing: an error of the app waits when the user types after Enter', async () => {
    const { rerender } = render(<Name />)
    const user = userEvent.setup()
    await user.type(input(), 'sam{Enter}a')
    rerender(<Name error={IN_USE} />)
    expect(message()).toBeNull()
    await user.tab()
    expect(message()).toBe(IN_USE)
  })

  it('text-field/error-timing: a key that the app refuses does not remove the error', async () => {
    function App() {
      const [value, setValue] = useState('')
      return <Name value={value} onValueChange={(text) => setValue(text.replace(/\d/g, ''))} validate={(text) => (text.length < 3 ? 'Type three letters.' : null)} />
    }
    render(<App />)
    await write('ab')
    const user = userEvent.setup()
    await user.type(input(), '1')
    expect([input().value, message()]).toEqual(['ab', 'Type three letters.'])
    await user.type(input(), 'c')
    expect(message()).toBeNull()
  })

  it('text-field/error-timing: the error of the app goes when the app removes it, also when the check has a different error', async () => {
    /** The app removes its error at the key, or later. */
    function App({ remove }: { remove: (now: () => void) => void }) {
      const [error, setError] = useState<string | undefined>(IN_USE)
      return <Name defaultValue="sam" error={error} onValueChange={() => remove(() => setError(undefined))} validate={(text) => (/\d/.test(text) ? 'Use only letters.' : null)} />
    }
    for (const remove of [(now: () => void) => now(), (now: () => void) => void setTimeout(now, 1)]) {
      const { unmount } = render(<App remove={remove} />)
      expect(message()).toBe(IN_USE)
      const user = userEvent.setup()
      await user.type(input(), '1')
      await settle(5)
      expect(message()).toBeNull()
      await user.tab()
      expect(message()).toBe('Use only letters.')
      unmount()
    }
  })

  it('text-field/counter-count: the counter counts the text that shows, also when the app cuts it', async () => {
    function App() {
      const [value, setValue] = useState('')
      return <TextField label="Note" variant="multi-line" limit={10} locale="en" value={value} onValueChange={(text) => setValue(text.slice(0, 10))} />
    }
    render(<App />)
    await write('abcdefghijkl')
    expect([input().value, document.querySelector('[data-part="counter"]')?.textContent]).toEqual(['abcdefghij', '10 / 10'])
  })

  it('text-field/early-text: a text that the user types before the page runs stays, and the app gets it', async () => {
    const texts: unknown[] = []
    const log = (value: unknown) => void texts.push(value)
    function City() {
      const [value, setValue] = useState('Al')
      const change = (text: string) => {
        log(text)
        setValue(text)
      }
      return <TextField label="City" value={value} onValueChange={change} />
    }
    /** The app limits the amount to 20.00. */
    function LimitedPrice() {
      const [value, setValue] = useState<number | null>(null)
      const change = (minor: number | null) => {
        log(minor)
        setValue(minor === null ? null : Math.min(minor, 2000))
      }
      return <MoneyField label="Price" name="price" currency="EUR" locale="en" value={value} onValueChange={change} />
    }
    const App = () => (
      <form>
        <LimitedPrice />
        <TextField label="Name" defaultValue="Sam" onValueChange={log} />
        <City />
        <TextField label="Note" variant="multi-line" defaultValue={'a\r\nb'} onValueChange={log} />
        <TextField label="Message" variant="multi-line" defaultValue="Hello" onValueChange={log} />
      </form>
    )
    const root = document.createElement('div')
    document.body.append(root)
    root.innerHTML = renderToString(<App />)
    const fields = [...root.querySelectorAll<HTMLInputElement>('input:not([type="hidden"]), textarea')]
    const values = () => fields.map((field) => field.value)
    for (const [n, text] of ['25.5', 'Samantha', 'Alex'].entries()) (fields[n] as HTMLInputElement).value = text
    ;(fields[4] as HTMLInputElement).value = 'Hello Sam'
    fields[0]?.focus()
    const app = await act(async () => hydrateRoot(root, <App />))
    // The user is in the first field: the limit of the app does not change the text during the edit.
    expect([values(), sent()]).toEqual([['25.5', 'Samantha', 'Alex', 'a\nb', 'Hello Sam'], '2000'])
    expect(texts).toEqual([2550, 'Samantha', 'Alex', 'Hello Sam'])
    act(() => fields[0]?.blur())
    expect(values()[0]).toBe('20.00')
    act(() => app.unmount())
    root.remove()
  })
})
