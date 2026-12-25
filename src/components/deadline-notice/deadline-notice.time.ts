// The time of the Deadline notice (contract: ir/contracts/deadline-notice.json): the state, the time that remains, and
// the text of the end date.

export type DeadlineNoticeTone = 'neutral' | 'warning' | 'danger'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** deadline-notice/warning: 2 days or less. */
const WARNING = 2 * DAY

/** The time that remains: a number and its unit. At the end, the unit is "ended". */
export type DeadlineNoticeRemaining = { unit: 'day' | 'hour' | 'minute'; value: number } | { unit: 'ended'; value: 0 }

/**
 * deadline-notice/remaining: days, then hours in the last 24 hours, then minutes in the last hour. Each value is rounded
 * down, thus it is never larger than the true time. `left` is the time to the end, in milliseconds.
 */
export function remaining(left: number): DeadlineNoticeRemaining {
  if (left <= 0) return { unit: 'ended', value: 0 }
  if (left < HOUR) return { unit: 'minute', value: Math.floor(left / MINUTE) }
  if (left < DAY) return { unit: 'hour', value: Math.floor(left / HOUR) }
  return { unit: 'day', value: Math.floor(left / DAY) }
}

/**
 * The state from the time to the end (deadline-notice/neutral, deadline-notice/warning, deadline-notice/danger). It comes
 * from the true time, not from the text. With 2 days and 1 hour, the text has 2 days, and the notice is neutral.
 */
export function toneOf(left: number): DeadlineNoticeTone {
  if (left <= 0) return 'danger'
  return left > WARNING ? 'neutral' : 'warning'
}

/** The English text of the time that remains. */
export function englishRemaining(left: DeadlineNoticeRemaining): string {
  if (left.unit === 'ended') return 'Ended'
  if (left.unit === 'minute' && left.value === 0) return 'Less than 1 minute left'
  return `${left.value} ${left.unit}${left.value === 1 ? '' : 's'} left`
}

export interface DateFormat {
  locale?: Intl.LocalesArgument
  timeZone?: string
  /** The time zone of the user, from zoneOf. The server does not know it. */
  userTimeZone?: string
  showTime: boolean
}

/**
 * The name of a time zone in this browser. With no value, it is the time zone of the user. One time zone can have two names,
 * for example Asia/Kolkata and Asia/Calcutta: the browser gives the same name for the two.
 */
export const zoneOf = (timeZone?: string): string => new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions().timeZone

/**
 * The end date in the format of the locale. deadline-notice/locale: the year shows when it is not the year of now.
 * deadline-notice/time-zone: the name of the time zone shows when it is not the time zone of the user. It also shows when the
 * time zone of the user is not known.
 */
export function formatDeadline(deadline: number, now: number, { locale, timeZone, userTimeZone, showTime }: DateFormat): string {
  const year = (time: number) => new Intl.DateTimeFormat('en-US', { calendar: 'gregory', timeZone, year: 'numeric' }).format(time)
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    ...(year(deadline) === year(now) ? {} : { year: 'numeric' }),
    ...(showTime ? { hour: 'numeric', minute: '2-digit' } : {}),
    ...(timeZone !== undefined && zoneOf(timeZone) !== userTimeZone ? { timeZoneName: 'short' } : {}),
  }).format(deadline)
}

/**
 * The time to the next change of the text: 1 ms after the next full minute before the end. At the full minute itself, the text
 * still tells the true time. The end has no such delay.
 */
export function untilNextMinute(deadline: number, now: number): number {
  const left = deadline - now
  return left < MINUTE ? left : (left % MINUTE) + 1
}
