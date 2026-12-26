// The tests of the reset of a form: the form of the field, the sequence with the native controls, and a reset that the app
// stops.
import { act, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { type ReactNode, StrictMode, useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useFormReset } from './use-form-reset'

/** A field that keeps its value in React and sends it with a hidden input. */
function Field({ form, onReset, id = 'field' }: { form?: string; onReset?: () => void; id?: string }) {
  const [value, setValue] = useState('first')
  const hidden = useRef<HTMLInputElement>(null)
  useFormReset(
    hidden,
    () => {
      setValue('first')
      onReset?.()
    },
    form,
  )
  return (
    <>
      <button type="button" onClick={() => setValue('second')}>
        Change {id}
      </button>
      <input ref={hidden} type="hidden" name={id} value={value} form={form} data-testid={id} />
    </>
  )
}

const sent = (id = 'field') => (screen.getByTestId(id) as HTMLInputElement).value
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
/** One task later: the reset of the fields is done. */
const nextTask = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))

const Form = ({ children, ...props }: { children?: ReactNode; id?: string; onReset?: (event: { preventDefault: () => void; stopPropagation: () => void }) => void }) => (
  <form {...props}>
    {children}
    <button type="reset">Reset {props.id}</button>
  </form>
)

describe('the reset of a form', () => {
  it('a press on the reset button brings the first value back', async () => {
    render(
      <StrictMode>
        <Form id="a">
          <Field />
        </Form>
      </StrictMode>,
    )
    await press('Change field')
    expect(sent()).toBe('second')
    await press('Reset a')
    await nextTask()
    expect(sent()).toBe('first')
  })

  it('a reset from a script calls the function one time', async () => {
    const onReset = vi.fn()
    const { container } = render(
      <Form>
        <Field onReset={onReset} />
      </Form>,
    )
    await press('Change field')
    container.querySelector('form')?.reset()
    await nextTask()
    expect(sent()).toBe('first')
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('with the property form, a field outside its form follows that form only', async () => {
    render(
      <>
        <Form id="around">
          <Field form="other" />
        </Form>
        <Form id="other" />
      </>,
    )
    await press('Change field')
    await press('Reset around')
    await nextTask()
    expect(sent()).toBe('second')
    await press('Reset other')
    await nextTask()
    expect(sent()).toBe('first')
  })

  it('follows a form that comes into the document after the field', async () => {
    const { rerender } = render(<Field form="late" />)
    await press('Change field')
    rerender(
      <>
        <Field form="late" />
        <Form id="late" />
      </>,
    )
    await press('Reset late')
    await nextTask()
    expect(sent()).toBe('first')
  })

  it('does nothing when the app stops the reset, and it operates when the app stops only the propagation', async () => {
    const stop = vi.fn((event: { preventDefault: () => void; stopPropagation: () => void }) => event.preventDefault())
    const { rerender } = render(
      <Form id="a" onReset={stop}>
        <Field />
      </Form>,
    )
    await press('Change field')
    await press('Reset a')
    await nextTask()
    expect(stop).toHaveBeenCalledTimes(1)
    expect(sent()).toBe('second')
    rerender(
      <Form id="a" onReset={(event) => event.stopPropagation()}>
        <Field />
      </Form>,
    )
    await press('Reset a')
    await nextTask()
    expect(sent()).toBe('first')
  })

  it('runs after the browser resets the native controls', async () => {
    const seen: string[] = []
    render(
      <Form id="a">
        <input aria-label="Native" defaultValue="one" />
        <Field onReset={() => seen.push((screen.getByRole('textbox') as HTMLInputElement).value)} />
      </Form>,
    )
    await userEvent.type(screen.getByRole('textbox'), ' two')
    await press('Reset a')
    await nextTask()
    expect(seen).toEqual(['one'])
  })

  it.each([
    ['another option', true],
    ['the first value, thus React has no change', false],
  ])('a native select shows its first value again, when it has %s', async (_, change) => {
    function Native() {
      const [value, setValue] = useState('b')
      const select = useRef<HTMLSelectElement>(null)
      useFormReset(select, () => setValue('b'))
      return (
        <select ref={select} aria-label="Size" value={value} onChange={(event) => setValue(event.target.value)}>
          <option value="a">A</option>
          <option value="b">B</option>
          <option value="c">C</option>
        </select>
      )
    }
    render(
      <Form id="a">
        <Native />
      </Form>,
    )
    const select = screen.getByRole('combobox') as HTMLSelectElement
    if (change) await userEvent.selectOptions(select, 'c')
    await press('Reset a')
    await nextTask()
    expect(select.value).toBe('b')
  })

  it('in a shadow root, a reset brings the first value back, also for a field out of its form', async () => {
    const host = document.body.appendChild(document.createElement('div'))
    const tree = host.attachShadow({ mode: 'open' })
    const box = tree.appendChild(document.createElement('div'))
    render(
      <>
        <Form id="a">
          <Field />
        </Form>
        <Form id="b" />
        <Field id="far" form="b" />
      </>,
      { container: box, baseElement: box },
    )
    const input = (id: string) => tree.querySelector<HTMLInputElement>(`[data-testid="${id}"]`)?.value
    const click = (text: string) => act(async () => [...tree.querySelectorAll('button')].find((button) => button.textContent === text)?.click())
    await click('Change field')
    await click('Change far')
    expect([input('field'), input('far')]).toEqual(['second', 'second'])
    await click('Reset a')
    await nextTask()
    expect([input('field'), input('far')]).toEqual(['first', 'second'])
    await click('Reset b')
    await nextTask()
    expect(input('far')).toBe('first')
    host.remove()
  })

  it('a field that the app renders in a fragment, before it adds the fragment to the page, gets the reset', async () => {
    const fragment = document.createDocumentFragment()
    const box = fragment.appendChild(document.createElement('div'))
    render(
      <Form id="a">
        <Field />
      </Form>,
      { container: box, baseElement: box },
    )
    document.body.append(fragment)
    await press('Change field')
    expect(sent()).toBe('second')
    await press('Reset a')
    await nextTask()
    expect(sent()).toBe('first')
    box.remove()
  })

  it('does nothing for a field that goes away, also between the event and the next task', async () => {
    const onReset = vi.fn()
    const { container, rerender } = render(
      <Form>
        <Field onReset={onReset} />
      </Form>,
    )
    container.querySelector('form')?.reset()
    rerender(<Form />)
    await nextTask()
    container.querySelector('form')?.reset()
    await nextTask()
    expect(onReset).not.toHaveBeenCalled()
  })

  it('each field gives its value to the app one after the other: no change goes away', async () => {
    function App() {
      const [values, setValues] = useState({ a: 'second', b: 'second' })
      const Controlled = ({ id }: { id: 'a' | 'b' }) => {
        const hidden = useRef<HTMLInputElement>(null)
        // The usual handler of an app: it copies the values of the last render.
        useFormReset(hidden, () => setValues({ ...values, [id]: 'first' }))
        return <input ref={hidden} type="hidden" value={values[id]} data-testid={id} />
      }
      return (
        <Form id="a">
          {Controlled({ id: 'a' })}
          {Controlled({ id: 'b' })}
        </Form>
      )
    }
    render(<App />)
    await press('Reset a')
    await nextTask()
    expect([sent('a'), sent('b')]).toEqual(['first', 'first'])
  })
})
