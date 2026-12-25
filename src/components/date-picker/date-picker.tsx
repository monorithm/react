// The Date picker of the language (contract: ir/contracts/date-picker.json): a field for one date. The user types the date
// or selects it in the calendar. The value is a date in ISO 8601, and Intl gives each name, digit, and sequence. On a
// phone and on a tablet, the field opens the date picker of the system (date-picker.native.tsx).
import { Field } from '@base-ui/react/field'
import { Popover as Base } from '@base-ui/react/popover'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCalendar, IconChevron } from '@monorithm/react/icons'
import { dataOf, useFieldFocus, useOpenList } from '../combobox/combobox.control'
import { useTextError } from '../combobox/combobox.error'
import { type ComboboxFieldProps, ComboboxFrame } from '../combobox/combobox.field'
import { axesOf, NO_AXES } from '../combobox/combobox.popup'
import { useSystemPicker } from '../select/select.native'
import { Calendar, viewOf } from './date-picker.calendar'
import { clampDay, currentDay } from './date-picker.iso'
import type { DatePickerWeekday } from './date-picker.locale'
import { DatePickerNative } from './date-picker.native'
import { CalendarPopup } from './date-picker.popup'
import { type DatePickerMessages, useDatePicker } from './date-picker.state'
import { calendarPadding, datePickerBox, datePickerButton, datePickerIcon, datePickerInput, datePickerVars } from './date-picker.variants'

export interface DatePickerProps extends ComboboxFieldProps {
  /** The date in ISO 8601: "2026-10-27". null is no date (date-picker/value). */
  value?: string | null
  /** The first date. A reset of the form brings it back (date-picker/reset). */
  defaultValue?: string | null
  /** Called at the change of the date. null: the field is empty, or its text is not a permitted date. A reset has no moment. */
  onValueChange?: (value: string | null) => void
  /** The first permitted day, in ISO 8601 (date-picker/limits). */
  min?: string
  /** The last permitted day, in ISO 8601 (date-picker/limits). */
  max?: string
  /** Tells that a day is not available, for example a day with no delivery (date-picker/limits). */
  isDateUnavailable?: (date: string) => boolean
  /** The locale of the names, the digits, and the sequence. The default is the locale of the runtime (date-picker/locale). */
  locale?: Intl.LocalesArgument
  /** The calendar of Intl, for example "persian". The default is the Gregorian calendar (date-picker/other-calendar). */
  calendar?: string
  /** The first day of the week: 1 is Monday, and 7 is Sunday. The default is the first day of the locale. */
  firstDay?: DatePickerWeekday
  /** The current day in ISO 8601. The default is the day on the clock of the user. */
  today?: string
  /** The text of an empty field. The default is the date sequence of the locale: DD/MM/YYYY (date-picker/format). */
  placeholder?: string
  /** The autofill value, for example "bday". The default is "off" (date-picker/autofill). */
  autoComplete?: string
  /**
   * true: a native input that opens the date picker of the system. false: the calendar of the language. With no value, the
   * field uses the native input on a phone and on a tablet: a device with touch as the primary input and no hover
   * (date-picker/system-picker).
   */
  native?: boolean
  messages?: Partial<DatePickerMessages>
}

export function DatePicker({ native, ...props }: DatePickerProps) {
  const system = useSystemPicker()
  return (native ?? system) ? <DatePickerNative {...props} /> : <DatePickerField {...props} />
}

function DatePickerField(props: DatePickerProps) {
  const { disabled, name, form } = props
  const emit = useMoment('date-picker')
  const labelId = useId()
  const triggerId = useId()
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLElement>(null)
  const setInput = useControlRef(input, props.ref)
  const focus = useFieldFocus({ ...props, control: input })
  const { formats, messages, limits, selected, commit, problem, placeholder } = useDatePicker(props, focus.root, () => {
    setText(null)
    textError.clear()
  })

  // The typed text. null: the field shows the date with the month as a word (date-picker/format).
  const [text, setText] = useState<string | null>(null)
  const typed = (value: string) => {
    const iso = formats.parse(value)
    return value.trim() !== '' && problem(iso) === undefined ? iso : null
  }
  // A new date from the app replaces the typed text. The date of the typed text is not a new date.
  const [seen, setSeen] = useState(selected)
  if (seen !== selected) {
    setSeen(selected)
    if (text !== null && typed(text) !== selected) setText(null)
  }
  // date-picker/not-permitted: the text has no date. The error shows after the user moves away, and when the form sends.
  const wrong = !disabled && text !== null && text.trim() !== '' && typed(text) === null
  const textError = useTextError({ root: focus.root, input, wrong, form })
  // The error of the app is about the date that it got. It is not about a text with no date.
  const error = disabled ? undefined : textError.shown ? problem(formats.parse(text ?? '')) : wrong ? undefined : props.error
  /** The user ends the typing: a date shows with the month as a word, and a wrong text stays with its error. */
  const settle = () => {
    // A text that is not a date stays while the field is disabled.
    if (disabled) return
    if (wrong) textError.examine()
    else setText(null)
  }

  const [axes, setAxes] = useState(NO_AXES)
  const [today, setToday] = useState('')
  const [view, setView] = useState('')
  const [open, change] = useOpenList(disabled, (next) => {
    if (next) {
      const now = props.today ?? currentDay()
      setAxes(axesOf(box.current, input.current))
      setToday(now)
      setView(viewOf(formats, selected ?? clampDay(now, limits), 1))
    }
    // date-picker/moment: open at the first frame of the entrance, close at the first frame of the exit.
    emit(next ? 'open' : 'close')
  })
  const select = (day: string) => {
    emit('select')
    commit(day)
    setText(null)
    textError.clear()
    change(false)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') settle()
    // date-picker/escape: the down arrow opens the calendar.
    if (event.key !== 'ArrowDown') return
    event.preventDefault()
    change(true)
  }

  return (
    <ComboboxFrame {...props} mono="date-picker" vars={datePickerVars} labelId={labelId} focus={focus} error={error}>
      <div
        ref={box}
        data-part="box"
        data-disabled={disabled ? '' : undefined}
        data-invalid={error ? '' : undefined}
        className={datePickerBox}
        // A press on the icon or on the padding gives the focus to the input.
        onMouseDown={(event) => {
          if (event.target !== event.currentTarget || disabled) return
          event.preventDefault()
          input.current?.focus()
        }}
      >
        <span aria-hidden="true" data-part="icon" className={datePickerIcon}>
          <IconCalendar />
        </span>
        <Field.Control
          {...dataOf(props)}
          ref={setInput}
          type="text"
          id={props.id}
          data-part="input"
          readOnly={focus.held}
          aria-disabled={focus.held || undefined}
          aria-describedby={props['aria-describedby']}
          aria-required={props.required || undefined}
          autoComplete={props.autoComplete ?? 'off'}
          placeholder={placeholder}
          lang={formats.lang}
          dir={formats.dir}
          value={text ?? (selected ? formats.date(selected) : '')}
          onChange={(event) => {
            const next = event.currentTarget.value
            setText(next)
            textError.clear()
            // date-picker/value: the date is always the date of the text. A text that is not a date gives no date.
            commit(typed(next))
          }}
          onBlur={settle}
          onKeyDown={onKeyDown}
          className={datePickerInput}
        />
        <Base.Root open={open} onOpenChange={change} triggerId={triggerId}>
          <Base.Trigger id={triggerId} disabled={focus.off} aria-disabled={focus.held || undefined} data-part="open" aria-label={messages.open} className={datePickerButton}>
            <IconChevron />
          </Base.Trigger>
          <CalendarPopup axes={axes} focus={focus} anchor={box} labelledBy={labelId}>
            <Calendar
              formats={formats}
              dir={props.locale === undefined ? axes.dir : formats.dir}
              start={selected}
              end={selected}
              today={today}
              limits={limits}
              view={view}
              onViewChange={setView}
              onSelect={select}
              messages={messages}
              className={calendarPadding}
            />
          </CalendarPopup>
        </Base.Root>
      </div>
      {name ? <input type="hidden" name={name} form={form} value={selected ?? ''} disabled={disabled} /> : null}
    </ComboboxFrame>
  )
}
