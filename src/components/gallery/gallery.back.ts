// Back on a phone closes a full-screen part (gallery/close). The CloseWatcher of the browser gets Back, and also Escape.
// The document viewer uses it too.
import { useEffect, useLayoutEffect, useRef } from 'react'

interface Watcher {
  onclose: (() => void) | null
  destroy: () => void
}

export function useBack(open: boolean, close: () => void): void {
  const latest = useRef(close)
  useLayoutEffect(() => {
    latest.current = close
  })
  useEffect(() => {
    const Closer = (globalThis as { CloseWatcher?: new () => Watcher }).CloseWatcher
    if (!open || !Closer) return
    let watcher: Watcher | undefined
    let next: ReturnType<typeof setTimeout> | undefined
    const watch = () => {
      watcher = new Closer()
      watcher.onclose = () => {
        latest.current()
        // A watcher closes one time. The app can keep the viewer open, thus the next Back needs a new watcher.
        clearTimeout(next)
        next = setTimeout(watch)
      }
    }
    watch()
    return () => {
      clearTimeout(next)
      watcher?.destroy()
    }
  }, [open])
}
