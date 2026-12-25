// The steps that wait for a render: then the form reads the errors that its fields show.
import { useCallback, useLayoutEffect, useRef, useState } from 'react'

/**
 * The result runs a function one time, after React puts the changes of the state on the page and before the browser paints.
 * Use it for the changes of the state in the same event.
 *
 * A field can copy the error of the app into its own state in an effect, for example a Text field. Then its page changes one
 * render after the page of the form. Thus the function waits for two renders.
 */
export function useAfterRender(): (run: () => void) => void {
  const first = useRef<(() => void)[]>([])
  const second = useRef<(() => void)[]>([])
  const [count, setCount] = useState(0)
  useLayoutEffect(() => {
    const runs = second.current
    second.current = first.current
    first.current = []
    if (second.current.length > 0) setCount((before) => before + 1)
    for (const run of runs) run()
  }, [count])
  return useCallback((run) => {
    first.current.push(run)
    setCount((before) => before + 1)
  }, [])
}
