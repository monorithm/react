// The focus in a popup of a section, for example a select, a menu, or a date picker (contract: accordion, the clause
// accordion/focus-stays). The popup is at the end of the page and not in the section, thus useKeptFocus does not know it.
import { type FocusEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

/** The events of the focus of a section. React also sends them to the section when the focus is in one of its popups. */
export interface SectionFocus {
  enter: (value: string) => void
  leave: (event: FocusEvent<HTMLElement>) => void
}

/**
 * When a choice in a popup closes the section, the popup cannot give the focus back: its control is hidden. The browser then
 * moves the focus to the body. This hook waits for this moment, and then calls the function with the value of the section.
 */
export function usePopupFocus(root: RefObject<HTMLElement | null>, open: readonly string[], toHeader: (value: string) => void): SectionFocus {
  /** The section that contains the focus, also in a popup. */
  const within = useRef<string | null>(null)
  const frame = useRef(0)
  const latest = useRef(toHeader)
  useLayoutEffect(() => {
    latest.current = toHeader
    const area = root.current
    const value = within.current
    if (!area || value === null || open.includes(value) || frame.current) return
    const watch = () => {
      frame.current = 0
      const { activeElement, body } = area.ownerDocument
      if (!activeElement || activeElement === body) latest.current(value)
      // The popup still shows. The focus on the header of a closed section is not lost.
      else if (within.current === value && !area.contains(activeElement)) frame.current = requestAnimationFrame(watch)
    }
    watch()
  })
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )
  return {
    enter: (value) => {
      within.current = value
    },
    leave: ({ target, relatedTarget }) => {
      if (relatedTarget) within.current = null
      // A press on the page, or a change of the window. After a change of the window, the element still has the focus.
      else
        queueMicrotask(() => {
          if (target.isConnected && target.ownerDocument.activeElement !== target) within.current = null
        })
    },
  }
}
