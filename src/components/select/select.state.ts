// The state of the Select that the list mode and the native mode share (contract: ir/contracts/select.json): the value, the
// control, the reset of the form, and the focus of the field. The state is above the two modes. Thus the value and the
// focus stay when the device changes, for example when the user connects a mouse (select/surfaces).
import { type FocusEvent, type Ref, type RefCallback, type RefObject, useLayoutEffect, useRef } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import type { Moment } from '@monorithm/react/lib/moments'
import type { SelectOption } from './select.option'

interface Options {
  options: readonly SelectOption[]
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  form?: string
  ref?: Ref<HTMLElement>
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  emit: (moment: Moment) => void
}

/** What the two modes get from the Select. */
export interface SelectState {
  value: string | null
  /** A selection of the user, or an autofill of the browser. */
  change: (next: string | null) => void
  /** The control: the trigger of the list, or the native select. */
  control: RefObject<HTMLElement | null>
  setControl: RefCallback<HTMLElement>
  focus: SelectFocus
}

/** The focus of the field. The trigger and the list are one field (select/field-focus). */
export interface SelectFocus {
  enter: (event: FocusEvent<HTMLElement>) => void
  leave: (event: FocusEvent<HTMLElement>) => void
  /** The list, while it is in the document. */
  popup: RefObject<HTMLDivElement | null>
  /** Tells that the list opens. */
  opened: () => void
  /** Tells that the list is out of view. */
  closed: () => void
}

export function useSelectState({ options, value: valueProp, defaultValue, onValueChange, form, ref, onFocus, onBlur, emit }: Options): SelectState {
  const control = useRef<HTMLElement>(null)
  // select/reset: the reset is not a selection of the user, thus it emits no moment.
  const [value, set] = useFieldValue<string | null>(control, { value: valueProp, defaultValue, empty: null, onChange: onValueChange, form })
  return {
    value,
    change: (next) => {
      // select/disabled-option: an autofill of the browser also cannot select a disabled option.
      if (next === value || options.find((option) => option.value === next)?.disabled) return
      // select/moment: select comes at the change of the value, before close.
      emit('select')
      set(next)
    },
    control,
    setControl: useControlRef(control, ref),
    focus: useSelectFocus(control, onFocus, onBlur),
  }
}

type FocusHandler = ((event: FocusEvent<HTMLElement>) => void) | undefined

function useSelectFocus(control: RefObject<HTMLElement | null>, onFocus: FocusHandler, onBlur: FocusHandler): SelectFocus {
  const popup = useRef<HTMLDivElement>(null)
  const inside = useRef(false)
  const listShows = useRef(false)
  // The event of a focus that left the open list. The list can give the focus back to the trigger when it closes.
  const left = useRef<FocusEvent<HTMLElement> | null>(null)
  const latest = useRef(onBlur)
  useLayoutEffect(() => {
    latest.current = onBlur
  })
  const has = (element: Element | null) => Boolean(control.current?.contains(element) || popup.current?.contains(element))
  const end = (event: FocusEvent<HTMLElement>) => {
    left.current = null
    inside.current = false
    latest.current?.(event)
  }
  return {
    popup,
    enter: (event) => {
      left.current = null
      if (inside.current) return
      inside.current = true
      onFocus?.(event)
    },
    leave: (event) => {
      if (has(event.relatedTarget as Element | null)) return
      if (listShows.current) left.current = event
      else end(event)
    },
    opened: () => {
      listShows.current = true
    },
    closed: () => {
      listShows.current = false
      // One task later, the list gave the focus back to the trigger, or the focus is on a different control.
      setTimeout(() => {
        if (left.current && !listShows.current && !has(control.current?.ownerDocument.activeElement ?? null)) end(left.current)
        left.current = null
      })
    },
  }
}
