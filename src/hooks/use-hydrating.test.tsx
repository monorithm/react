// The tests of useHydrating.
import { act, render } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { useHydrating } from './use-hydrating'

describe('useHydrating', () => {
  const seen: boolean[] = []
  function Sample() {
    const hydrating = useHydrating()
    seen.push(hydrating)
    return <p>{hydrating ? 'server' : 'browser'}</p>
  }
  it('is true on the server and in the first render of the hydration, and then false', async () => {
    const root = document.createElement('div')
    root.innerHTML = renderToString(<Sample />)
    expect(root.textContent).toBe('server')
    seen.length = 0
    const app = await act(async () => hydrateRoot(root, <Sample />))
    expect([seen[0], seen.at(-1), root.textContent]).toEqual([true, false, 'browser'])
    act(() => app.unmount())
  })
  it('is false in a page with no HTML of the server', () => {
    seen.length = 0
    render(<Sample />)
    expect(seen).toEqual([false])
  })
})
