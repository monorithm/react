// Back on a phone closes an overlay, for example a dialog. The CloseWatcher of the browser gets Back, thus the history of the
// page does not change. A browser with no CloseWatcher does not give Back to the page.
import { useEffect, useLayoutEffect, useRef } from 'react'

interface Watcher {
  onclose: (() => void) | null
  destroy: () => void
}

interface Overlay {
  close: () => void
  /** The overlay has its own entry in the history of the page (bottom-sheet.history.ts). */
  hasEntry?: boolean
}
/**
 * The open overlays, the last one on top. Back closes only the last one. The browser can give Back to a lower one: a CloseWatcher
 * gets it before the history, and in a browser with no CloseWatcher only an overlay with an entry gets it.
 */
export const overlays: Overlay[] = []
/** Adds an overlay on top of the others. The result removes it. */
export function addOverlay(overlay: Overlay): () => void {
  overlays.push(overlay)
  return () => void overlays.splice(overlays.indexOf(overlay), 1)
}

/** Calls `close` for each Back while `open` is true. The CloseWatcher also gets Escape. */
export function useBack(open: boolean, close: () => void): void {
  const latest = useRef(close)
  useLayoutEffect(() => {
    latest.current = close
  })
  useEffect(() => (open ? addOverlay({ close: () => latest.current() }) : undefined), [open])
  useEffect(() => {
    const Closer = (globalThis as { CloseWatcher?: new () => Watcher }).CloseWatcher
    if (!open || !Closer) return
    let watcher: Watcher | undefined
    let next: ReturnType<typeof setTimeout> | undefined
    const watch = () => {
      watcher = new Closer()
      watcher.onclose = () => {
        overlays.at(-1)?.close()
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
