// The check of a field that the user leaves with a press. The app examines the value at the blur, thus the error comes or goes
// at the start of the press. If the page changes at that time, the pressed control moves away from the pointer.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { expect } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'

const ERROR = 'Write a different value.'

type Field = (props: { error: string | undefined; onBlur: () => void }) => ReactNode

/**
 * Examines the error, the state of the control, and the border of the box: they stay during the press, and the handler of the
 * click finds the new state in the page. The error emits its moment when it shows. The function gives the field, with a correct
 * value.
 */
export async function expectSteadyError(field: Field): Promise<void> {
  for (const before of [undefined, ERROR]) {
    const after = before ? undefined : ERROR
    const moments: string[] = []
    const found: unknown[] = []
    function App() {
      const [error, setError] = useState<string | undefined>(before)
      return (
        <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
          {field({ error, onBlur: () => setError(after) })}
          <button type="button" onClick={() => found.push(state())}>
            Below
          </button>
        </MomentProvider>
      )
    }
    const { container, unmount } = render(<App />)
    const button = screen.getByText('Below')
    const state = () => [screen.queryByText(ERROR)?.textContent, container.querySelector('[aria-invalid="true"]') !== null, moments.includes('error')]
    const old = [before, before !== undefined, false]
    const now = [after, after !== undefined, after !== undefined]
    // The border of the box reads this attribute. A select reads the state of its control.
    const borders = () => container.querySelectorAll('[data-invalid]').length
    const task = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)))
    const control =
      container.querySelector<HTMLElement>('[role="checkbox"], [role="switch"], [role="radio"][tabindex="0"]') ??
      container.querySelector<HTMLElement>('[data-part="text"], input:not([type="hidden"], [aria-hidden="true"]), textarea, select, [role="combobox"], button')
    act(() => control?.focus())
    expect(document.activeElement).toBe(control)
    expect(state()).toEqual(old)
    const first = borders()
    fireEvent.mouseDown(button)
    act(() => button.focus())
    await task()
    expect([...state(), borders()]).toEqual([...old, first])
    fireEvent.mouseUp(button)
    expect(state()).toEqual(old)
    // An app can look for the first control with an error in its handler, and send no data.
    fireEvent.click(button)
    expect([found, state()]).toEqual([[now], now])
    await task()
    expect(state()).toEqual(now)
    unmount()
  }
}
