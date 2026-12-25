// The focus never goes to the body. When the option with the focus goes away, the focus moves to the nearest option.
import { type RefObject, useLayoutEffect } from 'react'

/**
 * For an option of a group. When the option goes away while it has the focus, the focus moves to the next available option,
 * or to the previous one. If the full group goes away, nothing gets the focus.
 *
 * - ref: an element that has only this option in it, or the option.
 * - group, option: the selectors of the group and of the elements that take the focus.
 */
export function useFocusExit(ref: RefObject<HTMLElement | null>, group: string, option: string): void {
  useLayoutEffect(() => {
    const element = ref.current
    return () => {
      // The element is in the document until the end of this function.
      if (!element?.contains(element.ownerDocument.activeElement)) return
      const all = [...(element.closest(group)?.querySelectorAll<HTMLElement>(option) ?? [])]
      const index = all.findIndex((other) => element.contains(other))
      const nearest = [...all.slice(index + 1), ...all.slice(0, index).reverse()]
      // After the change of the document: an option that went away at the same time does not get the focus.
      queueMicrotask(() => {
        if (element.isConnected) return
        nearest.find((other) => other.isConnected && other.getAttribute('aria-disabled') !== 'true')?.focus()
      })
    }
  }, [ref, group, option])
}
