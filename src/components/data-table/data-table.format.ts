// The formats of the values of the Data table (data-table/values): the formatter of the platform and the locale of the
// user. The locale sets only the format. The currency stays the currency of the amount.
import { dateValue } from './data-table.model'
import type { DataTableAmount } from './data-table.types'
import { minorDigits } from '@monorithm/react/lib/minor-unit'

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

export const formatNumber = (value: number, locale?: Intl.LocalesArgument, options: Intl.NumberFormatOptions = {}): string => numberFormat(locale, options).format(value)

/** An amount with the decimals of its currency: 24000 of EUR is 240.00, and 240 of JPY is 240. */
export function formatAmount({ minor, currency }: DataTableAmount, locale?: Intl.LocalesArgument): string {
  // The browser has 0 decimals for some currencies with a minor unit of 2, for example IDR and HUF. The amount would be 100 times too high.
  const digits = minorDigits(currency)
  return numberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(minor / 10 ** digits)
}

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }

/** A date, and its value for the machine. A day with no time keeps its day in each time zone. */
export function formatDate(
  value: Date | number | string,
  locale?: Intl.LocalesArgument,
  options: Intl.DateTimeFormatOptions = DATE,
): { text: string; machine: string } | null {
  const date = dateValue(value)
  if (!date) return null
  const at = new Date(date.time)
  return date.day
    ? { text: dateFormat(locale, { ...options, timeZone: 'UTC' }).format(at), machine: at.toISOString().slice(0, 10) }
    : { text: dateFormat(locale, options).format(at), machine: at.toISOString() }
}
