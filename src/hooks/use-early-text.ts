// The text that the user types in the HTML of a server, before the page runs.
import { useState } from 'react'
import { useHydrating } from './use-hydrating'

/**
 * The text of a control in the first render of the hydration, thus with the text that the user typed before. null in each other
 * render, and on a server.
 *
 * An input keeps this text until a layout effect. A textarea does not: at the end of the hydration, React writes the text of the
 * server into it again.
 *
 * find: gives the control in the HTML of the server. React has no ref for it yet.
 */
export function useEarlyText(find: () => Element | null | undefined): string | null {
  const hydrating = useHydrating()
  const [early] = useState(() => (hydrating && typeof document !== 'undefined' ? ((find() as HTMLTextAreaElement | null | undefined)?.value ?? null) : null))
  return early
}
