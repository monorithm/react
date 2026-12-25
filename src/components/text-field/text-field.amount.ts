// The amount of a Text field of the type "amount" (contract: ir/contracts/text-field.json). The field shows the currency
// of the price. The locale sets the position of the symbol and the decimal sign (text-field/amount). The system stores
// the amount as an integer of the minor unit, with its ISO 4217 currency code (text-field/amount-store).

export interface CurrencyAffix {
  /** The symbol of the currency in the locale, for example "GH₵" or "€". */
  symbol: string
  /** The side of the symbol: before the number (start) or after it (end). */
  side: 'start' | 'end'
  /** The amount zero in the number format of the locale, with no symbol, for example "0.00" or "0,00". */
  sample: string
}

/** The symbol of the currency of the price, its side, and a sample in the number format of the locale. */
export function currencyAffix(currency: string, locale?: string): CurrencyAffix {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0)
  const at = (type: Intl.NumberFormatPartTypes) => parts.findIndex((p) => p.type === type)
  return {
    symbol: parts[at('currency')]?.value ?? currency,
    side: at('currency') < at('integer') ? 'start' : 'end',
    sample: parts
      .filter((p) => p.type === 'integer' || p.type === 'decimal' || p.type === 'fraction')
      .map((p) => p.value)
      .join(''),
  }
}

/** The value of a digit of each script, for example 5 for "5", "٥", and "५" (text-field/digits). */
function digitValue(ch: string): number | undefined {
  if (!/\p{Nd}/u.test(ch)) return undefined
  // The digits of a script are a run of ten code points, from zero to nine.
  let start = ch.codePointAt(0) as number
  while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start -= 1
  return ((ch.codePointAt(0) as number) - start) % 10
}

export interface StoredAmount {
  /** The integer of the minor unit, for example 2550 for 25.50. */
  minor: number
  /** The ISO 4217 currency code. */
  currency: string
}

/** The count of decimal digits of a currency: 2 for EUR, 0 for JPY, and 3 for KWD (text-field/money-currency). */
const fractionDigits = (currency: string): number => new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2

/** The signs that only divide groups or decimals, in each locale: the Arabic signs and the apostrophes. */
const DECIMAL_ONLY = '\u066b'
const GROUP_ONLY = "'\u2019\u066c"
/** The marks of the direction of a text. Intl puts them around an amount. */
const DIRECTION_MARKS = /[\u200e\u200f\u061c\u2066-\u2069]/gu

/** The text with Latin digits, and with "." and "," as its only signs besides "g" (group) and "d" (decimal). Null: a different character. */
function plainText(text: string, currency: string, locale?: string): string | null {
  const { symbol } = currencyAffix(currency, locale)
  let plain = ''
  for (const ch of text.replace(DIRECTION_MARKS, '').replace(symbol, '').replace(currency, '')) {
    const d = digitValue(ch)
    if (d !== undefined) plain += String(d)
    else if (/\s/u.test(ch)) continue
    else if (ch === '.' || ch === ',') plain += ch
    else if (DECIMAL_ONLY.includes(ch)) plain += 'd'
    else if (GROUP_ONLY.includes(ch)) plain += 'g'
    else return null
  }
  return plain
}

/**
 * Converts the text of an amount to the integer of the minor unit (text-field/money-input). It returns null for a text
 * that is not an amount, and for an amount with too many decimal digits: it never rounds (text-field/money-no-round).
 *
 * A group sign of the locale that occurs one time can also be the decimal sign of a different keyboard. With three digits
 * after it, it is a group sign: 1,234. With a different count of digits, it is a decimal sign: 25,50.
 */
export function parseMinor(text: string, currency: string, locale?: string): number | null {
  const plain = plainText(text, currency, locale)
  if (plain === null || !/\d/.test(plain)) return null
  const digits = fractionDigits(currency)
  const signs = plain.replace(/\d/g, '')
  const last = signs.at(-1)
  let decimalAt = -1
  if (last !== undefined && last !== 'g' && signs.indexOf(last) === signs.length - 1) {
    const at = plain.lastIndexOf(last)
    const after = plain.length - at - 1
    const localeGroup = new Intl.NumberFormat(locale).formatToParts(1_234_567).find((p) => p.type === 'group')?.value
    if (last !== localeGroup || signs.length > 1 || after !== 3) decimalAt = at
  }
  const whole = decimalAt < 0 ? plain : plain.slice(0, decimalAt)
  const fraction = decimalAt < 0 ? '' : plain.slice(decimalAt + 1)
  // The group signs of one amount are the same sign, with three digits after the last one. India has groups of two.
  if (!/^\d*$/.test(whole) && !/^\d{1,3}([.,g])(?:\d{2,3}\1)*\d{3}$/.test(whole)) return null
  if (fraction.length > digits) return null
  const minor = Number(`${whole.replace(/\D/g, '')}${fraction.padEnd(digits, '0')}`)
  return Number.isSafeInteger(minor) ? minor : null
}

/**
 * Writes an integer of the minor unit in the format of the locale, with no symbol: "1,234.50", "1.234,50"
 * (text-field/money-format). It gives the digits to Intl as a text, thus a large amount stays exact.
 */
export function formatMinor(minor: number, currency: string, locale?: string): string {
  const digits = fractionDigits(currency)
  const all = String(Math.abs(minor)).padStart(digits + 1, '0')
  const exact = `${minor < 0 ? '-' : ''}${all.slice(0, all.length - digits)}${digits ? `.${all.slice(-digits)}` : ''}` as `${number}`
  return new Intl.NumberFormat(locale, { style: 'currency', currency })
    .formatToParts(exact)
    .filter((p) => p.type === 'minusSign' || p.type === 'integer' || p.type === 'group' || p.type === 'decimal' || p.type === 'fraction')
    .map((p) => p.value)
    .join('')
}

/**
 * Converts the text of an amount field to the stored value: the integer of the minor unit and the currency code
 * (text-field/amount-store). It accepts the Latin digits and the digits of the locale (text-field/digits), the group
 * sign, and the decimal sign of the locale. It returns null for a text that is not an amount.
 */
export function parseAmount(text: string, currency: string, locale?: string): StoredAmount | null {
  const minor = parseMinor(text, currency, locale)
  return minor === null ? null : { minor, currency }
}
