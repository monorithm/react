// The tests of the value of a field after a reset of its form: the value of the app, and the values that change together.
import { act, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useFieldValue } from './use-field-value'

interface FieldProps {
  id: string
  value?: string | null
  defaultValue?: string | null
  onChange?: (value: string | null) => void
}

/** A field that shows its value. A press gives it the value "user". */
function Field({ id, value, defaultValue, onChange }: FieldProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [current, set] = useFieldValue<string | null>(ref, { value, defaultValue, empty: null, onChange })
  return (
    <button ref={ref} type="button" data-testid={id} onClick={() => set('user')}>
      {current ?? 'nothing'}
    </button>
  )
}

const shown = (id: string) => screen.getByTestId(id).textContent
const change = (id: string) => userEvent.click(screen.getByTestId(id))
async function reset() {
  await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
  await act(() => new Promise<void>((resolve) => setTimeout(resolve)))
}
const Reset = () => <button type="reset">Reset</button>

describe('the value of a field after a reset', () => {
  it('goes back to the value of the first render, and tells the app one time', async () => {
    const onChange = vi.fn()
    function App() {
      const [value, setValue] = useState<string | null>('first')
      return (
        <form>
          <Field id="a" value={value} onChange={(next) => (onChange(next), setValue(next))} />
          <Reset />
        </form>
      )
    }
    render(<App />)
    await change('a')
    await reset()
    expect(shown('a')).toBe('first')
    expect(onChange.mock.calls).toEqual([['user'], ['first']])
  })

  it('stays at the value that the app gives in its own handler of the reset', async () => {
    const onChange = vi.fn()
    function App() {
      const [value, setValue] = useState<string | null>('first')
      return (
        <form onReset={() => setValue('from the app')}>
          <Field id="a" value={value} onChange={(next) => (onChange(next), setValue(next))} />
          <Reset />
        </form>
      )
    }
    render(<App />)
    await change('a')
    await reset()
    expect(shown('a')).toBe('from the app')
    // A second reset: the handler gives the same value, thus the value does not change.
    await reset()
    expect(shown('a')).toBe('from the app')
    expect(onChange.mock.calls).toEqual([['user']])
  })

  it('goes back when the field keeps its own value and changes it during the reset', async () => {
    render(
      <form onReset={() => screen.getByTestId('a').click()}>
        <Field id="a" defaultValue="first" />
        <Reset />
      </form>,
    )
    await reset()
    expect(shown('a')).toBe('first')
  })

  it('goes back also when the reset of a different field changed it', async () => {
    function App() {
      const [country, setCountry] = useState<string | null>('first')
      const [region, setRegion] = useState<string | null>('first')
      return (
        <form>
          <Field
            id="country"
            value={country}
            onChange={(next) => {
              setCountry(next)
              setRegion(null)
            }}
          />
          <Field id="region" value={region} onChange={setRegion} />
          <Reset />
        </form>
      )
    }
    render(<App />)
    await change('country')
    await change('region')
    await reset()
    expect([shown('country'), shown('region')]).toEqual(['first', 'first'])
  })

  it('goes back to a defaultValue of null, which is no selection', async () => {
    function App() {
      const [value, setValue] = useState<string | null>('first')
      return (
        <form>
          <Field id="a" value={value} defaultValue={null} onChange={setValue} />
          <Reset />
        </form>
      )
    }
    render(<App />)
    await reset()
    expect(shown('a')).toBe('nothing')
  })
})
