// The ref of a field with more than one control, for example a radio group. The control that takes the focus changes with
// the value. Thus the ref must follow it.
import { type Ref, useLayoutEffect, useRef } from 'react'
import { giveRef } from '@monorithm/react/lib/give-ref'

/**
 * Gives the ref of the app the element that `find` returns: the control that takes the focus. It looks after each render,
 * and it changes the ref only if the element or the ref changed. Thus a ref that sets a state does not start a loop.
 */
export function useFocusRef<T extends Element>(ref: Ref<T> | undefined, find: () => T | null): void {
  const last = useRef<{ ref: Ref<T> | undefined; element: T | null; detach: () => void } | null>(null)
  useLayoutEffect(() => {
    const element = find()
    if (last.current && last.current.ref === ref && last.current.element === element) return
    last.current?.detach()
    last.current = { ref, element, detach: element ? giveRef(ref, element) : () => {} }
  })
  useLayoutEffect(
    () => () => {
      last.current?.detach()
      last.current = null
    },
    [],
  )
}

/** The option of a radio group that takes the focus: the selected option, or the first available option. */
export const focusOption = (group: Element | null): HTMLElement | null =>
  group?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]:not([aria-disabled="true"])') ??
  group?.querySelector<HTMLElement>('[role="radio"]:not([aria-disabled="true"])') ??
  null
