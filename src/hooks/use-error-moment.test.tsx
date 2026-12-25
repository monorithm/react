import { render } from '@testing-library/react'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useErrorMoment } from './use-error-moment'

function Field({ emit, error }: { emit: (moment: string) => void; error?: string }) {
  useErrorMoment(emit, Boolean(error))
  return <p>{error}</p>
}

describe('useErrorMoment', () => {
  it('emits one moment error when the error shows, and one more for the next error', () => {
    const emit = vi.fn()
    const { rerender } = render(<Field emit={emit} />)
    expect(emit).not.toHaveBeenCalled()
    rerender(<Field emit={emit} error="Type a number." />)
    rerender(<Field emit={emit} error="Type a number of 9 digits." />)
    expect(emit.mock.calls).toEqual([['error']])
    rerender(<Field emit={emit} />)
    rerender(<Field emit={emit} error="Type a number." />)
    expect(emit).toHaveBeenCalledTimes(2)
  })

  it('emits nothing for an error that is there at the first render, also in strict mode', () => {
    const emit = vi.fn()
    render(
      <StrictMode>
        <Field emit={emit} error="Type a number." />
      </StrictMode>,
    )
    expect(emit).not.toHaveBeenCalled()
  })

  it('sends the moment to the newest function', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<Field emit={first} />)
    rerender(<Field emit={second} error="Type a number." />)
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1])
  })
})
