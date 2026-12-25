// The formats of the dates (contract: ir/contracts/date-picker.json, date-picker/locale). All the names, the digits, the
// sequence of the parts, the first day of the week, and the calendars come from Intl. There is no date library.
import { addDays, fromParts, isDate, toDate, toDays, weekdayOf } from './date-picker.iso'

/** The day of the week in ISO 8601: 1 is Monday, and 7 is Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** The letters of the date sequence in the placeholder: DD/MM/YYYY. */
export interface DateLetters {
  day: string
  month: string
  year: string
}

export interface DateFormats {
  /** The language of the texts, for assistive technology. Undefined: the app gives no locale, and the page has it. */
  lang: string | undefined
  /** The direction of the texts and of the calendar in this locale. */
  dir: 'ltr' | 'rtl'
  /** The names of the days of the week. The first item is the first day of the week. */
  weekdays: { short: string; long: string }[]
  /** The field: 27 Oct 2026. */
  date: (iso: string) => string
  /** The name of a day: 27 October 2026. */
  fullDate: (iso: string) => string
  /** The title of a month: October 2026. */
  month: (iso: string) => string
  /** The two dates of a range: a part that is the same shows one time. */
  range: (start: string, end: string) => string
  /** A number in the digits of the locale. */
  number: (value: number) => string
  /** The number of the day in its month. */
  dayOfMonth: (iso: string) => number
  startOfMonth: (iso: string) => string
  /** The same day in a different month. If the month is too short, its last day. */
  addMonths: (iso: string, months: number) => string
  /** The first day of the week of a date. */
  startOfWeek: (iso: string) => string
  /** The sequence of a typed date: DD/MM/YYYY. */
  pattern: (letters: DateLetters) => string
  /** The date of a typed text, or null if the text is not a date. */
  parse: (text: string) => string | null
}

/** The parts of a date in a calendar. A leap month of some calendars is not a number, thus the month is a text. */
interface Parts {
  year: number
  month: string
  day: number
}

const UTC = { timeZone: 'UTC' } as const
const RTL = /^(ar|ckb|dv|fa|he|ks|ps|sd|ug|ur|yi)\b/
/** The marks for the direction of a text. Some locales put them between the parts of a date. */
const MARKS = /[\u200e\u200f\u061c\u2066-\u2069]/g

/** The week and the direction of a locale. Not each browser has them (date-picker/locale). */
interface LocaleInfo {
  getWeekInfo?: () => { firstDay: number }
  weekInfo?: { firstDay: number }
  getTextInfo?: () => { direction?: string }
  textInfo?: { direction?: string }
}

/** A name with no case, no accents, and no point at the end: "Oct." and "oct" are the same name. */
const plain = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}]+/gu, ' ')
    .trim()

/**
 * The formats of a locale. The calendar is the Gregorian calendar if the app does not select a different calendar
 * (date-picker/other-calendar). With no first day, the locale gives it. Monday is the first day in a browser that does
 * not know the week of the locale.
 */
export function dateFormats(locale?: Intl.LocalesArgument, calendar = 'gregory', firstDay?: Weekday): DateFormats {
  // A formatter is slow to make. Thus each one is made at its first use, and used again.
  const cache = new Map<string, Intl.DateTimeFormat>()
  const format = (options: Intl.DateTimeFormatOptions, of = locale): Intl.DateTimeFormat => {
    const key = JSON.stringify([options, of])
    let found = cache.get(key)
    if (!found) {
      found = new Intl.DateTimeFormat(of, { calendar, ...UTC, ...options })
      cache.set(key, found)
    }
    return found
  }
  const numeric = () => format({ day: '2-digit', month: '2-digit', year: 'numeric' })
  const short = () => format({ day: 'numeric', month: 'short', year: 'numeric' })
  const long = () => format({ day: 'numeric', month: 'long', year: 'numeric' })

  const resolved = numeric().resolvedOptions()
  const info = new Intl.Locale(resolved.locale) as LocaleInfo
  const first = firstDay ?? (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1
  const direction = (info.getTextInfo?.() ?? info.textInfo)?.direction ?? (RTL.test(resolved.locale) ? 'rtl' : 'ltr')
  const numbers = new Intl.NumberFormat(locale, { useGrouping: false, numberingSystem: resolved.numberingSystem })
  /** The digits of the locale, from 0 to 9. */
  const digits = Array.from({ length: 10 }, (_, value) => numbers.format(value))

  const gregorian = calendar === 'gregory'
  /** The parts of a date in the calendar, with Latin digits. */
  const parts = (iso: string): Parts => {
    if (gregorian) return { year: Number(iso.slice(0, 4)), month: String(Number(iso.slice(5, 7))), day: Number(iso.slice(8)) }
    const found: Record<string, string> = {}
    const list = format({ day: 'numeric', month: 'numeric', year: 'numeric' }, 'en-u-nu-latn').formatToParts(toDate(iso))
    for (const { type, value } of list) found[type] = value
    return { year: Number(found.year ?? found.relatedYear), month: found.month ?? '', day: Number(found.day) }
  }

  const dayOfMonth = (iso: string) => parts(iso).day
  const startOfMonth = (iso: string) => addDays(iso, 1 - dayOfMonth(iso))
  // A month has 28 to 31 days. Thus 32 days after its first day is a day of the next month.
  const nextMonth = (start: string) => startOfMonth(addDays(start, 32))
  const addMonths = (iso: string, months: number) => {
    const day = dayOfMonth(iso)
    let start = startOfMonth(iso)
    for (let i = 0; i < Math.abs(months); i += 1) start = months > 0 ? nextMonth(start) : startOfMonth(addDays(start, -1))
    const length = toDays(nextMonth(start)) - toDays(start)
    return addDays(start, Math.min(day, length) - 1)
  }

  /** The date from the parts of a typed date (date-picker/typed). */
  const resolve = (year: number, month: string, day: number): string | null => {
    // The years of the Japanese calendar start again with each era. Thus a typed date there is Gregorian.
    if (gregorian || calendar === 'japanese') return fromParts(year, Number(month), day)
    // Each step moves by the difference between the two dates. It comes to the date in some steps, or there is no date.
    const length = calendar.startsWith('islamic') ? 354.367 : 365.2425
    let iso = '2026-01-01'
    for (let i = 0; i < 12; i += 1) {
      const now = parts(iso)
      if (now.year === year && now.month === month && now.day === day) return iso
      const step = Math.round((year - now.year) * length + (Number(month) - Number(now.month)) * (length / 12) + day - now.day)
      const next = toDays(iso) + (step || Math.sign(day - now.day) || 1)
      // The years 0 to 9999 of ISO 8601.
      if (!(next > -719_529 && next < 2_932_897)) return null
      iso = addDays(iso, next - toDays(iso))
    }
    return null
  }

  /** The names of the months, with the number of the month. They are made only when the user types a month as a word. */
  let names: { month: string; name: string }[] | undefined
  const monthNames = () => {
    if (names) return names
    const all: { month: string; name: string }[] = []
    const alone = format({ month: 'long' })
    let start = startOfMonth('2026-01-15')
    for (let i = 0; i < 13; i += 1, start = nextMonth(start)) {
      const month = parts(start).month
      const list = [short(), long(), alone].map((f) => f.formatToParts(toDate(start)).find((part) => part.type === 'month')?.value ?? '')
      for (const name of list) if (plain(name)) all.push({ month, name: plain(name) })
    }
    // Some locales give a month as a word and a number. The word is the same for each month, thus it is not a name.
    names = all.filter(({ month, name }) => !all.some((other) => other.name === name && other.month !== month))
    return names
  }
  /** The month of a word: its name, or three letters or more that start the name of only one month. */
  const monthOf = (text: string): string | null => {
    const words = plain(text)
    const full = monthNames()
      .filter(({ name }) => ` ${words} `.includes(` ${name} `))
      .sort((a, b) => b.name.length - a.name.length)[0]
    if (full) return full.month
    for (const word of words.split(' ').filter(({ length }) => length >= 3)) {
      const only = (match: (name: string) => boolean) => {
        const found = new Set(monthNames().filter(({ name }) => match(name)).map(({ month }) => month))
        return found.size === 1 ? [...found][0] : undefined
      }
      // Hebrew writes the word "in" and the month as one word. Thus the word can also end with the name.
      const found = only((name) => name.startsWith(word)) ?? only((name) => name.length >= 3 && word.endsWith(name))
      if (found !== undefined) return found
    }
    return null
  }

  const sequence = () =>
    numeric()
      .formatToParts(toDate('2026-10-27'))
      .map(({ type, value }) => ({ type, value: value.replace(MARKS, '') }))

  const parse = (text: string): string | null => {
    let clean = text.replace(MARKS, '').trim()
    digits.forEach((digit, value) => {
      clean = clean.replaceAll(digit, String(value))
    })
    const found = clean.match(/\d+/g) ?? []
    const year = (value: string | undefined) => value !== undefined && value.length === 4
    const part = (value: string | undefined) => value !== undefined && value.length <= 2
    if (found.length === 3) {
      // The year with four digits comes first in ISO 8601. If not, the sequence is the sequence of the locale.
      const order = year(found[0]) ? ['year', 'month', 'day'] : sequence().flatMap(({ type }) => (['day', 'month', 'year'].includes(type) ? [type] : []))
      const typed = Object.fromEntries(order.map((type, i) => [type, found[i]]))
      if (!year(typed.year) || !part(typed.month) || !part(typed.day)) return null
      return resolve(Number(typed.year), String(Number(typed.month)), Number(typed.day))
    }
    if (found.length !== 2) return null
    const month = monthOf(clean.replace(/\d+/g, ' '))
    const [a, b] = found
    if (month === null || year(a) === year(b)) return null
    const day = year(a) ? b : a
    return part(day) ? resolve(Number(year(a) ? a : b), month, Number(day)) : null
  }

  let weekdays: DateFormats['weekdays'] | undefined
  const weekdayNames = () => {
    // 1970-01-05 is a Monday.
    const days = Array.from({ length: 7 }, (_, i) => toDate(addDays('1970-01-05', first - 1 + i)))
    const list = (weekday: 'narrow' | 'short' | 'long') => days.map((day) => format({ weekday }).format(day))
    const longNames = list('long')
    const shortNames = list('short')
    // Some locales have no short names: Arabic gives the full name. The column then has the narrow name.
    const shown = shortNames.some((name) => name.length > 4) ? list('narrow') : shortNames
    return shown.map((name, i) => ({ short: name, long: longNames[i] ?? name }))
  }

  return {
    lang: locale === undefined ? undefined : resolved.locale,
    dir: direction === 'rtl' ? 'rtl' : 'ltr',
    get weekdays() {
      weekdays ??= weekdayNames()
      return weekdays
    },
    date: (iso) => short().format(toDate(iso)),
    fullDate: (iso) => long().format(toDate(iso)),
    month: (iso) => format({ month: 'long', year: 'numeric' }).format(toDate(iso)),
    range: (start, end) => short().formatRange(toDate(start), toDate(end)),
    number: (value) => numbers.format(value),
    dayOfMonth,
    startOfMonth,
    addMonths,
    startOfWeek: (iso) => addDays(iso, -((weekdayOf(iso) - first + 7) % 7)),
    pattern: (letters) =>
      sequence()
        .map(({ type, value }) => (type === 'day' || type === 'month' || type === 'year' ? letters[type] : value))
        .join('')
        .trim(),
    parse: (text) => {
      const iso = parse(text)
      return isDate(iso) ? iso : null
    },
  }
}
