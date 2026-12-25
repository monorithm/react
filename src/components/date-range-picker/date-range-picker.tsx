// The Date range picker of the language (contract: ir/contracts/date-range-picker.json): a field for a first day and a last
// day. The presets come first. The calendar, the formats, and the popup are the parts of the date picker. At a width of
// less than 768 px, the picker is the bottom sheet of the language.
import { Field } from '@base-ui/react/field'
import { Popover as Base } from '@base-ui/react/popover'
import { type ComponentProps, type ReactNode, type Ref, useId, useLayoutEffect, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCalendar, IconChevron } from '@monorithm/react/icons'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { BottomSheet, type BottomSheetSnap } from '../bottom-sheet'
import { Button } from '../button'
import { Chip } from '../chip'
import { dataOf, FieldList, showItem, useFieldFocus, useOpenList, useSame } from '../combobox/combobox.control'
import { type ComboboxFieldProps, ComboboxFrame } from '../combobox/combobox.field'
import { axesOf, NO_AXES, useComboboxContainer } from '../combobox/combobox.popup'
import { LocaleText } from '../combobox/combobox.text'
import { Calendar, type CalendarMessages, calendarMessages, focusDay, viewOf } from '../date-picker/date-picker.calendar'
import { clampDay, currentDay, dayOf, daysIn } from '../date-picker/date-picker.iso'
import type { DatePickerWeekday } from '../date-picker/date-picker.locale'
import { CalendarPopup } from '../date-picker/date-picker.popup'
import { useDateFormats } from '../date-picker/date-picker.state'
import {
  CUSTOM,
  type DateDraft,
  type DateRangePickerPreset,
  type DateRangePickerValue,
  defaultPresets,
  limitRange,
  NO_DAYS,
  pickDay,
  type PresetMessages,
  presetMessages,
  rangeOf,
  readRange,
  sameRange,
} from './date-range-picker.presets'
import {
  rangeActions,
  rangeCalendar,
  rangeChevron,
  rangeChips,
  rangeDates,
  rangeFooter,
  rangeIcon,
  rangeMain,
  rangePanel,
  rangePreset,
  rangePresets,
  rangeSheet,
  rangeSheetSummary,
  rangeSummary,
  rangeSummaryDates,
  rangeText,
  rangeTrigger,
  rangeVars,
} from './date-range-picker.variants'

/** The texts of the date range picker. Each one has a default in English. */
export interface DateRangePickerMessages extends CalendarMessages, PresetMessages {
  /** The name of the group of the presets. The default is "Presets". */
  presets: string
  clear: string
  apply: string
  /** The next step with no first day. The default is "Select the first day". */
  selectStart: string
  /** The next step with only a first day. The default is "Select the end day". */
  selectEnd: string
  /** The number of days, for example "7 days". The text has the digits of the locale. */
  days: (count: number, text: string) => string
  /** The name of the close button of the bottom sheet. */
  close: string
}

const defaults: DateRangePickerMessages = {
  ...calendarMessages,
  ...presetMessages,
  presets: 'Presets',
  clear: 'Clear',
  apply: 'Apply',
  selectStart: 'Select the first day',
  selectEnd: 'Select the end day',
  days: (count, text) => (count === 1 ? `${text} day` : `${text} days`),
  close: 'Close',
}

export type DateRangePickerContainer = 'popover' | 'sheet'

export interface DateRangePickerProps extends Omit<ComboboxFieldProps, 'name'> {
  /** The first day and the last day in ISO 8601. null is no range (date-range-picker/value). */
  value?: DateRangePickerValue | null
  /** The first range. A reset of the form brings it back (date-range-picker/reset). */
  defaultValue?: DateRangePickerValue | null
  /** Called at a press on Apply, when the range changes (date-range-picker/apply), and at a reset that changes the range. */
  onValueChange?: (value: DateRangePickerValue | null) => void
  /** The form sends the first day under this name. */
  startName?: string
  /** The form sends the last day under this name. */
  endName?: string
  /** The first permitted day, in ISO 8601. */
  min?: string
  /** The last permitted day, in ISO 8601. A filter for the past has the current day here. */
  max?: string
  /** The presets. The default is Today to Last month. An empty list shows only the calendar (date-range-picker/presets). */
  presets?: readonly DateRangePickerPreset[]
  /**
   * The locale of the names, the digits, and the formats. The default is the locale of the runtime. Always give it when a
   * server renders the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  /** The calendar of Intl, for example "persian". The default is the Gregorian calendar. */
  calendar?: string
  /** The first day of the week: 1 is Monday, and 7 is Sunday. The default is the first day of the locale. */
  firstDay?: DatePickerWeekday
  /** The current day in ISO 8601. The default is the day on the clock of the user. */
  today?: string
  /** The text of the trigger with no range. The default is "Select the dates". */
  placeholder?: string
  /** With no value, the bottom sheet at a width of less than 768 px, and the popover on a larger screen. */
  container?: DateRangePickerContainer
  messages?: Partial<DateRangePickerMessages>
}

export function DateRangePicker(props: DateRangePickerProps) {
  const { disabled, required, form, startName, endName } = props
  const [min, max] = [dayOf(props.min), dayOf(props.max)]
  const formats = useDateFormats(props.locale, props.calendar, props.firstDay)
  const messages = withMessages(defaults, props.messages)
  const emit = useMoment('date-range-picker')
  const labelId = useId()
  const ownId = useId()
  const id = props.id ?? ownId
  const trigger = useRef<HTMLElement>(null)
  const setTrigger = useControlRef(trigger, props.ref)
  const focus = useFieldFocus({ ...props, control: trigger })
  const panel = useRef<HTMLDivElement>(null)
  const limits = { min, max }

  const [given, setValue] = useFieldValue<DateRangePickerValue | null>(focus.root, {
    value: useSame(props.value),
    defaultValue: props.defaultValue,
    empty: null,
    // Two objects can have the same days.
    onChange: (next) => {
      if (!sameRange(readRange(next), value)) props.onValueChange?.(readRange(next))
    },
    form,
  })
  const value = readRange(given)

  const [axes, setAxes] = useState(NO_AXES)
  const [today, setToday] = useState('')
  const [view, setView] = useState('')
  const [snap, setSnap] = useState<BottomSheetSnap>('full')
  // The days in the calendar. The range of the field changes only at Apply.
  const [draft, setDraft] = useState<DateDraft>(NO_DAYS)
  const [chosen, setChosen] = useState<string | null>(null)

  /** Shows the day in the last month. A first month with no permitted day does not show. */
  const show = (day: string) => {
    const from = viewOf(formats, day, months)
    const least = min ? formats.startOfMonth(min) : from
    setView(from < least ? least : from)
  }
  const [open, change] = useOpenList({
    disabled,
    focus,
    onChange: (next) => {
      if (next) {
        const now = dayOf(props.today) ?? currentDay()
        setAxes(axesOf(trigger.current))
        setToday(now)
        setDraft(value ?? NO_DAYS)
        setChosen(null)
        setSnap('full')
        show(value?.end ?? clampDay(now, limits))
      }
      // date-range-picker/moment: the bottom sheet emits its own moments open and close.
      if (!sheet) emit(next ? 'open' : 'close')
    },
  })
  const sheet = useComboboxContainer(props.container === 'sheet' ? 'screen' : props.container, open) === 'screen'
  // date-range-picker/months: the width for two months.
  const large = useMediaQuery(media.fromDesktop)
  const months = large && !sheet ? 2 : 1

  const presets = (props.presets ?? defaultPresets(messages, formats)).map((preset) => ({
    ...preset,
    // The current day stays after the picker closes: thus the presets do not change while it fades out.
    days: today ? limitRange(readRange(preset.range(today)), limits) : null,
  }))
  const range = rangeOf(draft)
  // date-range-picker/presets: two presets can have the same days. Then the preset of the last press is on.
  const matches = draft.end === null ? [] : presets.filter(({ days }) => days !== null && sameRange(days, range))
  const custom = range !== null && (chosen === CUSTOM || matches.length === 0)
  const on = custom ? CUSTOM : (matches.find((preset) => preset.id === chosen) ?? matches[0])?.id

  /** The presets, and Custom at the end. A press on Custom keeps the days and moves the focus to the calendar. */
  const choices = presets.length
    ? [
        ...presets.map(({ id: key, label, days }) => ({
          key,
          label,
          disabled: days === null,
          press: () => {
            if (!days) return
            setChosen(key)
            setDraft(days)
            show(days.end)
          },
        })),
        {
          key: CUSTOM,
          label: messages.custom,
          disabled: false,
          press: () => {
            setChosen(CUSTOM)
            focusDay(panel.current)?.focus()
          },
        },
      ]
    : []

  const pick = (day: string) => {
    emit('select')
    setChosen(null)
    setDraft(pickDay(draft, day))
  }
  // date-range-picker/clear: an empty calendar removes the range of the field, but not a necessary range.
  const canApply = range !== null || (value !== null && !required)
  const apply = () => {
    if (!sameRange(range, value)) setValue(range)
    change(false)
  }

  // A press on the label is a press on the trigger. The press alone closes the picker, as each press outside it. Then the
  // click opens it again, and the days in the calendar are lost.
  const onOpenChange = (next: boolean, { reason, event }: Base.Root.ChangeEventDetails) => {
    const label = (event.target as Element | null)?.closest('[data-part="label"]')
    if (!next && reason === 'outside-press' && label?.id === labelId) return
    change(next)
  }

  /** The dates in the format of the locale, with the direction and the language of the locale. The class sets the line height. */
  const dates = ({ start, end }: DateRangePickerValue, className: string) => (
    <LocaleText lang={formats.lang} dir={formats.dir} className={className}>
      {formats.range(start, end)}
    </LocaleText>
  )
  const days = range ? daysIn(range.start, range.end) : 0
  const summary = (
    <p data-part="summary" aria-live="polite" aria-atomic="true" className={rangeSummary}>
      {range ? (
        <>
          {dates(range, rangeSummaryDates)} {'\u00b7'} <bdi data-part="days">{messages.days(days, formats.number(days))}</bdi>
          {draft.end === null ? `. ${messages.selectEnd}` : null}
        </>
      ) : (
        messages.selectStart
      )}
    </p>
  )
  const clear = (
    <Button variant="ghost" disabled={range === null} onClick={() => setDraft(NO_DAYS)}>
      {messages.clear}
    </Button>
  )
  const applyButton = (block: boolean) => (
    <Button variant="primary" block={block} disabled={!canApply} onClick={apply}>
      {messages.apply}
    </Button>
  )
  const calendar = (className?: string) => (
    <Calendar
      formats={formats}
      dir={props.locale === undefined ? axes.dir : formats.dir}
      months={months}
      start={draft.start}
      end={draft.end}
      today={today}
      limits={limits}
      view={view}
      onViewChange={setView}
      onSelect={pick}
      messages={messages}
      className={className}
    />
  )

  const control = (
    <RangeTrigger
      {...dataOf(props)}
      ref={setTrigger}
      id={id}
      aria-labelledby={labelId}
      aria-describedby={props['aria-describedby']}
      aria-required={required || undefined}
      aria-disabled={focus.held || undefined}
      invalid={Boolean(props.error) && !disabled}
      dim={disabled}
      disabled={focus.off}
      text={
        <span data-part="value" data-placeholder={value ? undefined : ''} className={rangeText}>
          {value ? dates(value, rangeDates) : (props.placeholder ?? 'Select the dates')}
        </span>
      }
    />
  )
  return (
    <ComboboxFrame {...props} mono="date-range-picker" vars={rangeVars} labelId={labelId} focus={focus}>
      {sheet ? (
        // date-range-picker/sheet: the full month is in view. At half of a phone screen, some weeks are below the edge.
        <BottomSheet
          layout="bottom"
          title={props.label}
          trigger={control}
          open={open}
          onOpenChange={change}
          snap={snap}
          onSnapChange={setSnap}
          closeLabel={messages.close}
          footer={applyButton(true)}
        >
          <div ref={panel} data-mono="date-range-picker" data-part="popup" className={rangeSheet}>
            <FieldList focus={focus} />
            {choices.length ? (
              <RangePresets label={messages.presets} on={on} className={rangeChips}>
                {choices.map(({ key, label, disabled: off, press }) => (
                  // The chip emits the moment select.
                  <Chip key={key} pressed={key === on} disabled={off} onPressedChange={press}>
                    {label}
                  </Chip>
                ))}
              </RangePresets>
            ) : null}
            {calendar()}
            <div className={rangeSheetSummary}>
              {summary}
              {clear}
            </div>
          </div>
        </BottomSheet>
      ) : (
        <Base.Root open={open} onOpenChange={onOpenChange} triggerId={id}>
          <Base.Trigger id={id} render={control} />
          <CalendarPopup axes={axes} focus={focus} anchor={trigger} labelledBy={labelId}>
            <div ref={panel} data-mono="date-range-picker" className={rangePanel}>
              {choices.length ? (
                <RangePresets label={messages.presets} on={on} className={rangePresets}>
                  {choices.map(({ key, label, disabled: off, press }) => (
                    <button
                      key={key}
                      type="button"
                      data-part="preset"
                      aria-pressed={key === on}
                      disabled={off}
                      onClick={() => {
                        emit('select')
                        press()
                      }}
                      className={rangePreset}
                    >
                      {label}
                    </button>
                  ))}
                </RangePresets>
              ) : null}
              <div className={rangeMain}>
                {calendar(rangeCalendar)}
                <div data-part="footer" className={rangeFooter[months]}>
                  {summary}
                  <div className={rangeActions}>
                    {clear}
                    {applyButton(false)}
                  </div>
                </div>
              </div>
            </div>
          </CalendarPopup>
        </Base.Root>
      )}
      {startName ? <input type="hidden" name={startName} form={form} value={value?.start ?? ''} disabled={disabled} /> : null}
      {endName ? <input type="hidden" name={endName} form={form} value={value?.end ?? ''} disabled={disabled} /> : null}
    </ComboboxFrame>
  )
}

interface PresetsProps {
  label: string
  /** The key of the selected preset. */
  on: string | undefined
  className: string
  children: ReactNode
}

/** The group of the presets. It scrolls, and the selected preset is always in view (date-range-picker/presets). */
function RangePresets({ label, on, className, children }: PresetsProps) {
  const group = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => showItem(group.current, group.current?.querySelector('[aria-pressed="true"]')), [on])
  return (
    <div ref={group} role="group" aria-label={label} data-part="presets" className={className}>
      {children}
    </div>
  )
}

interface TriggerProps extends Omit<ComponentProps<'button'>, 'value' | 'defaultValue' | 'ref'> {
  ref: Ref<HTMLElement>
  invalid: boolean
  /** The look of a disabled field, also while the trigger keeps the focus. */
  dim?: boolean
  text: ReactNode
}

/**
 * The trigger: a button with the look of a text field. Its role is combobox, as the trigger of a Select: the label is the
 * name, the dates are the value, and assistive technology tells that it is necessary or not valid (date-range-picker/role).
 * Base UI Field gives it the id for the label and the description: the help text or the error. Field knows inputs, thus the
 * button drops the properties that only an input has.
 */
function RangeTrigger({ invalid, dim, text, ...props }: TriggerProps) {
  return (
    <Field.Control
      {...(props as ComponentProps<typeof Field.Control>)}
      render={(control) => {
        const { value: _value, defaultValue: _defaultValue, onChange: _onChange, name: _name, ...rest } = control as ComponentProps<'input'>
        return (
          <button
            {...(rest as ComponentProps<'button'>)}
            type="button"
            role="combobox"
            data-part="trigger"
            data-invalid={invalid ? '' : undefined}
            data-disabled={dim ? '' : undefined}
            className={rangeTrigger}
          >
            <span aria-hidden="true" data-part="icon" className={rangeIcon}>
              <IconCalendar />
            </span>
            {text}
            <span aria-hidden="true" data-part="chevron" className={rangeChevron}>
              <IconChevron />
            </span>
          </button>
        )
      }}
    />
  )
}
