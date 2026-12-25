// The tests of the hook of reduced motion: the option of the system, the attribute, and the changes of the two.
import { act, render, renderHook } from '@testing-library/react'
import { useRef } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReducedMotion } from './use-reduced-motion'

/** A media query that the test controls. */
function system(matches: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    matches,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  vi.stubGlobal('matchMedia', () => query)
  return {
    listeners,
    set: (value: boolean) => {
      query.matches = value
      for (const fn of listeners) fn()
    },
  }
}

function Probe() {
  const ref = useRef<HTMLSpanElement>(null)
  return <span ref={ref}>{useReducedMotion(ref) ? 'reduced' : 'full'}</span>
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('data-motion')
})

describe('the hook of reduced motion', () => {
  it('follows the option of the system, also when it changes', () => {
    const option = system(false)
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
    act(() => option.set(true))
    expect(result.current).toBe(true)
  })

  it('follows the attribute on an ancestor of the element, at the first render and after a change', async () => {
    system(false)
    const { container } = render(
      <div data-motion="reduced">
        <Probe />
      </div>,
    )
    expect(container.textContent).toBe('reduced')
    await act(async () => container.firstElementChild?.removeAttribute('data-motion'))
    expect(container.textContent).toBe('full')
  })

  it('does not follow the attribute on an element that is not an ancestor', () => {
    system(false)
    const { container } = render(
      <>
        <div data-motion="reduced" />
        <Probe />
      </>,
    )
    expect(container.textContent).toBe('full')
  })

  it('with no ref, the attribute on the root applies', async () => {
    system(false)
    const { result } = renderHook(() => useReducedMotion())
    await act(async () => document.documentElement.setAttribute('data-motion', 'reduced'))
    expect(result.current).toBe(true)
  })

  it('the server gives full motion, and a browser with no matchMedia does not fail', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(renderToString(<Probe />)).toContain('full')
    expect(render(<Probe />).container.textContent).toBe('full')
  })

  it('removes its listener when the component goes away', () => {
    const option = system(false)
    const { unmount } = renderHook(() => useReducedMotion())
    expect(option.listeners.size).toBe(1)
    unmount()
    expect(option.listeners.size).toBe(0)
  })
})
