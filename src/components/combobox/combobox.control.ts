// The control of a field: the element that takes the focus. It is the input, or the button that opens the list. Each field
// with the frame of the combobox (combobox.field.tsx) has these properties, and gives them to its control.
import { type FocusEvent, type KeyboardEvent, type Ref, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import type { ComboboxContent } from './combobox.search'

export interface ComboboxControlProps {
  /** The control that takes the focus: the input, or the button that opens the list. */
  ref?: Ref<HTMLElement>
  /** Called when the focus comes into the field. The control and the list are one field (combobox/field-focus). */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus goes out of the field, not when it goes into the list (combobox/field-focus). */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The id of a description of the control. The help text or the error is also a description. */
  'aria-describedby'?: string
}

/** The attributes data-* of the app, for the control. */
export const dataOf = (props: object): { [name: `data-${string}`]: unknown } =>
  Object.fromEntries(Object.entries(props).filter(([name]) => name.startsWith('data-')))

export interface FieldFocus {
  /** The root of the field. It is always in the document, thus it also finds the form for a reset. */
  root: RefObject<HTMLDivElement | null>
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: (event: FocusEvent<HTMLElement>) => void
  /** Tells that the list is in the document. Call the result when it goes away. */
  list: () => () => void
  /** The native state of the controls: the field is disabled, and it does not have the focus. */
  off: boolean
  /**
   * The field became disabled while it had the focus. It keeps the focus: the browser takes the focus from a native control
   * that becomes disabled. Until the focus goes out, the controls are read-only and have aria-disabled, and the form gets no
   * value (combobox/disabled-focus).
   */
  held: boolean
}

export interface FieldFocusOptions extends Pick<ComboboxControlProps, 'onFocus' | 'onBlur'> {
  disabled?: boolean
  /** The control of the field. It gets the focus when a different part goes away with the focus, for example a chip. */
  control: RefObject<HTMLElement | null>
}

/**
 * The focus of a field (combobox/field-focus). The app gets one call when the focus comes into the field, and one call when
 * it goes out. The two handlers are for the root of the field: React also sends it the events of a list in a portal.
 */
export function useFieldFocus({ onFocus, onBlur, disabled = false, control }: FieldFocusOptions): FieldFocus {
  const root = useRef<HTMLDivElement>(null)
  const inside = useRef(false)
  const [focused, setFocused] = useState(false)
  useKeptFocus(root, () => control.current)
  const latest = useRef(onBlur)
  useLayoutEffect(() => {
    latest.current = onBlur
  })
  // The number of lists in the document, and the event of a focus that went out while there was one: into the list, or to
  // no element until the list gives the focus back.
  const lists = useRef(0)
  const left = useRef<FocusEvent<HTMLElement> | null>(null)
  const end = (event: FocusEvent<HTMLElement>) => {
    left.current = null
    inside.current = false
    // When the user goes to a different window, the control stays the active element of its document.
    setFocused(root.current?.contains(root.current.ownerDocument.activeElement) ?? false)
    latest.current?.(event)
  }
  return {
    root,
    off: disabled && !focused,
    held: disabled && focused,
    onFocus: (event) => {
      left.current = null
      if (inside.current) return
      inside.current = true
      setFocused(true)
      onFocus?.(event)
    },
    onBlur: (event) => {
      if (event.relatedTarget !== null && root.current?.contains(event.relatedTarget)) return
      if (lists.current > 0) left.current = event
      else end(event)
    },
    list: () => {
      lists.current += 1
      return () => {
        // One task later, the list gave the focus back to the control, or the focus is on a different control.
        setTimeout(() => {
          lists.current -= 1
          const field = root.current
          if (lists.current > 0 || !inside.current || !field) return
          if (left.current) {
            end(left.current)
            return
          }
          // The element with the focus went away with the list, and there is no event for that: the field makes the event.
          const { activeElement: now, body } = field.ownerDocument
          if (!field.contains(now)) field.dispatchEvent(new globalThis.FocusEvent('focusout', { bubbles: true, relatedTarget: now === body ? null : now }))
        })
      }
    },
  }
}

export interface GroupFocus {
  /** The name of the part that had the focus last. */
  last: RefObject<string | null>
  /** The two handlers of a part. */
  of: (part: string) => Pick<FieldFocus, 'onFocus' | 'onBlur'>
}

/**
 * The focus of a group of fields, for example an address. Each part of the group has a name, and it tells its focus and its
 * blur here. The app gets one call when the focus comes into the group, and one call when it goes out.
 */
export function useGroupFocus({ onFocus, onBlur }: Pick<ComboboxControlProps, 'onFocus' | 'onBlur'>): GroupFocus {
  const inside = useRef(false)
  const last = useRef<string | null>(null)
  const left = useRef<FocusEvent<HTMLElement> | null>(null)
  const latest = useRef(onBlur)
  useLayoutEffect(() => {
    latest.current = onBlur
  })
  return {
    last,
    of: (part) => ({
      onFocus: (event) => {
        last.current = part
        left.current = null
        if (inside.current) return
        inside.current = true
        onFocus?.(event)
      },
      onBlur: (event) => {
        // A part with a list tells its blur after the list is closed. The focus can be in a different part before that.
        if (last.current !== part) return
        left.current = event
        // One task later, the focus is in a different part of the group, or it went out of the group.
        setTimeout(() => {
          if (left.current !== event) return
          left.current = null
          inside.current = false
          latest.current?.(event)
        })
      },
    }),
  }
}

/** A part of the list with no content. It tells the field that the list is in the document. */
export function FieldList({ focus }: { focus: FieldFocus }) {
  const latest = useRef(focus)
  useLayoutEffect(() => latest.current.list(), [])
  return null
}

/**
 * The state of the list of a field. A disabled field does not open its list, and it closes a list that is open
 * (combobox/disabled). onChange runs before each change of the state.
 */
export function useOpenList(disabled: boolean | undefined, onChange: (open: boolean) => void): [open: boolean, toggle: (next: boolean) => void] {
  const [open, setOpen] = useState(false)
  const toggle = (next: boolean) => {
    if (next === open || (next && disabled)) return
    onChange(next)
    setOpen(next)
  }
  useEffect(() => {
    if (disabled) toggle(false)
  }, [disabled])
  return [open, toggle]
}

/**
 * A value of the app that is an array or an object. An app can give a new one at each render: with the same content, the
 * result is the first one. Thus a new render of the app is not a change of the value.
 */
export function useSame<T>(value: T): T {
  const content = JSON.stringify(value)
  return useMemo(() => value, [content])
}

/**
 * Moves the content of a box that scrolls, if its item is out of view. Then the item is at the center. Only the content of the
 * box moves: scrollIntoView also moves the page, and a sheet that opens.
 */
export function showItem(box: HTMLElement | null | undefined, item: Element | null | undefined): void {
  if (!box || !item) return
  const [view, place] = [box.getBoundingClientRect(), item.getBoundingClientRect()]
  if (place.top < view.top || place.bottom > view.bottom) box.scrollTop += (place.top + place.bottom - view.top - view.bottom) / 2
  if (place.left < view.left || place.right > view.right) box.scrollLeft += (place.left + place.right - view.left - view.right) / 2
}

/** A key event of a part of Base UI. */
export type ComboboxKeyEvent<Control = HTMLInputElement> = KeyboardEvent<Control> & { preventBaseUIHandler: () => void }

/**
 * Enter in the input of an open list (combobox/enter). After an error, it tries again. With no active option, and while the
 * options are the results of the last query, it does nothing: it selects no option, and it does not send the form. The
 * result tells that the key is complete.
 */
export function holdEnter(event: ComboboxKeyEvent, open: boolean, content: ComboboxContent): boolean {
  if (event.key !== 'Enter' || !open || event.nativeEvent.isComposing) return false
  if (!content.failed && !content.stale && event.currentTarget.hasAttribute('aria-activedescendant')) return false
  event.preventBaseUIHandler()
  event.preventDefault()
  if (content.failed) content.retry()
  return true
}
