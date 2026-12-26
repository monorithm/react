import { act, fireEvent, render, screen } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useSteady } from './use-steady'

let renders = 0
function Field({ value, onBlur }: { value: string; onBlur?: () => void }) {
  renders += 1
  return (
    <>
      <input aria-label="Field" onBlur={onBlur} />
      <p>{useSteady(value)}</p>
    </>
  )
}
/** The value is new after the blur of the field. */
function App({ onClick, onSubmit }: { onClick?: () => void; onSubmit?: () => void }) {
  const [value, setValue] = useState('old')
  return (
    <form onSubmit={(event) => (event.preventDefault(), onSubmit?.())}>
      <Field value={value} onBlur={() => setValue('new')} />
      <button type="button" onClick={onClick}>
        Save
      </button>
      <button type="submit">Send</button>
    </form>
  )
}
const text = () => document.querySelector('p')?.textContent
const button = (name = 'Save') => screen.getByRole('button', { name })
const focus = () => act(() => screen.getByRole('textbox').focus())
const task = () => act(() => new Promise((resolve) => setTimeout(resolve)))
/** The start of a press, with the move of the focus that the browser does. */
function press(target = button(), option = { button: 0 }) {
  fireEvent.mouseDown(target, option)
  act(() => target.focus())
}

describe('useSteady', () => {
  it('gives the value of the render when no press moves the focus', async () => {
    const { rerender } = render(<Field value="old" />)
    rerender(<Field value="new" />)
    expect(text()).toBe('new')
    // The blur of a keyboard, a press of a different button, and a press that keeps the focus do not hold the value.
    await focus()
    act(() => screen.getByRole('textbox').blur())
    rerender(<Field value="newer" />)
    expect(text()).toBe('newer')
    focus()
    press(document.body, { button: 2 })
    rerender(<Field value="right" />)
    expect(text()).toBe('right')
    fireEvent.mouseDown(document.body)
    rerender(<Field value="stays" />)
    expect(text()).toBe('stays')
    fireEvent.mouseUp(document.body)
    await task()
  })

  // A button that the app disables during the press gets only the pointerup.
  it.each(['mouseUp', 'pointerUp', 'dragEnd', 'contextMenu'] as const)('gives the old value during a press that moves the focus, until its end: %s', async (end) => {
    render(<App />)
    focus()
    press()
    await task()
    expect(text()).toBe('old')
    fireEvent[end](button())
    expect(text()).toBe('old')
    await task()
    expect(text()).toBe('new')
  })

  it('shows the new value before the handler of the click, thus an app can look for the first error in the page', () => {
    const seen: (string | null | undefined)[] = []
    render(<App onClick={() => seen.push(text())} />)
    focus()
    press()
    fireEvent.mouseUp(button())
    expect(text()).toBe('old')
    fireEvent.click(button())
    expect(seen).toEqual(['new'])
  })

  it('keeps the press on a native checkbox that renders with the value', async () => {
    function Choice() {
      const [value, setValue] = useState('old')
      const [checked, setChecked] = useState(false)
      return (
        <>
          <input aria-label="Field" onBlur={() => setValue('new')} />
          <p>{useSteady(value)}</p>
          <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        </>
      )
    }
    render(<Choice />)
    focus()
    const choice = screen.getByRole<HTMLInputElement>('checkbox')
    press(choice)
    fireEvent.mouseUp(choice)
    fireEvent.click(choice)
    await task()
    expect([choice.checked, text()]).toEqual([true, 'new'])
  })

  it('shows the new value before the handler of a form that sends', () => {
    const seen: (string | null | undefined)[] = []
    // The form looks at its fields after its next render, as the Form of the language.
    function Look() {
      const [sent, setSent] = useState(false)
      useEffect(() => void seen.push(text()), [sent])
      return <Same onSubmit={() => setSent(true)} />
    }
    const Same = ({ onSubmit }: { onSubmit: () => void }) => <App onSubmit={onSubmit} />
    render(<Look />)
    focus()
    press(button('Send'))
    fireEvent.mouseUp(button('Send'))
    expect(text()).toBe('old')
    fireEvent.submit(document.querySelector('form') as HTMLFormElement)
    expect([text(), seen]).toEqual(['new', ['old', 'new']])
  })

  it('waits for the end of the next press, when a busy page starts it before the task after the last press', async () => {
    render(<App />)
    focus()
    fireEvent.mouseDown(screen.getByRole('textbox'))
    fireEvent.mouseUp(screen.getByRole('textbox'))
    press()
    await task()
    expect(text()).toBe('old')
    fireEvent.mouseUp(button())
    await task()
    expect(text()).toBe('new')
  })

  it('gives the old value during a press in a shadow root, until its end', async () => {
    const host = document.body.appendChild(document.createElement('div'))
    const container = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'))
    const { unmount } = render(<App />, { container })
    const [input, save, value] = ['input', 'button', 'p'].map((name) => container.querySelector(name) as HTMLElement) as [HTMLElement, HTMLElement, HTMLElement]
    act(() => input.focus())
    press(save)
    await task()
    expect(value.textContent).toBe('old')
    fireEvent.mouseUp(save)
    await task()
    expect(value.textContent).toBe('new')
    unmount()
    host.remove()
  })

  it('shows the new value after a blur of the keyboard, when the page did not get the end of the last press', async () => {
    render(<App />)
    // A drag that ends with no event: the page removed its element.
    fireEvent.mouseDown(document.body)
    focus()
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Tab' })
    act(() => button().focus())
    expect(text()).toBe('new')
    await task()
  })

  it('shows the new value when the pointer moves with no button, after a press that ended in a frame or in a dialog of the browser', async () => {
    render(<App />)
    focus()
    press()
    fireEvent.pointerMove(button(), { buttons: 1 })
    await task()
    expect(text()).toBe('old')
    fireEvent.pointerMove(button(), { buttons: 0 })
    await task()
    expect(text()).toBe('new')
  })

  it('ends the press for the next field, when the last field goes away during the press', async () => {
    const { rerender } = render(<App key="first" />)
    focus()
    press()
    rerender(<p />)
    rerender(<Field value="old" />)
    rerender(<Field value="new" />)
    expect(text()).toBe('new')
  })

  it('a field that renders during the press with the same value does not render again at its end', async () => {
    const { rerender } = render(<Field value="old" />)
    focus()
    press(document.body)
    act(() => screen.getByRole('textbox').blur())
    rerender(<Field value="old" />)
    const before = renders
    fireEvent.mouseUp(document.body)
    await task()
    expect(renders).toBe(before)
  })

  it('a press renders no field with the same value again, and the page listens only while it has a field', async () => {
    const [add, remove] = [vi.spyOn(document, 'addEventListener'), vi.spyOn(document, 'removeEventListener')]
    const own = (spy: typeof add) => spy.mock.calls.filter(([type]) => type === 'mousedown').length
    const rows = () => Array.from({ length: 50 }, (_, i) => <Field key={i} value="old" />)
    const { unmount, rerender } = render(rows())
    expect(own(add)).toBe(1)
    act(() => screen.getAllByRole('textbox')[0]?.focus())
    press(document.body)
    act(() => (document.activeElement as HTMLElement).blur())
    // The app renders the page again at the blur, for example to keep the new value of a row.
    rerender(rows())
    const before = renders
    fireEvent.mouseUp(document.body)
    await task()
    expect(renders).toBe(before)
    unmount()
    expect(own(remove)).toBe(1)
    add.mockRestore()
    remove.mockRestore()
  })
})
