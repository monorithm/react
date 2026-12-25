// The value of a field that the app controls or that the field keeps, with its first value for the reset of the form.
import { type RefObject, useState } from 'react'
import { useFormReset } from './use-form-reset'

export interface FieldValueOptions<T> {
  /** The value from the app. With no value, the field keeps its own value. */
  value: T | undefined
  /** The value at the start and after a reset of the form. */
  defaultValue: T | undefined
  /** The value of a field with no value and no defaultValue. */
  empty: T
  /** Called at the change of the value, also at a reset that changes it. */
  onChange?: (value: T) => void
  /** The property form of the field, for a field that is outside its form. */
  form?: string
  /** Called at each reset of the form, before the value changes. */
  onReset?: () => void
  /** false: a reset does not change the value, because the value comes from other fields. The default is true. */
  resets?: boolean
}

/**
 * The value of a field and the function that changes it. At a reset of the form, the value goes back to defaultValue. If the
 * app gives no defaultValue, it goes back to the value of the first render. If the app changes the value in its own handler
 * of the reset, that value stays, and the next reset without a change of the app goes back to it. The function set tells
 * the app.
 *
 * ref: an element of the field that is always in the document (see useFormReset).
 */
export function useFieldValue<T>(ref: RefObject<Element | null>, options: FieldValueOptions<T>): [value: T, set: (next: T) => void] {
  const { value, defaultValue, empty, onChange, form, onReset, resets = true } = options
  // null is a value: a field with no selection. Thus only undefined tells that the app gives nothing.
  const [first, setFirst] = useState(defaultValue !== undefined ? defaultValue : value !== undefined ? value : empty)
  const [inner, setInner] = useState(first)
  const current = value !== undefined ? value : inner
  const set = (next: T) => {
    setInner(next)
    onChange?.(next)
  }
  useFormReset(
    ref,
    (setByApp) => {
      onReset?.()
      const start = defaultValue !== undefined ? defaultValue : first
      if (setByApp) setFirst(current)
      else if (resets && start !== current) set(start)
    },
    form,
    // Only the app can change a value that it gives. The other changes come from the field.
    value === undefined ? undefined : () => current,
  )
  return [current, set]
}
