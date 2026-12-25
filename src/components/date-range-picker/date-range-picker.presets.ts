// The ranges and the presets (contract: ir/contracts/date-range-picker.json, date-range-picker/presets).
import { addDays, clampDay, type DateLimits, isDate } from '../date-picker/date-picker.iso'
import type { DateFormats } from '../date-picker/date-picker.locale'

/** A first day and a last day, in ISO 8601. The two days are part of the range. */
export interface DateRangePickerValue {
  start: string
  end: string
}

/** A range that the user selects with one press. */
export interface DateRangePickerPreset {
  /** A unique name, for example "last-7-days". */
  id: string
  label: string
  /** The range for the current day, in ISO 8601. */
  range: (today: string) => DateRangePickerValue
}

/** The labels of the default presets, and of Custom. */
export interface PresetMessages {
  todayPreset: string
  yesterday: string
  last7Days: string
  last30Days: string
  thisMonth: string
  lastMonth: string
  /** The preset for the days that are not from a preset. */
  custom: string
}

export const presetMessages: PresetMessages = {
  todayPreset: 'Today',
  yesterday: 'Yesterday',
  last7Days: 'Last 7 days',
  last30Days: 'Last 30 days',
  thisMonth: 'This month',
  lastMonth: 'Last month',
  custom: 'Custom',
}

export const CUSTOM = 'custom'

/** The default presets. The current day is part of each range, but not of Yesterday and Last month. */
export function defaultPresets(text: PresetMessages, formats: DateFormats): DateRangePickerPreset[] {
  const last = (days: number) => (today: string) => ({ start: addDays(today, 1 - days), end: today })
  return [
    { id: 'today', label: text.todayPreset, range: last(1) },
    { id: 'yesterday', label: text.yesterday, range: (today) => ({ start: addDays(today, -1), end: addDays(today, -1) }) },
    { id: 'last-7-days', label: text.last7Days, range: last(7) },
    { id: 'last-30-days', label: text.last30Days, range: last(30) },
    { id: 'this-month', label: text.thisMonth, range: (today) => ({ start: formats.startOfMonth(today), end: today }) },
    {
      id: 'last-month',
      label: text.lastMonth,
      range: (today) => {
        const end = addDays(formats.startOfMonth(today), -1)
        return { start: formats.startOfMonth(end), end }
      },
    },
  ]
}

/** The range from the app, with the first day first. A text that is not a date gives no range (date-range-picker/value). */
export function readRange(range: DateRangePickerValue | null | undefined): DateRangePickerValue | null {
  if (!range || !isDate(range.start) || !isDate(range.end)) return null
  return range.start <= range.end ? range : { start: range.end, end: range.start }
}

export const sameRange = (a: DateRangePickerValue | null, b: DateRangePickerValue | null): boolean => a?.start === b?.start && a?.end === b?.end

/** The permitted part of a range, or null if it has no permitted day (date-range-picker/calendar). */
export function limitRange(range: DateRangePickerValue | null, limits: DateLimits): DateRangePickerValue | null {
  if (!range || (limits.min && range.end < limits.min) || (limits.max && range.start > limits.max)) return null
  return { start: clampDay(range.start, limits), end: clampDay(range.end, limits) }
}

/** The two days that the user selects. The last day is null until the second press. */
export interface DateDraft {
  start: string | null
  end: string | null
}

export const NO_DAYS: DateDraft = { start: null, end: null }

/**
 * The days after a press on a day. The first press gives the first day, and the second press gives the last day
 * (date-range-picker/pick). A second day before the first day changes places with it (date-range-picker/swap).
 */
export function pickDay({ start, end }: DateDraft, day: string): DateDraft {
  if (start === null || end !== null) return { start: day, end: null }
  return day < start ? { start: day, end: start } : { start, end: day }
}

/** The range of the selected days. Only a first day gives a range of one day (date-range-picker/apply). */
export const rangeOf = ({ start, end }: DateDraft): DateRangePickerValue | null => (start === null ? null : { start, end: end ?? start })
