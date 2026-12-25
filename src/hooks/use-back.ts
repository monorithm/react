// Back on a phone closes an overlay, for example a dialog. The CloseWatcher of the browser gets Back, thus the history of the
// page does not change. A browser with no CloseWatcher does not give Back to the page.
import { useEffect, useLayoutEffect, useRef } from 'react'

interface Watcher {
  onclose: (() => void) | null
  destroy: () => void
}

/** Calls `close` for each Back while `open` is true. The CloseWatcher also gets Escape. */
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
        // A watcher closes one time. The app can keep the overlay open, thus the next Back needs a new watcher.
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
