// The Date range picker of the language (contract: ir/contracts/date-range-picker.json): a field for a first day and a last
// day. The presets come first. The calendar, the formats, and the popup are the parts of the date picker. At a width of
// less than 768 px, the picker is the bottom sheet of the language.
import { Field } from '@base-ui/react/field'
import { Popover as Base } from '@base-ui/react/popover'
import { type ComponentProps, type ReactNode, useId, useRef, useState, useSyncExternalStore } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCalendar, IconChevron } from '@monorithm/react/icons'
import { tokens } from '@monorithm/react/tokens/values'
import { BottomSheet, type BottomSheetSnap } from '../bottom-sheet'
import { Button } from '../button'
import { Chip } from '../chip'
import { type ComboboxFieldProps, ComboboxFrame } from '../combobox/combobox.field'
import { axesOf, NO_AXES, useComboboxContainer } from '../combobox/combobox.popup'
import { Calendar, type CalendarMessages, calendarMessages, focusDay, viewOf } from '../date-picker/date-picker.calendar'
import { clampDay, currentDay, daysIn } from '../date-picker/date-picker.iso'
import type { Weekday } from '../date-picker/date-picker.locale'
import { CalendarPopup } from '../date-picker/date-picker.popup'
import { useDateFormats } from '../date-picker/date-picker.state'
import {
  CUSTOM,
  type DateDraft,
  type DateRange,
  type DateRangePreset,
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
  rangeFooter,
  rangeIcon,
  rangeMain,
  rangePanel,
  rangePreset,
  rangePresets,
  rangeSheet,
  rangeSheetSummary,
  rangeSummary,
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

export type DateRangeContainer = 'popover' | 'sheet'

export interface DateRangePickerProps extends Omit<ComboboxFieldProps, 'name'> {
  /** The first day and the last day in ISO 8601. null is no range (date-range-picker/value). */
  value?: DateRange | null
  defaultValue?: DateRange | null
  /** Called at a press on Apply, when the range changes (date-range-picker/apply). */
  onValueChange?: (value: DateRange | null) => void
  /** The form sends the first day under this name. */
  startName?: string
  /** The form sends the last day under this name. */
  endName?: string
  /** The first permitted day, in ISO 8601. */
  min?: string
  /** The last permitted day, in ISO 8601. A filter for the past has the current day here. */
  max?: string
  /** The presets. The default is Today to Last month. An empty list shows only the calendar (date-range-picker/presets). */
  presets?: readonly DateRangePreset[]
  /** The locale of the names, the digits, and the formats. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The calendar of Intl, for example "persian". The default is the Gregorian calendar. */
  calendar?: string
  /** The first day of the week: 1 is Monday, and 7 is Sunday. The default is the first day of the locale. */
  firstDay?: Weekday
  /** The current day in ISO 8601. The default is the day on the clock of the user. */
  today?: string
  /** The text of the trigger with no range. The default is "Select the dates". */
  placeholder?: string
  /** With no value, the bottom sheet at a width of less than 768 px, and the popover on a larger screen. */
  container?: DateRangeContainer
  messages?: Partial<DateRangePickerMessages>
}

/** date-range-picker/months: the width for two months. */
const WIDE = `(min-width: ${tokens['breakpoint.desktop'].value.value}px)`
const wide = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(WIDE) : undefined)
function subscribe(onChange: () => void): () => void {
  const query = wide()
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

export function DateRangePicker(props: DateRangePickerProps) {
  const { min, max, disabled, required, form, startName, endName } = props
  const formats = useDateFormats(props.locale, props.calendar, props.firstDay)
  const messages = { ...defaults, ...props.messages }
  const emit = useMoment('date-range-picker')
  const labelId = useId()
  const textId = useId()
  const ownId = useId()
  const id = props.id ?? ownId
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const limits = { min, max }

  const [own, setOwn] = useState(props.defaultValue ?? null)
  const value = readRange(props.value === undefined ? own : props.value)

  const sheet = useComboboxContainer(props.container === 'sheet' ? 'screen' : props.container) === 'screen'
  const large = useSyncExternalStore(subscribe, () => wide()?.matches === true, () => false)
  const months = large && !sheet ? 2 : 1

  const [open, setOpen] = useState(false)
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
  const change = (next: boolean) => {
    if (next === open || (next && disabled)) return
    if (next) {
      const now = props.today ?? currentDay()
      setAxes(axesOf(trigger.current))
      setToday(now)
      setDraft(value ?? NO_DAYS)
      setChosen(null)
      setSnap('full')
      show(value?.end ?? clampDay(now, limits))
    }
    // date-range-picker/moment: the bottom sheet emits its own moments open and close.
    if (!sheet) emit(next ? 'open' : 'close')
    setOpen(next)
  }

  const presets = (props.presets ?? defaultPresets(messages, formats)).map((preset) => ({
    ...preset,
    days: open ? limitRange(readRange(preset.range(today)), limits) : null,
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
    if (!sameRange(range, value)) {
      setOwn(range)
      props.onValueChange?.(range)
    }
    change(false)
  }

  /** The dates in the format of the locale, with the direction and the language of the locale. */
  const dates = ({ start, end }: DateRange) => (
    <bdi lang={formats.lang} dir={formats.dir}>
      {formats.range(start, end)}
    </bdi>
  )
  const days = range ? daysIn(range.start, range.end) : 0
  const summary = (
    <p data-part="summary" aria-live="polite" aria-atomic="true" className={rangeSummary}>
      {range ? (
        <>
          {dates(range)} {'\u00b7'} <bdi data-part="days">{messages.days(days, formats.number(days))}</bdi>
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
      ref={trigger}
      id={id}
      labelledBy={`${labelId} ${textId}`}
      invalid={Boolean(props.error)}
      disabled={disabled}
      text={
        <span id={textId} data-part="value" data-placeholder={value ? undefined : ''} className={rangeText}>
          {value ? dates(value) : (props.placeholder ?? 'Select the dates')}
        </span>
      }
    />
  )
  return (
    <ComboboxFrame {...props} mono="date-range-picker" vars={rangeVars} labelId={labelId}>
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
            {choices.length ? (
              <div role="group" aria-label={messages.presets} data-part="presets" className={rangeChips}>
                {choices.map(({ key, label, disabled: off, press }) => (
                  // The chip emits the moment select.
                  <Chip key={key} pressed={key === on} disabled={off} onPressedChange={press}>
                    {label}
                  </Chip>
                ))}
              </div>
            ) : null}
            {calendar()}
            <div className={rangeSheetSummary}>
              {summary}
              {clear}
            </div>
          </div>
        </BottomSheet>
      ) : (
        <Base.Root open={open} onOpenChange={change} triggerId={id}>
          <Base.Trigger id={id} disabled={disabled} render={control} />
          <CalendarPopup axes={axes} anchor={trigger} labelledBy={labelId}>
            <div ref={panel} data-mono="date-range-picker" className={rangePanel}>
              {choices.length ? (
                <div role="group" aria-label={messages.presets} data-part="presets" className={rangePresets}>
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
                </div>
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

interface TriggerProps extends Omit<ComponentProps<'button'>, 'value' | 'defaultValue'> {
  labelledBy: string
  invalid: boolean
  text: ReactNode
}

/**
 * The trigger: a button with the look of a text field. Base UI Field gives it the id for the label and the description:
 * the help text or the error. Field knows inputs, thus the button drops the properties that only an input has.
 */
function RangeTrigger({ labelledBy, invalid, text, ...props }: TriggerProps) {
  return (
    <Field.Control
      {...(props as ComponentProps<typeof Field.Control>)}
      aria-labelledby={labelledBy}
      render={(control) => {
        const { value: _value, defaultValue: _defaultValue, onChange: _onChange, name: _name, ...rest } = control as ComponentProps<'input'>
        return (
          <button
            {...(rest as ComponentProps<'button'>)}
            type="button"
            data-part="trigger"
            data-invalid={invalid ? '' : undefined}
            data-disabled={props.disabled ? '' : undefined}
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
