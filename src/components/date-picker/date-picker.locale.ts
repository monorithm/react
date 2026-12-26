// The formats of the dates (contract: ir/contracts/date-picker.json, date-picker/locale). All the names, the digits, the
// sequence of the parts, the first day of the week, and the calendars come from Intl. There is no date library.
import { latinDigit } from '../code-entry/code-entry.digits'
import { addDays, currentDay, daysIn, fromParts, isDate, LAST_DATE, toDate, toDays, weekdayOf } from './date-picker.iso'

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
  weekdays: { narrow: string; short: string; long: string }[]
  /** The field: 27 Oct 2026. */
  date: (iso: string) => string
  /** The name of a day: 27 October 2026. */
  fullDate: (iso: string) => string
  /** The title of a month: October 2026. The short title is Oct 2026. */
  month: (iso: string, name?: 'long' | 'short') => string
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
  /** The same day of the same month in a different year. In some calendars, a year can have 13 months. */
  addYears: (iso: string, years: number) => string
  /** The position of the day in its week: 0 is the first day of the week. */
  dayOfWeek: (iso: string) => number
  /** The sequence of a typed date: DD/MM/YYYY. A calendar with no month numbers gives a sample date: 16 Heshvan 5787. */
  pattern: (letters: DatePickerLetters) => string
  /** The date of a typed text, or null if the text is not a date. */
  parse: (text: string) => string | null
  /** The date of a text with the digits 0 to 9, only in this calendar. */
  read: (clean: string) => string | null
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
/**
 * The dates of Kikuyu have the year of the week in the data of the platform, and the dates of Burmese also have it in each
 * calendar that is not Gregorian. Thus the year is wrong near the new year, and the parts of such a date stop the process of a
 * Node server. The field then has the usual language of the platform, the same as for a language that the platform does not
 * know (date-picker/locale). If that language is the same one, the field has English.
 */
const WRONG_DATA = { gregorian: /^ki\b/, other: /^(ki|my)\b/ }
/**
 * Chrome knows Azerbaijani, Bosnian, Kazakh, Konkani, Punjabi, Sindhi, and Uzbek, but not their months: 2026 M10 27. Most
 * languages have no names for the months of the Chinese calendar: 27. M07 bing-wu.
 */
const NO_NAME = /\bM\d\d/
/** The signs that do not show, for example for the direction. Some locales and some apps put them in a date. */
const MARKS = /\p{Cf}/gu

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
    .normalize('NFKD')
    .replace(MARKS, '')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]+/gu, ' ')
    .replace(/(^|\D)0+(?=\d)/g, '$1')
    .trim()
const textOf = (parts: Intl.DateTimeFormatPart[]) => parts.map(({ value }) => value).join('')
/** The Chinese calendar has the related year of the Gregorian calendar. */
const isYear = ({ type }: Intl.DateTimeFormatPart) => type === 'year' || (type as string) === 'relatedYear'
/** The words of a text: "Oct." and "oct" are the same name. */
const plain = (text: string) => tokens(text.replace(/\p{Nd}+/gu, ' '))

/** The first year of each era of the Japanese calendar, from the last one. */
const ERAS = [2019, 1989, 1926, 1912, 1868]
/** Two hundred years. A typed date that is farther from the current day has a year of a different calendar. */
const FAR = 73_050
const isNear = (iso: string | null): iso is string => iso !== null && Math.abs(toDays(iso) - toDays(currentDay())) < FAR

/**
 * The formats of a locale. The calendar is the Gregorian calendar if the app does not select a different calendar
 * (date-picker/other-calendar). With no first day, the locale gives it. Monday is the first day in a browser that does
 * not know the week of the locale.
 */
export function dateFormats(language?: Intl.LocalesArgument, calendar = 'gregory', firstDay?: DatePickerWeekday): DateFormats {
  const gregorian = calendar === 'gregory' || calendar === 'iso8601'
  const wrong = WRONG_DATA[gregorian ? 'gregorian' : 'other']
  const locale = [language, undefined, 'en'].find((name) => {
    const month = new Intl.DateTimeFormat(name, { ...UTC, month: 'long' })
    const date = new Intl.DateTimeFormat(name, { calendar, ...UTC, day: 'numeric', month: 'long', year: 'numeric' })
    return !wrong.test(month.resolvedOptions().locale) && ![month, date].some((one) => NO_NAME.test(one.format(toDate(SAMPLE))))
  })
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
  const long = () => format({ day: 'numeric', month: 'long', year: 'numeric' })
  /**
   * The format of the field, with the month as a word (date-picker/format). In some languages, for example in the Portuguese
   * of Portugal and in Finnish, the date with a short month has only numbers. Then the field shows the long name.
   */
  let field: Intl.DateTimeFormat | undefined
  const short = () => {
    if (field) return field
    const brief = format({ day: 'numeric', month: 'short', year: 'numeric' })
    field = brief.formatToParts(toDate(SAMPLE)).some(({ type, value }) => type === 'month' && /\p{L}/u.test(value)) ? brief : long()
    return field
  }
  /**
   * The two dates of a range, with a month and a year that are the same only one time (date-range-picker/format). In some
   * languages, the platform has only numbers for a range, and the year two times: 2026/10/01-2026/10/28 in Japanese. Then the
   * two dates of the field make the range. Where the year comes first, the second date has only its new parts, and else the
   * first date has only them.
   */
  const range = (start: string, end: string) => {
    const both = short().formatRangeToParts(toDate(start), toDate(end))
    const first = short().formatToParts(toDate(start))
    const second = short().formatToParts(toDate(end))
    const month = first.findIndex(({ type }) => type === 'month')
    // In Japanese, the word of the month is after its number.
    const word = [first[month], first[month + 1]].find((part) => part && /\p{L}/u.test(part.value))?.value.trim() ?? ''
    const years = both.filter(isYear).map(({ value }) => value)
    if (textOf(both).includes(word) && new Set(years).size === years.length) return textOf(both)
    const between = textOf(both.filter(({ type, source }) => type === 'literal' && source === 'shared'))
    const dash = between.replace(/\s+/g, ' ').match(/ ?[\p{Pd}~\uff5e\u81f3] ?/u)?.[0] ?? ' \u2013 '
    const same = (a: Intl.DateTimeFormatPart[], b: Intl.DateTimeFormatPart[]) => a.findIndex(({ value }, i) => value !== b[i]?.value)
    if (first.findIndex(isYear) < month) return `${textOf(first)}${dash}${textOf(second.slice(same(second, first)))}`
    // The sign after the day stays: "1." in Czech.
    const own = first.slice(0, first.length - same(first.toReversed(), second.toReversed()) + 1)
    return `${textOf(own).replace(/[,\s]+$/, '')}${dash}${textOf(second)}`
  }

  const resolved = numeric().resolvedOptions()
  const info = new Intl.Locale(resolved.locale) as LocaleInfo
  // The platform can know the week of a region also when it has no names for the language.
  const [asked = resolved.locale] = Intl.getCanonicalLocales(language as string | undefined)
  const region = new Intl.Locale(asked) as LocaleInfo
  const first = firstDay ?? (region.getWeekInfo?.() ?? region.weekInfo)?.firstDay ?? 1
  const direction = (info.getTextInfo?.() ?? info.textInfo)?.direction ?? (RTL.test(resolved.locale) ? 'rtl' : 'ltr')
  const numbers = new Intl.NumberFormat(locale, { useGrouping: false, numberingSystem: resolved.numberingSystem })
  /** The digits of the locale, from 0 to 9. */
  const digits = Array.from({ length: 10 }, (_, value) => numbers.format(value))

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
  const addYears = (iso: string, years: number) => {
    const { year, month, day } = parts(iso)
    // Not each year has the leap month, for example Adar I or the second month 6. Then it is Adar or the month 6.
    const common = (name: string) => name.replace(/bis$| I+$/, '')
    const starts = gregorian || japanese ? [] : monthsOf(year + years)
    const start = starts.find((first) => parts(first).month === month) ?? starts.find((first) => common(parts(first).month) === common(month))
    return start ? addDays(start, Math.min(day, daysIn(start, endOfMonth(start))) - 1) : addMonths(iso, years * 12)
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

  /**
   * The text with the digits 0 to 9, and with no signs that do not show. A keyboard can have the digits of a different script
   * than the locale, or the wide digits of Japanese. The digits of a locale can also be Chinese characters.
   */
  const latin = (text: string) =>
    digits
      .reduce((clean, digit, value) => clean.replaceAll(digit, String(value)), text.replace(MARKS, ''))
      .replace(/\p{Nd}/gu, latinDigit)
      // In Japanese, the first year of an era is a word.
      .replace('\u5143\u5e74', '1\u5e74')
  /** The current year of the calendar has this number of digits: 4, or 3 in the calendar of Taiwan, with a year such as 115. */
  const yearLength = gregorian || japanese ? 4 : String(parts(SAMPLE).year).length
  /** The text can be a year. In the calendar of Taiwan, 1986 is the year 75. */
  const canBeYear = (value: string | undefined) => value !== undefined && (value.length === yearLength || (yearLength < 4 && value.length < yearLength))

  /**
   * The date that has this text in the field (date-picker/other-calendar). Some calendars have a name with a number, a leap
   * month, or an era. For a language that the browser does not know, a month has a name such as M10. Thus the text of each
   * possible day decides.
   */
  const own = (text: string): string | null => {
    const numbers = [...new Set((text.match(/\d+/g) ?? []).map(Number))]
    const eras = japanese ? ERAS.filter((start) => plain(text).includes(eraOf(start) || '-')) : []
    const years = numbers.flatMap((year) => (japanese ? eras.map((start) => start + year - 1) : canBeYear(String(year)) ? [year] : []))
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
    // The name of a month alone can be different: in Czech, the short date has a number, and the short name is "cvn".
    const alone = [format({ month: 'long' }), format({ month: 'short' })]
    let start = startOfMonth('2026-01-15')
    // Three years have the leap months of the Hebrew calendar.
    for (let i = 0; i < (gregorian || japanese ? 12 : 38); i += 1, start = nextMonth(start)) {
      const { month } = parts(start)
      const nameOf = (f: Intl.DateTimeFormat) => f.formatToParts(toDate(start)).find((part) => part.type === 'month')?.value ?? ''
      // The words of the full text are also a name: "de marzo de". Hebrew writes the word "in" and the month as one word.
      const texts = [...[short(), long(), ...alone].map(nameOf), ...[short(), long()].map((f) => f.format(toDate(start)))]
      for (const name of texts.map(plain)) if (name) all.set(`${month} ${name}`, { month, name })
    }
    // Some locales give a month as a word and a number. The word is the same for each month, thus it is not a name.
    const list = [...all.values()]
    names = list
      .filter(({ month, name }) => !list.some((other) => other.name === name && other.month !== month))
      // The long names come first: "Adar I" is not "Adar".
      .sort((a, b) => b.name.length - a.name.length)
    return names
  }
  /** The word is the name of a day of the week, or the start of the name. */
  let dayWords: string[] | undefined
  const isDayWord = (word: string) => {
    dayWords ??= plain(weekdayTexts('long').join(' ')).split(' ')
    return dayWords.some((name) => name.startsWith(word))
  }
  /**
   * The month of a text: the name of a month, or three letters or more that start the name of only one month. A text with two
   * months has no month. In some languages, a day of the week has the name of a month: in Spanish, "mar" is Tuesday and March.
   * Such a word is the month only when the text has no other word that can be the month.
   */
  const monthOf = (text: string): string | null => {
    let words = ` ${plain(text)} `
    const found: { month: string; name: string }[] = []
    for (const item of monthNames()) {
      if (!words.includes(` ${item.name} `)) continue
      found.push(item)
      words = words.replace(` ${item.name} `, ' ')
    }
    let unknown = false
    for (const word of words.split(' ').filter(({ length }) => length >= 3)) {
      const months = new Set(monthNames().filter(({ name }) => name.startsWith(word)).map(({ month }) => month))
      const [month] = months
      if (month !== undefined && months.size === 1) found.push({ month, name: word })
      else if (!isDayWord(word)) unknown = true
    }
    const sure = found.filter(({ name }) => !isDayWord(name))
    const months = [...new Set((sure.length || unknown ? sure : found).map(({ month }) => month))]
    return months.length === 1 ? (months[0] ?? null) : null
  }

  // The Chinese calendar has the related year of the Gregorian calendar, and the name of the year.
  const typeOf = (type: string) => (type === 'relatedYear' ? 'year' : type)
  const sequence = () =>
    (japanese ? format({ day: '2-digit', month: '2-digit', year: 'numeric', calendar: 'gregory' }) : numeric())
      .formatToParts(toDate(SAMPLE))
      .map(({ type, value }) => ({ type: typeOf(type), value: value.replace(MARKS, '') }))

  /** The field can read the numbers of a date in the sequence of the locale. */
  let operates: boolean | undefined
  /** The date of a text in the calendar of the field. */
  const read = (clean: string) => (gregorian ? (typed(clean) ?? own(clean)) : (own(clean) ?? typed(clean)))
  /** The date of the numbers and of the name of a month. */
  const typed = (clean: string): string | null => {
    const found = clean.match(/\d+/g) ?? []
    // A number that is too high for a day is a year.
    const year = (value: string | undefined) => canBeYear(value) && (value?.length === yearLength || Number(value) > 31)
    const part = (value: string | undefined) => value !== undefined && value.length <= 2
    if (found.length === 3) {
      // A name of a month can have a number. Thus the three numbers are the date only if there is no word.
      if (!gregorian && !japanese && plain(clean) !== '') return null
      // The year comes first in ISO 8601. If not, the sequence is the sequence of the locale.
      const order = year(found[0]) ? ['year', 'month', 'day'] : sequence().flatMap(({ type }) => (['day', 'month', 'year'].includes(type) ? [type] : []))
      const { year: y, month: m, day: d } = Object.fromEntries(order.map((type, i) => [type, found[i]]))
      return canBeYear(y) && part(m) && part(d) ? resolve(Number(y), String(Number(m)), Number(d)) : null
    }
    if (found.length !== 2) return null
    const month = monthOf(clean.replace(/\d+/g, ' '))
    const [a, b] = found
    if (month === null || year(a) === year(b)) return null
    const day = year(a) ? b : a
    return part(day) ? resolve(Number(year(a) ? a : b), month, Number(day)) : null
  }
  /** The formats of the other usual calendar: the Gregorian calendar, or the calendar of the locale. null: there is no other. */
  let other: DateFormats | null | undefined
  const otherFormats = () => {
    if (other !== undefined) return other
    const usual = gregorian ? new Intl.DateTimeFormat(locale).resolvedOptions().calendar : 'gregory'
    other = gregorian && usual === 'gregory' ? null : dateFormats(locale, usual)
    return other
  }
  /**
   * The date of a text (date-picker/typed). A date in ISO 8601 is Gregorian in each calendar. The user can also type a year of
   * the other usual calendar: in Thailand, 2026 and 2569 are the same year. Then the near date is the correct one.
   */
  const parse = (text: string): string | null => {
    const clean = latin(text).trim()
    if (isDate(clean) && isNear(clean)) return clean
    const date = read(clean)
    if (isNear(date)) return date
    const near = otherFormats()?.read(clean) ?? null
    return isNear(near) ? near : date
  }

  /** The names of the days of the week, from the first day of the week. */
  const weekdayTexts = (weekday: 'narrow' | 'short' | 'long') =>
    // 1970-01-05 is a Monday.
    Array.from({ length: 7 }, (_, i) => format({ weekday }).format(toDate(addDays('1970-01-05', first - 1 + i))))
  let weekdays: DateFormats['weekdays'] | undefined
  const weekdayNames = () => {
    const narrow = weekdayTexts('narrow')
    const short = weekdayTexts('short')
    // Some locales have no short names: Arabic gives the full name. The column then has the narrow name.
    const shown = short.some((name) => name.length > 4) ? narrow : short
    return weekdayTexts('long').map((long, i) => ({ long, short: shown[i] ?? long, narrow: narrow[i] ?? long }))
  }

  return {
    lang: language === undefined && locale === undefined ? undefined : resolved.locale,
    dir: direction === 'rtl' ? 'rtl' : 'ltr',
    get weekdays() {
      weekdays ??= weekdayNames()
      return weekdays
    },
    date: (iso) => short().format(toDate(iso)),
    fullDate: (iso) => long().format(toDate(iso)),
    month: (iso, name = 'long') => format({ month: name, year: 'numeric' }).format(toDate(iso)),
    // Around the dash, a server can write thin spaces and a browser usual ones: the two must give the same text.
    range: (start, end) => range(start, end).replaceAll('\u2009', ' '),
    number: (value) => numbers.format(value),
    dayOfMonth,
    startOfMonth,
    endOfMonth,
    addMonths,
    addYears,
    dayOfWeek: (iso) => (weekdayOf(iso) - first + 7) % 7,
    pattern: (letters) => {
      const fill = (texts: Record<string, string>) =>
        sequence()
          .map(({ type, value }) => texts[type] ?? value)
          .join('')
          .trim()
      const { year, month, day } = parts(SAMPLE)
      // The Hebrew calendar has no month numbers. In Chinese, the numbers of the Chinese calendar have no sign between them. The
      // field cannot read such a sequence, thus the placeholder is a full date. In Japanese, the Chinese calendar has no year
      // number: then only a date in ISO 8601 is clear.
      operates ??= gregorian || japanese || (!Number.isNaN(Number.parseInt(month, 10)) && parse(fill({ year: String(year), month, day: String(day) })) === SAMPLE)
      const sample = short().format(toDate(SAMPLE))
      return operates ? fill({ ...letters }) : parse(sample) === SAMPLE ? sample : `${letters.year}-${letters.month}-${letters.day}`
    },
    read,
    parse,
  }
}
