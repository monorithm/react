import { act, render } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBack } from './use-back'

afterEach(() => vi.unstubAllGlobals())

describe('useBack', () => {
  it('one Back closes only the last overlay, also when the browser gives it to a lower one', async () => {
    const watchers: { onclose?: (() => void) | null; destroyed?: boolean }[] = []
    vi.stubGlobal(
      'CloseWatcher',
      class {
        onclose: (() => void) | null = null
        destroyed = false
        constructor() {
          watchers.push(this)
        }
        destroy() {
          this.destroyed = true
        }
      },
    )
    const open: Record<string, boolean> = {}
    function Overlay({ name }: { name: string }) {
      const [isOpen, setOpen] = useState(true)
      useBack(isOpen, () => setOpen(false))
      open[name] = isOpen
      return null
    }
    const { rerender } = render([<Overlay key="low" name="low" />])
    rerender([<Overlay key="low" name="low" />, <Overlay key="high" name="high" />])
    act(() => watchers[0]?.onclose?.())
    expect(open).toEqual({ low: true, high: false })
    // The lower overlay has a new watcher for the next Back.
    await vi.waitFor(() => expect(watchers.length).toBe(3))
    act(() => watchers[2]?.onclose?.())
    expect(open).toEqual({ low: false, high: false })
  })
})
