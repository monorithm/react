// The formats of the dates (contract: ir/contracts/date-picker.json, date-picker/locale). All the names, the digits, the
// sequence of the parts, the first day of the week, and the calendars come from Intl. There is no date library.
import { addDays, daysIn, fromParts, isDate, LAST_DATE, toDate, weekdayOf } from './date-picker.iso'

/** The day of the week in ISO 8601: 1 is Monday, and 7 is Sunday. */
export type DatePickerWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** The letters of the date sequence in the placeholder: DD/MM/YYYY. */
export interface DatePickerLetters {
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
  endOfMonth: (iso: string) => string
  /** The same day in a different month. If the month is too short, its last day. */
  addMonths: (iso: string, months: number) => string
  /** The position of the day in its week: 0 is the first day of the week. */
  dayOfWeek: (iso: string) => number
  /** The sequence of a typed date: DD/MM/YYYY. A calendar with no month numbers gives a sample date: 16 Heshvan 5787. */
  pattern: (letters: DatePickerLetters) => string
  /** The date of a typed text, or null if the text is not a date. */
  parse: (text: string) => string | null
}

/** The parts of a date in a calendar. The month is a text: "10", "Shevat", or "6bis" for a leap month. */
interface Parts {
  year: number
  month: string
  day: number
}

const UTC = { timeZone: 'UTC' } as const
/** The day of the sample date, and the start of a search for a year: in no calendar, it is near the end of the year. */
const SAMPLE = '2026-11-20'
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

/**
 * The words and the numbers of a text, with no case, no accents, no other signs, and no zero at the start of a number. In many
 * scripts, for example in Hindi and in Thai, a mark is a vowel and not an accent. Thus only the marks of accents go away.
 */
const tokens = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]+/gu, ' ')
    .replace(/(^|\D)0+(?=\d)/g, '$1')
    .trim()
/** The words of a text: "Oct." and "oct" are the same name. */
const plain = (text: string) => tokens(text.replace(/\p{Nd}+/gu, ' '))

/** The first year of each era of the Japanese calendar, from the last one. */
const ERAS = [2019, 1989, 1926, 1912, 1868]

/**
 * The formats of a locale. The calendar is the Gregorian calendar if the app does not select a different calendar
 * (date-picker/other-calendar). With no first day, the locale gives it. Monday is the first day in a browser that does
 * not know the week of the locale.
 */
export function dateFormats(locale?: Intl.LocalesArgument, calendar = 'gregory', firstDay?: DatePickerWeekday): DateFormats {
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

  const gregorian = calendar === 'gregory' || calendar === 'iso8601'
  // The years of the Japanese calendar start again with each era. Its months and its days are Gregorian.
  const japanese = calendar === 'japanese'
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
  // A month has 28 to 31 days. Thus 32 days after its first day is a day of the next month. At the two ends of the range,
  // there is no such month: then the result is the same month.
  const nextMonth = (start: string) => startOfMonth(addDays(start, 32))
  const previousMonth = (start: string) => startOfMonth(addDays(start, -1))
  const endOfMonth = (iso: string) => {
    const start = startOfMonth(iso)
    const next = nextMonth(start)
    return next > start ? addDays(next, -1) : LAST_DATE
  }
  const addMonths = (iso: string, months: number) => {
    const day = dayOfMonth(iso)
    let start = startOfMonth(iso)
    for (let i = 0; i < Math.abs(months); i += 1) start = months > 0 ? nextMonth(start) : previousMonth(start)
    return addDays(start, Math.min(day, daysIn(start, endOfMonth(start))) - 1)
  }

  /** The first day of each month of a year of the calendar. A year can have 12 or 13 months. */
  const monthsOf = (year: number): string[] => {
    if (gregorian || japanese) return Array.from({ length: 12 }, (_, i) => fromParts(year, i + 1, 1)).filter(isDate)
    // Each step moves by the difference between the two years. It comes to the year in some steps, or there is no such year.
    const length = calendar.startsWith('islamic') ? 354.367 : 365.2425
    let iso = SAMPLE
    for (let i = 0; i < 4 && parts(iso).year !== year; i += 1) iso = addDays(iso, Math.round((year - parts(iso).year) * length))
    const inYear = (start: string) => parts(start).year === year
    const months = [startOfMonth(iso)].filter(inYear)
    for (let start = months[0]; start; ) {
      const before = previousMonth(start)
      start = before < start && inYear(before) ? before : undefined
      if (start) months.unshift(start)
    }
    for (let start = months.at(-1); start; ) {
      const after = nextMonth(start)
      start = after > start && inYear(after) ? after : undefined
      if (start) months.push(start)
    }
    return months
  }
  /** The day of a month, or null if the month is too short. */
  const dayIn = (start: string | undefined, day: number): string | null =>
    start && day >= 1 && day <= daysIn(start, endOfMonth(start)) ? addDays(start, day - 1) : null

  /** The date of the parts of a typed date (date-picker/typed). A month number is not the leap month with the same number. */
  const resolve = (year: number, month: string, day: number): string | null => {
    if (gregorian || japanese) return fromParts(year, Number(month), day)
    const start = monthsOf(year).find((first) => parts(first).month === month || Number.parseInt(parts(first).month, 10) === Number(month))
    return dayIn(start, day)
  }

  /** The text with the digits 0 to 9, and with no marks for the direction. */
  const latin = (text: string) => digits.reduce((clean, digit, value) => clean.replaceAll(digit, String(value)), text.replace(MARKS, ''))
  /** A year of the calendar has this number of digits: 4, or 3 in a calendar with a year such as 115. */
  const yearLength = gregorian || japanese ? 4 : String(parts(SAMPLE).year).length

  /**
   * The date that has this text in the field (date-picker/other-calendar). Some calendars have a name with a number, a leap
   * month, or an era. Thus the text of each possible day decides.
   */
  const own = (text: string): string | null => {
    const numbers = [...new Set((text.match(/\d+/g) ?? []).map(Number))]
    const eras = japanese ? ERAS.filter((start) => plain(text).includes(eraOf(start) || '-')) : []
    const years = numbers.flatMap((year) => (japanese ? eras.map((start) => start + year - 1) : String(year).length === yearLength ? [year] : []))
    for (const start of years.flatMap(monthsOf)) {
      for (const day of numbers) {
        const iso = dayIn(start, day)
        if (iso && [short(), long(), numeric()].some((f) => tokens(latin(f.format(toDate(iso)))) === tokens(text))) return iso
      }
    }
    return null
  }
  /** The name of an era. Some locales do not show it: then the year alone gives no date. */
  const eraOf = (start: number) => plain(short().formatToParts(toDate(`${start + 1}-01-01`)).find(({ type }) => type === 'era')?.value ?? '')

  /** The names of the months, with the key of the month. They are made only when the user types a month as a word. */
  let names: { month: string; name: string }[] | undefined
  const monthNames = () => {
    if (names) return names
    const all = new Map<string, { month: string; name: string }>()
    const alone = format({ month: 'long' })
    let start = startOfMonth('2026-01-15')
    // Three years have the leap months of the Hebrew calendar.
    for (let i = 0; i < (gregorian || japanese ? 12 : 38); i += 1, start = nextMonth(start)) {
      const { month } = parts(start)
      const nameOf = (f: Intl.DateTimeFormat) => f.formatToParts(toDate(start)).find((part) => part.type === 'month')?.value ?? ''
      // The words of the full text are also a name: "de marzo de".
      const texts = [...[short(), long(), alone].map(nameOf), ...[short(), long()].map((f) => f.format(toDate(start)).replace(MARKS, ''))]
      for (const name of texts.map(plain)) if (name) all.set(`${month} ${name}`, { month, name })
    }
    // Some locales give a month as a word and a number. The word is the same for each month, thus it is not a name.
    const list = [...all.values()]
    names = list.filter(({ month, name }) => !list.some((other) => other.name === name && other.month !== month))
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

  // The Chinese calendar has the related year of the Gregorian calendar, and the name of the year.
  const typeOf = (type: string) => (type === 'relatedYear' ? 'year' : type)
  const sequence = () =>
    (japanese ? format({ day: '2-digit', month: '2-digit', year: 'numeric', calendar: 'gregory' }) : numeric())
      .formatToParts(toDate(SAMPLE))
      .map(({ type, value }) => ({ type: typeOf(type), value: value.replace(MARKS, '') }))

  const parse = (text: string): string | null => {
    const clean = latin(text).trim()
    const found = clean.match(/\d+/g) ?? []
    const shown = gregorian ? null : own(clean)
    if (shown) return shown
    const year = (value: string | undefined) => value !== undefined && value.length === yearLength
    const part = (value: string | undefined) => value !== undefined && value.length <= 2
    if (found.length === 3) {
      // A name of a month can have a number. Thus the three numbers are the date only if there is no word.
      if (!gregorian && !japanese && plain(clean) !== '') return null
      // The year comes first in ISO 8601. If not, the sequence is the sequence of the locale.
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
    endOfMonth,
    addMonths,
    dayOfWeek: (iso) => (weekdayOf(iso) - first + 7) % 7,
    pattern: (letters) =>
      // The Hebrew calendar has no month numbers.
      Number.isNaN(Number.parseInt(parts(SAMPLE).month, 10))
        ? short().format(toDate(SAMPLE))
        : sequence()
            .map(({ type, value }) => (type === 'day' || type === 'month' || type === 'year' ? letters[type] : value))
            .join('')
            .trim(),
    parse,
  }
}
