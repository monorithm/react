// The ref of a control that a component can replace with a different element, for example the button of a menu and of an
// action sheet, or the list and the native control of a select. The change of the window or of the device replaces it.
import { type Ref, type RefCallback, type RefObject, useCallback, useRef } from 'react'
import { giveRef } from '@monorithm/react/lib/give-ref'

/**
 * One ref for the component (own) and for the app (ref).
 *
 * When React removes the element while it has the focus, the browser puts the focus on the body. Then the element that
 * replaces it gets the focus. A control that is open (aria-expanded) has its focus in its popup, thus it follows the same
 * rule.
 */
export function useControlRef<T extends HTMLElement>(own: RefObject<T | null>, ref: Ref<T> | undefined): RefCallback<T> {
  const last = useRef<{ element: T; focus: boolean } | null>(null)
  return useCallback(
    (element: T | null) => {
      if (!element) return
      own.current = element
      const takeBack = giveRef(ref, element)
      // The same element comes back when the app gives a new ref. It keeps the focus where it is.
      if (last.current && last.current.element !== element && last.current.focus) element.focus({ preventScroll: true })
      last.current = null
      return () => {
        last.current = { element, focus: element.ownerDocument.activeElement === element || element.getAttribute('aria-expanded') === 'true' }
        own.current = null
        takeBack()
      }
    },
    [own, ref],
  )
}
