// The focus of a component that goes away while the focus is in it, for example a banner that the user closes. The focus
// never goes to the body. See also use-kept-focus.ts: there, a part of the component goes away.
import { type RefObject, useLayoutEffect } from 'react'
import { nearestFocusable } from './use-kept-focus'

/** The fields that open the keyboard of a phone. */
const TYPED = 'textarea, [contenteditable], input:not([type="button"], [type="checkbox"], [type="file"], [type="radio"], [type="range"], [type="reset"], [type="submit"])'

/**
 * When the element goes away while it contains the focus, the focus goes to the element that `near` gives. With no such
 * element, it goes to the next item of the page, or to the previous one. The app can move the focus first.
 *
 * After a press with a pointer, a text field of the page does not get the focus, because it opens the keyboard of a phone.
 *
 * - ref: the root of the component, or a part that goes away with it.
 * - near: a function of the module. Its argument is the element that goes away, and it is still in the document.
 */
export function useFocusAfter(ref: RefObject<HTMLElement | null>, near?: (element: HTMLElement) => HTMLElement | null | undefined): void {
  useLayoutEffect(() => {
    const element = ref.current
    return () => {
      const lost = element?.ownerDocument.activeElement
      if (!element || !lost || !element.contains(lost)) return
      const next = nearestFocusable(element)
      const useful = next && (lost.matches(':focus-visible') || !next.matches(TYPED)) ? next : null
      // Before the change of the document: a parent that keeps its own focus sees that the focus is not lost.
      near?.(element)?.focus()
      // After the change: the near element can go away at the same time.
      queueMicrotask(() => {
        const { activeElement, body } = element.ownerDocument
        if (element.isConnected || !useful?.isConnected || (activeElement && activeElement !== body)) return
        useful.focus({ preventScroll: true })
      })
    }
  }, [ref, near])
}
