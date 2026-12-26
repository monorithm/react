// The work that waits for the end of a press.
import { useCallback, useEffect, useRef } from 'react'

/**
 * The result runs a function after the press of a pointer that is in progress, or at once when there is no press.
 *
 * The blur of a field is at the start of a press. If an error shows at that time, it can move the pressed control away from
 * the pointer. Then the end of the press is on a different element, and the browser sends no click.
 */
export function useAfterPress(): (run: () => void) => void {
  // null: no press is in progress.
  const waiting = useRef<(() => void)[] | null>(null)
  useEffect(() => {
    let pressed = false
    const start = (event: MouseEvent) => {
      if (event.button !== 0) return
      pressed = true
      waiting.current ??= []
    }
    // The click is in the same task as the end of the press.
    const end = () => {
      pressed = false
      setTimeout(() => {
        // In a busy page, the next press can start before this task. Then all the work waits for its end.
        if (pressed) return
        const runs = waiting.current ?? []
        waiting.current = null
        for (const run of runs) run()
      })
    }
    // The end of a press can be missing, for example when the page moves the element of a drag. A key also ends the press.
    const key = () => {
      if (pressed) end()
    }
    // For a finger, the browser sends the same two events after the touch. A drag of an element and the menu of the system
    // can end a press with no mouseup. A button that the app disables during the press gets only the pointerup.
    const ends = ['pointerup', 'mouseup', 'dragend', 'contextmenu'] as const
    document.addEventListener('mousedown', start, true)
    document.addEventListener('keydown', key, true)
    for (const type of ends) document.addEventListener(type, end, true)
    return () => {
      document.removeEventListener('mousedown', start, true)
      document.removeEventListener('keydown', key, true)
      for (const type of ends) document.removeEventListener(type, end, true)
    }
  }, [])
  return useCallback((run) => {
    if (waiting.current) waiting.current.push(run)
    else run()
  }, [])
}
