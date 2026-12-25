// The focus of a field that becomes disabled. An app can disable a field for a short time, for example while it saves the
// value.
import { type FocusEvent, useState } from 'react'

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
 */
export function useHeldFocus(disabled: boolean): HeldFocus {
  const [focused, setFocused] = useState(false)
  const follow = ({ type, currentTarget: area, relatedTarget }: FocusEvent<Element>) =>
    // When the user goes to a different window, the control gets a blur, but it stays the active element of its document.
    setFocused(type === 'focus' || area.contains(relatedTarget) || area.contains(area.ownerDocument.activeElement))
  return { held: disabled && focused, follow }
}
