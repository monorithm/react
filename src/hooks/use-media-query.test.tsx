// The tests of the hook of a media query: the changes, the server, the hydration, and the queries of the language.
import { act, render, renderHook } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tokens } from '@monorithm/react/tokens/values'
import { media, useMediaQuery } from './use-media-query'

/** The media queries that match. The test controls them. */
function system(...matching: string[]) {
  const matches = new Set(matching)
  const listeners = new Map<string, Set<() => void>>()
  vi.stubGlobal('matchMedia', (query: string) => {
    const own = listeners.get(query) ?? new Set()
    listeners.set(query, own)
    return {
      get matches() {
        return matches.has(query)
      },
      addEventListener: (_: string, fn: () => void) => own.add(fn),
      removeEventListener: (_: string, fn: () => void) => own.delete(fn),
    }
  })
  return {
    count: (query: string) => listeners.get(query)?.size ?? 0,
    set: (query: string, value: boolean) => {
      if (value) matches.add(query)
      else matches.delete(query)
      for (const fn of listeners.get(query) ?? []) fn()
    },
  }
}

const Probe = ({ fallback }: { fallback?: boolean }) => <span>{useMediaQuery(media.belowTablet, fallback) ? 'yes' : 'no'}</span>

afterEach(() => vi.unstubAllGlobals())

describe('the hook of a media query', () => {
  it('gives the value at the first render of the client, and follows a change', () => {
    const window = system(media.belowTablet)
    const { result } = renderHook(() => useMediaQuery(media.belowTablet))
    expect(result.current).toBe(true)
    act(() => window.set(media.belowTablet, false))
    expect(result.current).toBe(false)
  })

  it('follows a new query, and removes the listener of the old one', () => {
    const window = system('(pointer: coarse)')
    const { result, rerender, unmount } = renderHook(({ query }) => useMediaQuery(query), { initialProps: { query: '(hover: none)' } })
    expect(result.current).toBe(false)
    rerender({ query: '(pointer: coarse)' })
    expect(result.current).toBe(true)
    expect([window.count('(hover: none)'), window.count('(pointer: coarse)')]).toEqual([0, 1])
    unmount()
    expect(window.count('(pointer: coarse)')).toBe(0)
  })

  it('the hydration uses the value of the server with no error, and then gives the real value', async () => {
    system(media.belowTablet)
    const root = document.createElement('div')
    root.innerHTML = renderToString(<Probe />)
    expect(root.textContent).toBe('no')
    const onRecoverableError = vi.fn()
    const app = await act(async () => hydrateRoot(root, <Probe />, { onRecoverableError }))
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(root.textContent).toBe('yes')
    act(() => app.unmount())
  })

  it('the server and a browser with no matchMedia give the fallback', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(renderToString(<Probe />)).toContain('no')
    expect(renderToString(<Probe fallback />)).toContain('yes')
    expect(render(<Probe />).container.textContent).toBe('no')
    expect(render(<Probe fallback />).container.textContent).toBe('yes')
  })

  it('the queries of the language have the breakpoints of the tokens', () => {
    const tablet = `${tokens['breakpoint.tablet'].value.value}px`
    const desktop = `${tokens['breakpoint.desktop'].value.value}px`
    expect(media).toEqual({
      belowTablet: `(width < ${tablet})`,
      fromTablet: `(min-width: ${tablet})`,
      belowDesktop: `(width < ${desktop})`,
      fromDesktop: `(min-width: ${desktop})`,
    })
  })
})
