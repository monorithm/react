// The control of a field: the element that takes the focus. It is the input, or the button that opens the list. Each field
// with the frame of the combobox (combobox.field.tsx) has these properties, and gives them to its control.
import { type FocusEvent, type KeyboardEvent, type Ref, type RefObject, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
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

/** The portal of an element: a list, a sheet, or a dialog. null: the element is in the page. */
const portalOf = (element: EventTarget | null | undefined) => (element as Element | null | undefined)?.closest?.('[data-base-ui-portal]') ?? null

/** The element with the focus. An app can render the field in a shadow root: the active element of the document is then its host. */
const activeOf = (element: Element): Element | null => (element.getRootNode() as Partial<DocumentOrShadowRoot>).activeElement ?? element.ownerDocument.activeElement

export interface FieldFocus {
  /** The root of the field. It is always in the document, thus it also finds the form for a reset. */
  root: RefObject<HTMLDivElement | null>
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: (event: FocusEvent<HTMLElement>) => void
  /** Tells that the list is in the document. Call the result when it goes away. */
  list: () => () => void
  /**
   * Gives the focus of a list back to the field, when the list starts to close (combobox/field-focus). The list is in the
   * document until it faded out. A key in that time is for the field: with the focus in the list, Tab goes to the body.
   * With no element, the part of the field that had the focus gets it.
   */
  back: (to?: HTMLElement | null) => void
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
  // The part of the field that had the focus last, for example the button that opens the list, and the portal of the list.
  const own = useRef<HTMLElement | null>(null)
  const portal = useRef<Element | null>(null)
  /** The place of the focus. null: no element has it. */
  const place = (): 'field' | 'list' | 'other' | null => {
    const field = root.current
    const now = field && activeOf(field)
    if (!field || !now || now === field.ownerDocument.body) return null
    // At Tab in the list, the focus goes through a hidden element of Base UI. It is in the field, and it goes away with the list.
    if (field.contains(now)) return now.hasAttribute('data-base-ui-focus-guard') ? 'list' : 'field'
    return portal.current !== null && portalOf(now) === portal.current ? 'list' : 'other'
  }
  // The user can give the focus to the field before the page runs. There is no event for it, but the blur comes. When only a
  // part of the page waited, React sends the event after this.
  const early = useRef<EventTarget | null>(null)
  useEffect(() => {
    const now = root.current && activeOf(root.current)
    if (inside.current || place() !== 'field') return
    own.current = now as HTMLElement
    early.current = now as HTMLElement
    inside.current = true
    setFocused(true)
  }, [])
  const told = useRef<Event | null>(null)
  const end = (event: FocusEvent<HTMLElement>) => {
    told.current = event.nativeEvent
    left.current = null
    inside.current = false
    // When the user goes to a different window, the control stays the active element of its document.
    setFocused(root.current !== null && root.current.contains(activeOf(root.current)))
    latest.current?.(event)
  }
  /** Ends the focus with the last event. With no event, the field makes one. */
  const leave = (next: Element | null) => {
    if (left.current) end(left.current)
    else root.current?.dispatchEvent(new globalThis.FocusEvent('focusout', { bubbles: true, relatedTarget: next }))
  }
  /** A list is in a portal. A control that is in the same portal as the field, or in the page with it, is not in the list. */
  const isBeside = (element: Element) => !root.current?.contains(element) && portalOf(element) === portalOf(root.current)
  // The focus can go out of a list in two steps, for example at a press on the label of a different field: first no element has
  // it. This listener runs before React: the app gets the blur before the focus of the next field.
  useEffect(() => {
    const page = root.current?.ownerDocument
    const enter = (event: globalThis.FocusEvent) => {
      // For an element in a shadow root, the target of the event is the host.
      const target = event.composedPath()[0]
      if (inside.current && target instanceof Element && isBeside(target) && !target.hasAttribute('data-base-ui-focus-guard')) leave(target)
    }
    page?.addEventListener('focusin', enter, true)
    return () => page?.removeEventListener('focusin', enter, true)
  }, [])
  return {
    root,
    off: disabled && !focused,
    held: disabled && focused,
    onFocus: (event) => {
      if (root.current?.contains(event.target)) own.current = event.target
      else portal.current = portalOf(event.target)
      // A handler can move the focus again before this one: at Tab in the list, Base UI moves it out of the field.
      if (place() === 'other') return
      left.current = null
      const late = early.current === event.target
      early.current = null
      if (inside.current && !late) return
      inside.current = true
      setFocused(true)
      onFocus?.(event)
    },
    onBlur: (event) => {
      const next = event.relatedTarget
      // React can send an event of a portal two times. In its handler, the app can give the focus back to the field between them.
      if (!inside.current || told.current === event.nativeEvent || (next !== null && root.current?.contains(next))) return
      // The app gets the blur before the focus of the next field.
      if (lists.current > 0 && (next === null || !isBeside(next))) left.current = event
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
          // The element with the focus went away with the list, and there is no event for that. For example, the device changed,
          // and the field has no calendar now. The control gets the focus.
          if (!left.current && place() === null) control.current?.focus({ preventScroll: true })
          if (left.current || place() !== 'field') leave(null)
        })
      }
    },
    back: (to) => {
      // The user can press on the page or go to a different control, and that closes the list. While the focus moves, no element
      // has it: a call of focus() then takes it from the control of the user.
      if (place() !== 'list') return
      const part = to ?? (own.current?.isConnected ? own.current : control.current)
      part?.focus({ preventScroll: true })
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
        // A part with a list tells its blur after the list is closed. The focus can be in a different part before that. With no
        // part, the group had the focus before the page ran.
        if (last.current !== null && last.current !== part) return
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

export interface OpenListOptions {
  /** A disabled field does not open its list, and it closes a list that is open (combobox/disabled). */
  disabled?: boolean
  focus: FieldFocus
  /** Runs before each change of the state. */
  onChange: (open: boolean) => void
  /** The part of the field that gets the focus when the list closes. With no part, the one that had the focus gets it. */
  backTo?: () => HTMLElement | null
}

/** The state of the list of a field. When the list starts to close, the field has the focus again. */
export function useOpenList({ disabled, focus, onChange, backTo }: OpenListOptions): [open: boolean, toggle: (next: boolean) => void] {
  const [open, setOpen] = useState(false)
  const toggle = (next: boolean) => {
    if (next === open || (next && disabled)) return
    onChange(next)
    setOpen(next)
  }
  useEffect(() => {
    if (disabled) toggle(false)
  }, [disabled])
  useLayoutEffect(() => {
    if (!open) focus.back(backTo?.())
  }, [open])
  return [open, toggle]
}

/**
 * The property autoHighlight of Base UI. The first result is active, also when the list opens with a text: a key on the closed
 * field, or a text from before the page ran. The types of Base UI have "always" only for its Autocomplete, but its Combobox
 * has the same root. With no text, the selected option is active and not the first one.
 */
export const firstResult = (query: string): boolean => (query.trim() === '' ? true : ('always' as unknown as boolean))

/** The element is the active element of its document. */
export const hasFocus = (element: Element): boolean => activeOf(element) === element

/**
 * Before the page runs, the user or the browser can write a text in the HTML of the server. React keeps this text only until
 * the next render, thus the field reads it as a text of the user (combobox/early-text).
 *
 * - text: the text of the input in the HTML of the server.
 */
export function useEarlyText(control: RefObject<HTMLElement | null>, text: string, change: (input: HTMLInputElement) => void): void {
  const known = useRef(false)
  const read = useEffectEvent(() => {
    const input = control.current
    if (!known.current && input instanceof HTMLInputElement && input.value !== text) change(input)
    known.current = true
  })
  // The effects of the field that set its first text run before this one.
  useEffect(() => read(), [])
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
 * The character of a key on the button of a closed list, or undefined for the other keys. Base UI selects an option with such
 * a key, and the user does not see it. The field opens its list, and the search starts with the character.
 */
export function typedCharacter(event: ComboboxKeyEvent<HTMLButtonElement>): string | undefined {
  if (event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey) return undefined
  event.preventBaseUIHandler()
  event.preventDefault()
  return event.key
}

/**
 * The key belongs to an input method: it selects, confirms, or removes characters that are not complete. Safari sends the
 * last key after the end of the composition, with the code 229. There, Enter also does not send the form.
 */
export function composes(event: KeyboardEvent): boolean {
  if (event.nativeEvent.isComposing) return true
  if (event.keyCode !== 229) return false
  if (event.key === 'Enter') event.preventDefault()
  return true
}

/**
 * Enter in the input of an open list (combobox/enter). After an error, it tries again. With no active option, and while the
 * options are the results of the last query, it does nothing: it selects no option, and it does not send the form. The
 * result tells that the key is complete.
 */
export function holdEnter(event: ComboboxKeyEvent, open: boolean, content: ComboboxContent): boolean {
  if (event.key !== 'Enter') return false
  if (composes(event)) {
    event.preventBaseUIHandler()
    return true
  }
  if (!open) return false
  if (!content.failed && !content.stale && event.currentTarget.hasAttribute('aria-activedescendant')) return false
  event.preventBaseUIHandler()
  event.preventDefault()
  if (content.failed) content.retry()
  return true
}
