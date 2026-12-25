// The time of the Deadline notice (contract: ir/contracts/deadline-notice.json): the state, the time that remains, and
// the text of the end date.

export type DeadlineTone = 'neutral' | 'warning' | 'danger'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** deadline-notice/warning: 2 days or less. */
const WARNING_DAYS = 2

/** The time that remains: a number and its unit. At the end, the unit is "ended". */
export type DeadlineRemaining = { unit: 'day' | 'hour' | 'minute'; value: number } | { unit: 'ended'; value: 0 }

/** The number of the day in the time zone. Two instants on the same day have the same number. */
function dayNumber(time: number, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat('en-US', { calendar: 'gregory', numberingSystem: 'latn', timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(time)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day')) / DAY
}

/**
 * deadline-notice/remaining: days, then hours in the last 24 hours, then minutes in the last hour. Each value is rounded
 * down, thus it is never larger than the true time. Days are the days of the calendar in the time zone of the notice,
 * so that "2 days left" agrees with the date that shows. A part of a day does not count as a day.
 */
export function remaining(deadline: number, now: number, timeZone?: string): DeadlineRemaining {
  const left = deadline - now
  if (left <= 0) return { unit: 'ended', value: 0 }
  if (left < HOUR) return { unit: 'minute', value: Math.floor(left / MINUTE) }
  if (left < DAY) return { unit: 'hour', value: Math.floor(left / HOUR) }
  return { unit: 'day', value: dayNumber(deadline, timeZone) - dayNumber(now, timeZone) }
}

/** The state from the time that remains (deadline-notice/neutral, deadline-notice/warning, deadline-notice/danger). */
export function toneOf(left: DeadlineRemaining): DeadlineTone {
  if (left.unit === 'ended') return 'danger'
  return left.unit === 'day' && left.value > WARNING_DAYS ? 'neutral' : 'warning'
}

/** The English text of the time that remains. */
export function englishRemaining(left: DeadlineRemaining): string {
  if (left.unit === 'ended') return 'Ended'
  if (left.unit === 'minute' && left.value === 0) return 'Less than 1 minute left'
  return `${left.value} ${left.unit}${left.value === 1 ? '' : 's'} left`
}

export interface DateFormat {
  locale?: string
  timeZone?: string
  showTime: boolean
}

/**
 * The end date in the format of the locale. deadline-notice/locale: the year shows when it is not the year of now.
 * deadline-notice/time-zone: the name of the time zone shows when it is not the time zone of the user.
 */
export function formatDeadline(deadline: number, now: number, { locale, timeZone, showTime }: DateFormat): string {
  const user = new Intl.DateTimeFormat().resolvedOptions().timeZone
  const year = (time: number) => new Intl.DateTimeFormat('en-US', { calendar: 'gregory', timeZone, year: 'numeric' }).format(time)
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    ...(year(deadline) === year(now) ? {} : { year: 'numeric' }),
    ...(showTime ? { hour: 'numeric', minute: '2-digit' } : {}),
    ...(timeZone !== undefined && timeZone !== user ? { timeZoneName: 'short' } : {}),
  }).format(deadline)
}

/** The time to the next change of the text: the next full minute before the end. */
export const untilNextMinute = (deadline: number, now: number) => (deadline - now) % MINUTE || MINUTE
