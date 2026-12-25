// The state of the date picker (contract: ir/contracts/date-picker.json): the date, its limits, and the text of an error.
// The field with the calendar and the field with the picker of the system use it.
import { useMemo, useState } from 'react'
import type { DatePickerProps } from './date-picker'
import { type CalendarMessages, calendarMessages } from './date-picker.calendar'
import { type DateLimits, isDate, isPermitted } from './date-picker.iso'
import { type DateFormats, dateFormats, type DateLetters, type Weekday } from './date-picker.locale'

/** The texts of the date picker. Each one has a default in English. */
export interface DatePickerMessages extends CalendarMessages {
  /** The name of the button that opens the calendar. The default is "Open the calendar". */
  open: string
  /** The letters of the date sequence: DD, MM, and YYYY. */
  letters: DateLetters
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

export interface DatePickerState {
  formats: DateFormats
  messages: DatePickerMessages
  limits: DateLimits
  /** The date in ISO 8601, or null. */
  selected: string | null
  /** Sets the date. It tells if the date changes. */
  commit: (next: string | null) => boolean
  /** The cause that a date in ISO 8601 is not permitted, or undefined. null is a text that is not a date. */
  problem: (iso: string | null) => string | undefined
  /** The sequence of a typed date. */
  placeholder: string
}

/** The formats of a locale. The locale can be a new array or a new object at each render. */
export function useDateFormats(locale: Intl.LocalesArgument | undefined, calendar: string | undefined, firstDay: Weekday | undefined): DateFormats {
  // The key is the text of the locale. Thus a new array with the same locales makes no new formatters.
  const key = locale === undefined ? undefined : String(locale)
  return useMemo(() => dateFormats(locale, calendar, firstDay), [key, calendar, firstDay])
}

export function useDatePicker(props: DatePickerProps): DatePickerState {
  const { value, defaultValue, onValueChange, min, max, isDateUnavailable } = props
  const formats = useDateFormats(props.locale, props.calendar, props.firstDay)
  const messages = { ...defaults, ...props.messages }
  const [own, setOwn] = useState(defaultValue ?? null)
  const given = value === undefined ? own : value
  // A text that is not a date in ISO 8601 is no value.
  const selected = isDate(given) ? given : null
  const limits = { min, max, isDateUnavailable }
  const sequence = formats.pattern(messages.letters)
  return {
    formats,
    messages,
    limits,
    selected,
    commit: (next) => {
      if (next === selected) return false
      setOwn(next)
      onValueChange?.(next)
      return true
    },
    problem: (iso) => {
      if (iso === null) return messages.notDate(sequence)
      if (min && iso < min) return messages.tooEarly(formats.date(min))
      if (max && iso > max) return messages.tooLate(formats.date(max))
      return isPermitted(iso, limits) ? undefined : messages.notAvailable
    },
    placeholder: props.placeholder ?? sequence,
  }
}
