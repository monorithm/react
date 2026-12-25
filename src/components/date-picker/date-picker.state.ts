// The state of the date picker (contract: ir/contracts/date-picker.json): the date, its limits, and the text of an error.
// The field with the calendar and the field with the picker of the system use it.
import { type RefObject, useEffect, useMemo, useState } from 'react'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { withMessages } from '@monorithm/react/lib/with-messages'
import type { DatePickerProps } from './date-picker'
import { type CalendarMessages, calendarMessages } from './date-picker.calendar'
import { type DateLimits, isDate, isPermitted, isWhole } from './date-picker.iso'
import { type DateFormats, dateFormats, type DatePickerLetters, type DatePickerWeekday } from './date-picker.locale'

/** The texts of the date picker. Each one has a default in English. */
export interface DatePickerMessages extends CalendarMessages {
  /** The name of the button that opens the calendar. The default is "Open the calendar". */
  open: string
  /** The letters of the date sequence: DD, MM, and YYYY. */
  letters: DatePickerLetters
  /** The error of a text that is not a date. */
  notDate: (sequence: string) => string
  /** The error of a date before the first permitted day. */
  tooEarly: (first: string) => string
  /** The error of a date after the last permitted day. */
  tooLate: (last: string) => string
  /** The error of a day that is not available. */
  notAvailable: string
}

const defaults: DatePickerMessages = {
  ...calendarMessages,
  open: 'Open the calendar',
  letters: { day: 'DD', month: 'MM', year: 'YYYY' },
  notDate: (sequence) => `Type the date as ${sequence}`,
  tooEarly: (first) => `Select ${first} or a later date`,
  tooLate: (last) => `Select ${last} or an earlier date`,
  notAvailable: 'This date is not available. Select a different date',
}

/** The text of the user, while the field does not show its date with the month as a word (date-picker/format). */
interface TypedText {
  /** null: a part of a date in the date picker of the system. Only the browser knows it. */
  text: string | null
  /** The date of the text in ISO 8601, also when it is not permitted. null: the text is not a date. */
  iso: string | null
  /** The date that the app got for the text. */
  told: string | null
}

export interface DatePickerState {
  formats: DateFormats
  messages: DatePickerMessages
  limits: DateLimits
  /** The date in ISO 8601, or null. */
  selected: string | null
  /** The text of the user. null: the field shows its date. */
  typed: TypedText | null
  /** The field has a text, and the text gives no date or a date that is not permitted (date-picker/not-permitted). */
  wrong: boolean
  /** Sets the text of the user, and its date. null is a part of a date. The result tells if the date of the field changes. */
  write: (text: string | null, iso: string | null) => boolean
  /** Sets the date, and removes the text of the user. The result tells if the date changes. */
  select: (iso: string | null) => boolean
  /** Removes the text of the user: the field shows its date. */
  settle: () => void
  /** The cause that a date in ISO 8601 is not permitted, or undefined. null is a text that is not a date. */
  problem: (iso: string | null) => string | undefined
  /** The text of the empty input. The default is the sequence of a typed date: "DD/MM/YYYY". */
  placeholder: string
}

/** The formats of a locale. The locale can be a new array or a new object at each render. */
export function useDateFormats(locale: Intl.LocalesArgument | undefined, calendar: string | undefined, firstDay: DatePickerWeekday | undefined): DateFormats {
  // The key is the text of the locale. Thus a new array with the same locales makes no new formatters.
  const key = locale === undefined ? undefined : String(locale)
  return useMemo(() => dateFormats(locale, calendar, firstDay), [key, calendar, firstDay])
}

/** A text that is not a date in ISO 8601 is no value (date-picker/value). */
const read = (value: string | null | undefined) => (value === undefined ? undefined : isDate(value) ? value : null)

/** root: an element of the field that is always in the document. */
export function useDatePicker(props: DatePickerProps, root: RefObject<Element | null>): DatePickerState {
  const { min, max, isDateUnavailable, disabled } = props
  const formats = useDateFormats(props.locale, props.calendar, props.firstDay)
  const messages = withMessages(defaults, props.messages)
  const [typed, setTyped] = useState<TypedText | null>(null)
  const [selected, set] = useFieldValue<string | null>(root, {
    value: read(props.value),
    defaultValue: read(props.defaultValue),
    empty: null,
    onChange: props.onValueChange,
    form: props.form,
    onReset: () => setTyped(null),
  })
  const limits = { min, max, isDateUnavailable }
  const sequence = formats.pattern(messages.letters)
  const problem = (iso: string | null) => {
    if (!isWhole(iso)) return messages.notDate(sequence)
    if (min && iso < min) return messages.tooEarly(formats.date(min))
    if (max && iso > max) return messages.tooLate(formats.date(max))
    return isPermitted(iso, limits) ? undefined : messages.notAvailable
  }
  const commit = (next: string | null) => {
    if (next === selected) return false
    set(next)
    return true
  }
  const permitted = (iso: string | null) => (problem(iso) === undefined ? iso : null)
  /** The date of the text with the limits of this render. With no text, it is the date of the field. */
  const date = typed ? permitted(typed.iso) : selected

  // A new date from the app replaces the text of the user. The date of the text is not a new date.
  const [seen, setSeen] = useState(selected)
  if (seen !== selected) {
    setSeen(selected)
    if (typed && date !== selected) setTyped(null)
  }
  // date-picker/value: the date is always the date of the text. The limits can change after the user moves away, for example
  // when the user corrects the first day of a stay. Then the app gets the new date, and the field shows it.
  useEffect(() => {
    if (!typed || typed.told === date || disabled) return
    const typing = root.current?.contains(root.current.ownerDocument.activeElement)
    setTyped(typing || date === null ? { ...typed, told: date } : null)
    commit(date)
  })
  return {
    formats,
    messages,
    limits,
    selected,
    typed,
    wrong: !disabled && typed !== null && typed.text?.trim() !== '' && date === null,
    write: (text, iso) => {
      const told = permitted(iso)
      setTyped({ text, iso, told })
      return commit(told)
    },
    select: (iso) => {
      setTyped(null)
      return commit(iso)
    },
    settle: () => setTyped(null),
    problem,
    placeholder: props.placeholder ?? sequence,
  }
}
