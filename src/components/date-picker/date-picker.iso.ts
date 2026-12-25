// The math of the dates (contract: ir/contracts/date-picker.json, date-picker/value). A date is a text in ISO 8601:
// YYYY-MM-DD, with no time and no time zone. The math uses the number of days from 1970-01-01 in UTC. Thus the time zone
// of the user and the summer time do not change a date. Two dates in ISO 8601 compare as text.

const DAY = 86_400_000
const ISO = /^\d{4}-\d{2}-\d{2}$/
/** The first and the last date with four digits for the year. The math stops there: it never gives a different text. */
export const FIRST_DATE = '0000-01-01'
export const LAST_DATE = '9999-12-31'

/** The number of days from 1970-01-01 to the date. NaN if the text is not a date, for example 2026-02-30. */
export function toDays(iso: string): number {
  if (!ISO.test(iso)) return Number.NaN
  const time = Date.parse(`${iso}T00:00:00Z`)
  return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== iso ? Number.NaN : time / DAY
}

export const isDate = (iso: string | null | undefined): iso is string => typeof iso === 'string' && !Number.isNaN(toDays(iso))

/** The day of a limit or of the current day that an app gives with a time: 2026-10-25T09:00:00Z. Undefined: it has no day. */
export function dayOf(text: string | undefined): string | undefined {
  const day = text?.slice(0, 10)
  return isDate(day) ? day : undefined
}

/**
 * True for a date with a full year. In a native date input, each digit of the year gives a date: 0002, 0020, 0202, and 2026.
 * With one more digit, some browsers give the year 20266.
 */
export const isWhole = (iso: string | null | undefined): iso is string => isDate(iso) && iso >= '1000'

/** The date object for the formatter of the platform. The formatter must use the time zone UTC. */
export const toDate = (iso: string): Date => new Date(toDays(iso) * DAY)

/** The date after a number of days. At the two ends of the range, it is the first or the last date. */
export function addDays(iso: string, days: number): string {
  const day = Math.min(Math.max(toDays(iso) + days, toDays(FIRST_DATE)), toDays(LAST_DATE))
  return new Date(day * DAY).toISOString().slice(0, 10)
}

/** The number of days in a range. The first day and the last day are part of the range. */
export const daysIn = (start: string, end: string): number => toDays(end) - toDays(start) + 1

/** The day of the week: 1 is Monday, and 7 is Sunday. 1970-01-01 is a Thursday. */
export const weekdayOf = (iso: string): number => ((((toDays(iso) + 3) % 7) + 7) % 7) + 1

/** The date from the parts of the Gregorian calendar, or null if there is no such date. */
export function fromParts(year: number, month: number, day: number): string | null {
  const iso = [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
  return isDate(iso) ? iso : null
}

/** The current day on the clock of the user, in the time zone of the user. */
export const currentDay = (now: Date = new Date()): string => fromParts(now.getFullYear(), now.getMonth() + 1, now.getDate()) ?? now.toISOString().slice(0, 10)

/** The days that the user can select (date-picker/limits). */
export interface DateLimits {
  /** The first permitted day, in ISO 8601. */
  min?: string
  /** The last permitted day, in ISO 8601. */
  max?: string
  /** Tells that a day between the limits is not available, for example a day with no delivery. */
  isDateUnavailable?: (date: string) => boolean
}

export const isPermitted = (iso: string, { min, max, isDateUnavailable }: DateLimits): boolean =>
  !(min && iso < min) && !(max && iso > max) && !isDateUnavailable?.(iso)

/** The nearest day between the first and the last permitted day. */
export const clampDay = (iso: string, { min, max }: DateLimits): string => (min && iso < min ? min : max && iso > max ? max : iso)
