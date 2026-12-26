// The Date picker of the language (contract: ir/contracts/date-picker.json): a field for one date. The user types the date
// or selects it in the calendar. The value is a date in ISO 8601, and Intl gives each name, digit, and sequence. On a
// phone and on a tablet, the field opens the date picker of the system (date-picker.native.tsx).
import { Field } from '@base-ui/react/field'
import { Popover as Base } from '@base-ui/react/popover'
import { type ComponentProps, useId, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { IconCalendar, IconChevron } from '@monorithm/react/icons'
import { composes, dataOf, hasFocus, useEarlyText, useFieldFocus, useOpenList } from '../combobox/combobox.control'
import { useTextError } from '../combobox/combobox.error'
import { type ComboboxFieldProps, ComboboxFrame } from '../combobox/combobox.field'
import { axesOf, NO_AXES } from '../combobox/combobox.popup'
import { useOwnAttributes } from '../combobox/combobox.text'
import { useSystemPicker } from '../select/select.native'
import { Tooltip } from '../tooltip/tooltip'
import { Calendar, viewOf } from './date-picker.calendar'
import { clampDay, currentDay, dayOf, isWhole } from './date-picker.iso'
import type { DatePickerWeekday } from './date-picker.locale'
import { SystemMarks, useSystemInput } from './date-picker.native'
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
  /**
   * The first permitted day, in ISO 8601 (date-picker/limits). When it moves past the date, for example with the first day of a
   * stay, the form does not send, and the field shows the error (date-picker/value).
   */
  min?: string
  /** The last permitted day, in ISO 8601 (date-picker/limits). It stops the form as `min` does. */
  max?: string
  /**
   * Tells that a day is not available, for example a day with no delivery (date-picker/limits). It stops the form only for a date
   * that the user selected: a saved date stays, also when the app gets the list of the days later (date-picker/value).
   */
  isDateUnavailable?: (date: string) => boolean
  /**
   * The locale of the names, the digits, and the sequence (date-picker/locale). The default is the locale of the runtime.
   * Always give it when a server renders the page: the locale of the server can be different.
   */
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

export function DatePicker(props: DatePickerProps) {
  const { disabled, name, form } = props
  // The device can change while the field is in the page: a tablet gets a mouse. One component has the two inputs, thus the
  // date, the text, and the focus stay (date-picker/system-picker).
  const system = useSystemPicker()
  const native = props.native ?? system
  const emit = useMoment('date-picker')
  const labelId = useId()
  const triggerId = useId()
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLElement>(null)
  const setInput = useControlRef(input, props.ref)
  const focus = useFieldFocus({ ...props, control: input })
  const state = useDatePicker(props, focus.root)
  const { formats, messages, limits, selected, typed, wrong } = state
  // date-picker/system-picker: when the device changes, a full date stays. The new input cannot show a different text: with
  // that text, an empty field stops the form.
  const [device, setDevice] = useState(native)
  if (device !== native) {
    setDevice(native)
    if (typed && !isWhole(typed.iso)) state.settle()
  }
  // date-picker/not-permitted: the error shows after the user moves away, and when the form sends. A date from the picker of
  // the system is complete: its error shows immediately.
  // The error of the app is about the date that it got. It is not about a text with no date.
  const textError = useTextError({ root: focus.root, input, wrong, error: typed && wrong ? undefined : props.error, form })
  const shows = textError.shown || (native && isWhole(typed?.iso))
  const own = wrong && shows ? state.problem(typed ? typed.iso : selected) : undefined
  // date-picker/error: the border of the box waits for the end of the press, as the text of the error.
  const error = useSteady(disabled ? undefined : textError.given || own)
  /** The user ends the typing: a date shows with the month as a word, and a wrong text stays with its error. */
  const settle = () => {
    // A text that is not a date stays while the field is disabled, for example while the app saves the date.
    if (disabled) return textError.rest()
    textError.examine()
    if (!wrong) state.settle()
  }

  const [axes, setAxes] = useState(NO_AXES)
  const [today, setToday] = useState('')
  const [view, setView] = useState('')
  const [open, change] = useOpenList({
    disabled: disabled || native,
    focus,
    onChange: (next) => {
      if (next) {
        const now = dayOf(props.today) ?? currentDay()
        setAxes(axesOf(box.current, input.current))
        setToday(now)
        setView(viewOf(formats, selected ?? clampDay(now, limits), 1))
      }
      // date-picker/moment: open at the first frame of the entrance, close at the first frame of the exit.
      emit(next ? 'open' : 'close')
    },
  })
  const select = (day: string) => {
    emit('select')
    state.select(day)
    textError.clear()
    change(false)
  }
  const systemInput = useSystemInput(props, state, input, focus, textError)
  const shown = selected ? formats.date(selected) : ''
  useEarlyText(input, native ? (selected ?? '') : shown, (early) => {
    const iso = native ? early.value || null : formats.parse(early.value)
    const complete = iso === null ? native : state.problem(iso) === undefined
    // While the user types, the text stays as the user typed it.
    if (complete && (native || !hasFocus(early))) state.select(iso)
    else state.write(native && isWhole(iso) ? formats.date(iso) : early.value, iso)
  })
  // The date picker of the system uses the language of the device.
  useOwnAttributes(input, native ? {} : { lang: formats.lang, dir: formats.dir, placeholder: state.placeholder })
  const textInput: ComponentProps<typeof Field.Control> = {
    type: 'text',
    placeholder: state.placeholder,
    lang: formats.lang,
    dir: formats.dir,
    value: typed ? (typed.text ?? '') : shown,
    onChange: (event) => {
      const text = event.currentTarget.value
      textError.edit()
      textError.clear()
      // date-picker/value: the date is always the date of the text. A text that is not a date gives no date.
      state.write(text, formats.parse(text))
    },
    onBlur: settle,
    onKeyDown: (event) => {
      // In an input method, Enter and the arrows select the characters.
      if (composes(event)) return
      if (event.key === 'Enter') settle()
      // date-picker/escape: the down arrow opens the calendar.
      if (event.key !== 'ArrowDown') return
      event.preventDefault()
      change(true)
    },
    className: datePickerInput,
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
          if (event.target !== event.currentTarget || disabled || native) return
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
          id={props.id}
          data-part="input"
          readOnly={focus.held}
          aria-disabled={focus.held || undefined}
          aria-describedby={props['aria-describedby']}
          aria-required={props.required || undefined}
          autoComplete={props.autoComplete ?? 'off'}
          {...(native ? systemInput : textInput)}
        />
        {native ? (
          <SystemMarks placeholder={typed || selected ? undefined : state.placeholder} />
        ) : (
          <Base.Root open={open} onOpenChange={change} triggerId={triggerId}>
            <Tooltip label={messages.open}>
              <Base.Trigger id={triggerId} disabled={focus.off} aria-disabled={focus.held || undefined} data-part="open" aria-label={messages.open} className={datePickerButton}>
                <IconChevron />
              </Base.Trigger>
            </Tooltip>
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
        )}
      </div>
      {/* The native input sends its date, but not a wrong one. */}
      {name && (!native || wrong) ? <input type="hidden" name={name} form={form} value={selected ?? ''} disabled={disabled} /> : null}
    </ComboboxFrame>
  )
}
