// The time of an event as a short text (contract: ir/contracts/notification-list.json, notification-list/recent-time). The
// formatters of the platform give the words, the digits, the calendar, and the sequence of a date.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** From this number of calendar days, the text is the date. */
const DAYS = 7

export interface RecentTimeOptions {
  /** The locale of the text, for example "fr-FR". It also gives the calendar. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The time zone of the user, for example "Europe/Paris". It gives the calendar day. The default is the time zone of the runtime. */
  timeZone?: string
  /** The current time. The default is the clock of the runtime. */
  now?: Date | number
}

/** The formatters of the current minute, by their options. */
const formatters = new Map<string, object>()
let minute = 0

/**
 * Makes a formatter of the platform one time in each minute. This is slow, and all the texts of a list use the same
 * formatters. They do not stay longer: the locale and the time zone of the runtime can change while the page is open.
 */
function once<Formatter extends object>(key: string, make: () => Formatter): Formatter {
  const current = Math.floor(Date.now() / MINUTE)
  if (current !== minute) formatters.clear()
  minute = current
  const formatter = (formatters.get(key) as Formatter | undefined) ?? make()
  formatters.set(key, formatter)
  return formatter
}
const relativeFormat = (locale: Intl.LocalesArgument) =>
  once(`relative ${String(locale)}`, () => new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }))
const dateFormat = (locale: Intl.LocalesArgument, options: Intl.DateTimeFormatOptions) =>
  once(`${String(locale)} ${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(locale, options))

/** The number of the calendar day in the time zone. A day of 23 or 25 hours is also one day. */
function dayOf(time: number, timeZone: string | undefined): number {
  const parts = dateFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(time)
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(part('year'), part('month') - 1, part('day')) / DAY
}

/**
 * The first letter is a capital, because the text stands alone. Unicode tells which letters change at the start of a text: a
 * Georgian letter does not. The locale gives the capital: the i of Azerbaijani keeps its dot. A digit stays, and a mark of
 * the direction stays before the letter.
 */
const withCapital = (text: string, locale: string) =>
  text.replace(/^\p{Cf}*\p{Changes_When_Titlecased}/u, (start) => start.toLocaleUpperCase(locale))

/**
 * The time of an event, as a short text that stands alone: "Now", "5 minutes ago", "3 hours ago" on the same day,
 * "Yesterday", "6 days ago", and from 7 days the date, for example "15 Nov". The date has the year when it is not the
 * current year. An event that is less than one hour later than `now` also gives "Now", because two clocks can differ. A
 * later event gives its date.
 *
 * The value is a Date, a time in milliseconds, or a text in ISO 8601 with its offset. A text with only a day, for example
 * "2026-11-15", is that calendar day in each time zone. It has no time, thus it gives "Today", "Yesterday", "6 days ago", or
 * the date. A value that is not a date gives an empty text, and the console tells the error.
 *
 * The text is correct at the time `now`. A page that stays open must make its texts again:
 *
 * - Keep `now` in the state of the page, and give the same value to each call.
 * - Set it again each minute with a timer, and when the page shows again: a timer stops while the device sleeps.
 *
 * For a server render, give `now`, `locale`, and `timeZone`, because the server does not know the clock, the language, and
 * the time zone of the user. The first render in the browser must use the same three values, or React finds a different
 * text. In some languages, a server and a browser have different words, or a browser has only a short form, for example
 * "-5 min" in Uzbek. Then make the text only on the server.
 */
export function formatRecentTime(value: Date | number | string, { locale, timeZone, now = Date.now() }: RecentTimeOptions = {}): string {
  const time = new Date(value).getTime()
  const current = new Date(now).getTime()
  const age = current - time
  // The formatter of the platform stops the render of the page for a time that is not a date.
  if (Number.isNaN(age)) {
    console.error('formatRecentTime: the time or the option now is not a date. The text is empty.')
    return ''
  }
  const relative = relativeFormat(locale)
  // The platform reads a text with only a day as midnight in UTC.
  const isDay = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  const zone = isDay ? 'UTC' : timeZone
  const text = () => {
    if (!isDay && age > -HOUR && age < MINUTE) return relative.format(0, 'second')
    if (!isDay && age > 0 && age < HOUR) return relative.format(-Math.floor(age / MINUTE), 'minute')
    const days = dayOf(current, timeZone) - dayOf(time, zone)
    if (isDay && days === 0) return relative.format(0, 'day')
    if (age > 0 && days === 0) return relative.format(-Math.floor(age / HOUR), 'hour')
    if (days > 0 && days < DAYS) return relative.format(-days, 'day')
    // The year of the calendar that shows. The Persian year, for example, starts in March.
    const yearOf = (date: number, timeZone: string | undefined) => dateFormat(locale, { timeZone, year: 'numeric' }).format(date)
    const isThisYear = yearOf(time, zone) === yearOf(current, timeZone)
    return dateFormat(locale, { timeZone: zone, day: 'numeric', month: 'short', year: isThisYear ? undefined : 'numeric' }).format(time)
  }
  return withCapital(text(), relative.resolvedOptions().locale)
}
