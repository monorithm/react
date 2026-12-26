// The amount of a Text field of the type "amount" and of a Money field (contract: ir/contracts/text-field.json). The field
// shows the currency of the price. The locale sets the position of the symbol and the decimal sign (text-field/amount).
// The system stores the amount as an integer of the minor unit, with its ISO 4217 currency code (text-field/amount-store).

import { minorDigits } from '@monorithm/react/lib/minor-unit'
import { trueMinus } from '@monorithm/react/lib/true-minus'

export interface MoneyFieldAffix {
  /** The symbol of the currency in the locale, for example "GH\u20b5" or "\u20ac". */
  symbol: string
  /** The side of the symbol: before the number (start) or after it (end). */
  side: 'start' | 'end'
  /** The amount zero in the number format of the locale, with no symbol, for example "0.00" or "0,00". */
  sample: string
}

/** The symbol of the currency of the price, its side, and a sample in the number format of the locale. */
export function currencyAffix(currency: string, locale?: Intl.LocalesArgument): MoneyFieldAffix {
  const parts = formatOf(currency, locale).intl.formatToParts(0)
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

/** The value of a digit of each script, for example 5 for "5", "\u0665", and "\u096b" (text-field/digits). */
function digitValue(ch: string): number | undefined {
  if (!/\p{Nd}/u.test(ch)) return undefined
  // The digits of a script are a run of ten code points, from zero to nine.
  let start = ch.codePointAt(0) as number
  while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start -= 1
  return ((ch.codePointAt(0) as number) - start) % 10
}

export interface MoneyFieldAmount {
  /** The integer of the minor unit, for example 2550 for 25.50. */
  minor: number
  /** The ISO 4217 currency code. */
  currency: string
}

/** The signs of the amounts of a locale. They can be different from the signs of its numbers, for example in Austria. */
interface Signs {
  group: string | undefined
  decimal: string | undefined
}

/** The format of an amount in one locale, from Intl. */
interface AmountFormat {
  intl: Intl.NumberFormat
  /** The symbol and the code. The longer one is first, because one can be a part of the other: "S" and SOS, "AUD$" and AUD. */
  names: string[]
  /** The signs with the digits of the locale. */
  own: Signs
  /** The signs with the Latin digits. A user in Kuwait writes 25,000 with them, and the locale writes the Arabic signs. */
  latin: Signs
  /** The count of decimal digits in ISO 4217: 2 for EUR, 0 for JPY, and 3 for KWD (text-field/money-currency). */
  digits: number
  /** The minus sign comes after the digits, for example in Frisian. */
  minusAtEnd: boolean
}

const formats = new Map<string, AmountFormat>()

function formatOf(currency: string, locale?: Intl.LocalesArgument): AmountFormat {
  const key = `${currency} ${String(locale ?? '')}`
  const known = formats.get(key)
  if (known) return known
  const digits = minorDigits(currency)
  const style = { style: 'currency', currency } as const
  // Two decimal digits or more: thus a currency with no decimal digits also tells the decimal sign of the locale.
  const parts = (more?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, { ...style, minimumFractionDigits: Math.max(digits, 2), maximumFractionDigits: Math.max(digits, 2), ...more }).formatToParts(-1_234_567.5)
  const signs = (from: Intl.NumberFormatPart[]): Signs => ({
    group: from.find((p) => p.type === 'group')?.value,
    decimal: from.find((p) => p.type === 'decimal')?.value,
  })
  const own = parts()
  const symbol = simple(own.find((p) => p.type === 'currency')?.value ?? currency)
  const format: AmountFormat = {
    intl: new Intl.NumberFormat(locale, { ...style, minimumFractionDigits: digits, maximumFractionDigits: digits }),
    // The period at the end of a symbol is optional: "50 kr." and "50 kr" are the same amount.
    names: [...new Set([symbol, symbol.replace(/\.$/, ''), currency])].sort((a, b) => b.length - a.length),
    own: signs(own),
    latin: signs(parts({ numberingSystem: 'latn' })),
    digits,
    minusAtEnd: own.findIndex((p) => p.type === 'minusSign') > own.findIndex((p) => p.type === 'integer'),
  }
  formats.set(key, format)
  return format
}

/**
 * The characters that a user cannot see: the marks of the direction of a text, and spaces with no width. Intl and some
 * programs put them around an amount. U+202E is not here: it shows the digits in the opposite sequence.
 */
const INVISIBLE = /[\u200b-\u200f\u061c\u202a-\u202d\u2060\u2066-\u2069\ufeff]/gu
/** The full-width forms of the ASCII characters and of the signs of the currencies, for example from a Japanese keyboard. */
const FULL_WIDTH = /[\uff01-\uff5e\uffe0-\uffe6]/gu

/** The text with no invisible characters, with one type of space, and with one form of each sign: "F CFA", "\u00a5". */
const simple = (text: string): string =>
  text
    .replace(INVISIBLE, '')
    .replace(FULL_WIDTH, (ch) => ch.normalize('NFKC'))
    .replace(/\s+/gu, ' ')
    .trim()

/** Removes the name of the currency from the start or the end. In the middle it is not clear: 5 EUR 50 is 5.50 in one country. */
function withoutName(text: string, name: string): string {
  if (text.startsWith(name)) return text.slice(name.length).trimStart()
  for (const end of [name, `${name}.`]) if (text.endsWith(end)) return text.slice(0, -end.length).trimEnd()
  return text
}

/** The two minus signs of Intl: the hyphen and U+2212. */
const MINUS_AT_START = /^[-\u2212]\s*/u
/** Directly after a digit. In 50,- the hyphen tells that there are no cents. */
const MINUS_AT_END = /(\p{Nd})\s*[-\u2212]$/u

/** The digits and the signs of an amount. */
interface Reading {
  /** The digits in Latin, with the signs: a point, a comma, a space, an apostrophe, g (only groups), and d (only decimals). */
  plain: string
  negative: boolean
  /** The signs that the user can mean with these digits. */
  signs: Signs
}

/** The digits and the signs of a text with no name of a currency. Null: a different character. */
function readSigns(text: string, negative: boolean, format: AmountFormat): Reading | null {
  let plain = ''
  let latin = true
  for (const ch of text) {
    const digit = digitValue(ch)
    if (digit !== undefined) {
      plain += String(digit)
      latin &&= ch >= '0' && ch <= '9'
    } else if (ch === '.' || ch === ',' || ch === ' ') plain += ch
    // The signs that only divide groups: the apostrophes, the Arabic sign, and a special sign of the locale.
    else if (ch === "'" || ch === '\u2019') plain += "'"
    else if (ch === '\u066c' || ch === format.own.group || ch === format.latin.group) plain += 'g'
    // The signs that only divide decimals: the Arabic sign, and a special sign of the currency.
    else if (ch === '\u066b' || ch === format.own.decimal || ch === format.latin.decimal) plain += 'd'
    else return null
  }
  return { plain, negative, signs: latin ? format.latin : format.own }
}

/**
 * A text can have two meanings when a point comes directly after a name that ends with a letter: in "Rs.50", the point is a
 * part of the name, and in "EUR.50" it is a decimal sign. The result has each reading.
 */
function readings(text: string, format: AmountFormat): Reading[] {
  let rest = simple(text)
  let negative = false
  /** Takes one minus sign away. A second one stays, and then the text is not an amount. */
  const takeMinus = (sign: RegExp, kept = '') => {
    if (negative || !sign.test(rest)) return
    negative = true
    rest = rest.replace(sign, kept)
  }
  takeMinus(MINUS_AT_START)
  let dotted = false
  for (const name of format.names) {
    const before = rest
    rest = withoutName(rest, name)
    dotted ||= rest !== before && before.startsWith(`${name}.`) && !/\p{Sc}$/u.test(name)
  }
  takeMinus(MINUS_AT_START)
  if (format.minusAtEnd) takeMinus(MINUS_AT_END, '$1')
  const texts = dotted ? [rest, rest.slice(1).trimStart()] : [rest]
  return texts.map((one) => readSigns(one, negative, format)).filter((one) => one !== null)
}

/**
 * A whole amount with group signs. The signs are the same sign, with three digits after each of them. In India, the groups
 * before the last one have two digits. An amount does not start with a zero.
 */
const GROUPED = /^[1-9]\d{0,2}([.,' g])(?:\d{3}\1)*\d{3}$|^[1-9]\d?([.,' g])(?:\d{2}\2)+\d{3}$/

/** The position of the decimal sign, or -1 for an amount with no decimal digits. Null: the sign can have two meanings. */
function decimalPosition({ plain, signs: { group, decimal } }: Reading): number | null {
  const signs = plain.replace(/\d/g, '')
  const last = signs.at(-1)
  // A sign that occurs two times divides groups. The spaces, the apostrophes, and the Arabic group sign always do.
  if (last === undefined || !'.,d'.includes(last) || signs.indexOf(last) !== signs.length - 1) return -1
  const at = plain.lastIndexOf(last)
  // A sign that occurs alone, with three digits after it: 1,234. With a different count of digits, or with only zeros before
  // it, it can only be a decimal sign: 25,50 and 0,500.
  const isOpen = last !== 'd' && signs.length === 1 && plain.length - at - 1 === 3 && /[1-9]/.test(plain.slice(0, at))
  if (!isOpen || last === decimal) return at
  return last === group ? -1 : null
}

function minorOf(reading: Reading, currency: string, locale: Intl.LocalesArgument, format: AmountFormat): number | null {
  const { digits } = format
  const { plain, negative } = reading
  const at = decimalPosition(reading)
  if (at === null || !/\d/.test(plain)) return null
  const whole = at < 0 ? plain : plain.slice(0, at)
  const fraction = at < 0 ? '' : plain.slice(at + 1)
  if (fraction.length > digits) return null
  const minor = Number(`${whole.replace(/\D/g, '')}${fraction.padEnd(digits, '0')}`)
  if (!Number.isSafeInteger(minor)) return null
  // Zero has no sign.
  const signed = negative && minor !== 0 ? -minor : minor
  if (/^\d*$/.test(whole) || GROUPED.test(whole)) return signed
  // A locale can have different groups, for example groups of two digits. The field reads each amount that it writes.
  const written = readings(formatMinor(signed, currency, locale), format)[0]?.plain
  return written?.slice(0, digits ? -digits - 1 : undefined) === whole ? signed : null
}

/**
 * Converts the text of an amount to the integer of the minor unit (text-field/money-input). A negative amount has one minus
 * sign before it. The result is null for a text that is not an amount, for a text with two meanings, and for an amount with
 * too many decimal digits: it never rounds (text-field/money-no-round). It reads each text that formatMinor writes.
 */
export function parseMinor(text: string, currency: string, locale?: Intl.LocalesArgument): number | null {
  const format = formatOf(currency, locale)
  const [one = null, two = null] = readings(text, format).map((reading) => minorOf(reading, currency, locale, format))
  // text-field/money-meaning: with two meanings, the field asks. It does not guess.
  if (one !== null && two !== null && one !== two) return null
  return one ?? two
}

/** The parts of an amount without the symbol of the currency. */
const AMOUNT_PARTS = new Set<Intl.NumberFormatPartTypes>(['minusSign', 'integer', 'group', 'decimal', 'fraction', 'nan'])

/**
 * Writes an integer of the minor unit in the format of the locale, with no symbol: "1,234.50", "1.234,50"
 * (text-field/money-format). It gives the digits to Intl as a text, thus a large amount stays exact. For a number that is not
 * an integer, for example the result of 1.1 * 100, it writes NaN, as Intl does: it never rounds an amount.
 *
 * It is the text of the money field, for a person: a negative amount has the true minus sign, U+2212 (text-field/money-minus).
 * parseMinor and parseAmount read this text, but Number() and most programs do not. For a file or a calculation, use the
 * integer with the code of its currency. When a file needs the decimals, take the group signs away and write the hyphen:
 * `formatMinor(-123450, 'EUR', 'en').replaceAll(',', '').replace('\u2212', '-')` is "-1234.50".
 */
export function formatMinor(minor: number, currency: string, locale?: Intl.LocalesArgument): string {
  const { intl, digits } = formatOf(currency, locale)
  const all = String(Math.abs(minor)).padStart(digits + 1, '0')
  const exact = `${minor < 0 ? '-' : ''}${all.slice(0, all.length - digits)}${digits ? `.${all.slice(-digits)}` : ''}`
  return trueMinus(intl.formatToParts(Number.isSafeInteger(minor) ? (exact as `${number}`) : Number.NaN))
    .filter((part) => AMOUNT_PARTS.has(part.type))
    .map((part) => part.value)
    .join('')
}

/**
 * Converts the text of an amount field to the stored value: the integer of the minor unit and the currency code
 * (text-field/amount-store). It accepts the Latin digits and the digits of the locale (text-field/digits), the group
 * sign, and the decimal sign of the locale. It returns null for a text that is not an amount.
 */
export function parseAmount(text: string, currency: string, locale?: Intl.LocalesArgument): MoneyFieldAmount | null {
  const minor = parseMinor(text, currency, locale)
  return minor === null ? null : { minor, currency }
}
