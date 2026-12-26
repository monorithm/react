// The formats of the values of the Data table (data-table/values): the formatter of the platform and the locale of the
// user. The locale sets only the format. The currency stays the currency of the amount.
import { dateValue } from './data-table.model'
import type { DataTableAmount } from './data-table.types'
import { minorDigits } from '@monorithm/react/lib/minor-unit'
import { numberText } from '@monorithm/react/lib/true-minus'

// To make a formatter is slow, and a table has many cells. Thus one formatter serves each pair of locale and options.
const numbers = new Map<string, Intl.NumberFormat>()
const dates = new Map<string, Intl.DateTimeFormat>()

function numberFormat(locale: Intl.LocalesArgument, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale ?? ''} ${JSON.stringify(options)}`
  const known = numbers.get(key)
  if (known) return known
  const made = new Intl.NumberFormat(locale, options)
  numbers.set(key, made)
  return made
}

function dateFormat(locale: Intl.LocalesArgument, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale ?? ''} ${JSON.stringify(options)}`
  const known = dates.get(key)
  if (known) return known
  const made = new Intl.DateTimeFormat(locale, options)
  dates.set(key, made)
  return made
}

/** data-table/minus: a negative number has the true minus sign. */
export const formatNumber = (value: number, locale?: Intl.LocalesArgument, options: Intl.NumberFormatOptions = {}): string => numberText(numberFormat(locale, options), value)

/** An amount with the decimals of its currency: 24000 of EUR is 240.00, and 240 of JPY is 240. */
export function formatAmount({ minor, currency }: DataTableAmount, locale?: Intl.LocalesArgument): string {
  // The browser has 0 decimals for some currencies with a minor unit of 2, for example IDR and HUF. The amount would be 100 times too high.
  const digits = minorDigits(currency)
  return formatNumber(minor / 10 ** digits, locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits })
}

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
const DATE_OF_THIS_YEAR: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }

/**
 * The year of a time in the calendar of the locale, for example the year of the Persian calendar. Only for a comparison. It
 * has the era: in the Japanese calendar, the years start again with each era.
 */
export function yearOf(time: number, locale?: Intl.LocalesArgument, timeZone?: string): string {
  const { calendar } = dateFormat(locale, DATE).resolvedOptions()
  return dateFormat('en-US', { calendar, era: 'short', year: 'numeric', timeZone }).format(time)
}

export interface DateContext {
  /** The time zone of a date with a time, when its format has none. */
  timeZone?: string
  /** The current year, from yearOf. With null, it is not known, and each date has its year. */
  year?: string | null
}

/**
 * A date, and its value for the machine. A day with no time keeps its day in each time zone. With no format of the column, a
 * date of the current year has no year (data-table/current-year). `full` is then the date with its year, for paper.
 */
export function formatDate(
  value: Date | number | string,
  locale?: Intl.LocalesArgument,
  options?: Intl.DateTimeFormatOptions,
  { timeZone, year = null }: DateContext = {},
): { text: string; machine: string; full?: string } | null {
  const date = dateValue(value)
  if (!date) return null
  const at = new Date(date.time)
  const zone = date.day ? 'UTC' : (options?.timeZone ?? timeZone)
  const write = (format: Intl.DateTimeFormatOptions) => dateFormat(locale, { ...format, timeZone: zone }).format(at)
  const full = write(options ?? DATE)
  const machine = date.day ? at.toISOString().slice(0, 10) : at.toISOString()
  if (options || year === null || yearOf(date.time, locale, zone) !== year) return { text: full, machine }
  return { text: write(DATE_OF_THIS_YEAR), machine, full }
}
