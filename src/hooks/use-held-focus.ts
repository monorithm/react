// The focus of a field that becomes disabled. An app can disable a field for a short time, for example while it saves the
// value.
import { type FocusEvent, type RefObject, useLayoutEffect, useState } from 'react'

export interface HeldFocus {
  /** true while the field is disabled and has the focus. */
  held: boolean
  /** Call it from onFocus and from onBlur of the control, or of the group of the controls. */
  follow: (event: FocusEvent<Element>) => void
}

/**
 * The browser takes the focus from a native control that becomes disabled. Then no element has the focus, and the user must
 * start again at the top of the page. Thus a field that has the focus only ignores each change, until the focus goes out:
 *
 * - Give the native control `disabled && !held`.
 * - While held is true, the control is read-only, it has aria-disabled, and the form gets no value from it.
 *
 * control: the control, or the group of the controls. Its focus can come before the page runs, in the HTML of a server. Then no
 * event tells it.
 */
export function useHeldFocus(disabled: boolean, control?: RefObject<Element | null>): HeldFocus {
  const [focused, setFocused] = useState(false)
  useLayoutEffect(() => {
    const area = control?.current
    if (area?.contains(area.ownerDocument.activeElement)) setFocused(true)
  }, [control])
  const follow = ({ type, currentTarget: area, relatedTarget }: FocusEvent<Element>) =>
    // When the user goes to a different window, the control gets a blur, but it stays the active element of its document.
    setFocused(type === 'focus' || area.contains(relatedTarget) || area.contains(area.ownerDocument.activeElement))
  return { held: disabled && focused, follow }
}
