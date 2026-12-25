import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { useHeldFocus } from './use-held-focus'

function Pair({ disabled = false }: { disabled?: boolean }) {
  const { held, follow } = useHeldFocus(disabled)
  return (
    <>
      <div onFocus={follow} onBlur={follow} data-testid="area" data-held={held}>
        <input aria-label="First" />
        <input aria-label="Second" />
      </div>
      <button type="button">Outside</button>
    </>
  )
}
const focus = (name: string) => act(() => (screen.queryByRole('textbox', { name }) ?? screen.getByRole('button', { name })).focus())
const held = () => screen.getByTestId('area').dataset.held

describe('useHeldFocus', () => {
  it('holds the focus of a field that becomes disabled, until the focus goes out', () => {
    const { rerender } = render(<Pair />)
    focus('First')
    expect(held()).toBe('false')
    rerender(<Pair disabled />)
    expect(held()).toBe('true')
    // A move in the field keeps it.
    focus('Second')
    expect(held()).toBe('true')
    focus('Outside')
    expect(held()).toBe('false')
  })

  it('holds nothing in a disabled field that does not have the focus', () => {
    const { rerender } = render(<Pair disabled />)
    expect(held()).toBe('false')
    rerender(<Pair />)
    focus('First')
    focus('Outside')
    rerender(<Pair disabled />)
    expect(held()).toBe('false')
  })

  it('holds the focus while the user is in a different window', () => {
    render(<Pair disabled />)
    focus('First')
    // The browser sends the blur, and the control stays the active element.
    fireEvent.blur(screen.getByRole('textbox', { name: 'First' }))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'First' }))
    expect(held()).toBe('true')
  })

  it('holds the focus that a control got in the HTML of the server, before the page runs', async () => {
    const Early = ({ disabled = false }: { disabled?: boolean }) => {
      const input = useRef<HTMLInputElement>(null)
      const { held: now, follow } = useHeldFocus(disabled, input)
      return <input ref={input} aria-label="Early" data-testid="area" data-held={now} onFocus={follow} onBlur={follow} />
    }
    const root = document.body.appendChild(document.createElement('div'))
    root.innerHTML = renderToString(<Early />)
    focus('Early')
    const page = await act(async () => hydrateRoot(root, <Early />))
    await act(async () => page.render(<Early disabled />))
    expect(held()).toBe('true')
    act(() => page.unmount())
    root.remove()
  })
})
