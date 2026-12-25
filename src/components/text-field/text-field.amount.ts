// The amount of a Text field of the type "amount" and of a Money field (contract: ir/contracts/text-field.json). The field
// shows the currency of the price. The locale sets the position of the symbol and the decimal sign (text-field/amount).
// The system stores the amount as an integer of the minor unit, with its ISO 4217 currency code (text-field/amount-store).

export interface MoneyFieldAffix {
  /** The symbol of the currency in the locale, for example "GH₵" or "€". */
  symbol: string
  /** The side of the symbol: before the number (start) or after it (end). */
  side: 'start' | 'end'
  /** The amount zero in the number format of the locale, with no symbol, for example "0.00" or "0,00". */
  sample: string
}

/** The symbol of the currency of the price, its side, and a sample in the number format of the locale. */
export function currencyAffix(currency: string, locale?: Intl.LocalesArgument): MoneyFieldAffix {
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

export interface MoneyFieldAmount {
  /** The integer of the minor unit, for example 2550 for 25.50. */
  minor: number
  /** The ISO 4217 currency code. */
  currency: string
}

/** The format of an amount in one locale, from Intl. */
interface AmountFormat {
  intl: Intl.NumberFormat
  /** The symbol and the code. The longer one is first, because one can be a part of the other: "S" and SOS, "AUD$" and AUD. */
  names: string[]
  /** The group sign of the amounts. It can be different from the group sign of the numbers, for example in Austria. */
  group: string | undefined
  /** The decimal sign of the amounts. A currency with no decimal digits has none. */
  decimal: string | undefined
  /** The count of decimal digits: 2 for EUR, 0 for JPY, and 3 for KWD (text-field/money-currency). */
  digits: number
  /** The minus sign comes after the digits, for example in Frisian. */
  minusAtEnd: boolean
}

const formats = new Map<string, AmountFormat>()

function formatOf(currency: string, locale?: Intl.LocalesArgument): AmountFormat {
  const key = `${currency} ${String(locale ?? '')}`
  const known = formats.get(key)
  if (known) return known
  const intl = new Intl.NumberFormat(locale, { style: 'currency', currency })
  const parts = intl.formatToParts(-1_234_567.5)
  const valueOf = (type: Intl.NumberFormatPartTypes) => parts.find((p) => p.type === type)?.value
  const format: AmountFormat = {
    intl,
    names: [simple(valueOf('currency') ?? currency), currency].sort((a, b) => b.length - a.length),
    group: valueOf('group'),
    decimal: valueOf('decimal'),
    digits: intl.resolvedOptions().maximumFractionDigits ?? 2,
    minusAtEnd: parts.findIndex((p) => p.type === 'minusSign') > parts.findIndex((p) => p.type === 'integer'),
  }
  formats.set(key, format)
  return format
}

/** The marks of the direction of a text. Intl puts them around an amount. */
const DIRECTION_MARKS = /[\u200e\u200f\u061c\u2066-\u2069]/gu

/** The text with no direction marks and with one type of space. Thus the symbol "F CFA" agrees with each type of space. */
const simple = (text: string): string => text.replace(DIRECTION_MARKS, '').replace(/\s+/gu, ' ').trim()

/** Removes the name of the currency from the start or the end. In the middle it is not clear: 5 EUR 50 is 5.50 in one country. */
function withoutName(text: string, name: string): string {
  if (text.startsWith(name)) return text.slice(name.length).trimStart()
  if (text.endsWith(name)) return text.slice(0, text.length - name.length).trimEnd()
  return text
}

/** The two minus signs of Intl: the hyphen and U+2212. */
const MINUS_AT_START = /^[-\u2212]\s*/u
const MINUS_AT_END = /\s*[-\u2212]$/u

/** The digits and the signs of an amount, and if it is negative. Null: a different character, or a sign at a wrong place. */
function readAmount(text: string, currency: string, format: AmountFormat): { plain: string; negative: boolean } | null {
  let rest = simple(text)
  let negative = false
  /** Takes one minus sign away. A second one stays, and then the text is not an amount. */
  const takeMinus = (sign: RegExp) => {
    if (negative || !sign.test(rest)) return
    negative = true
    rest = rest.replace(sign, '')
  }
  takeMinus(MINUS_AT_START)
  for (const name of format.names) rest = withoutName(rest, name)
  takeMinus(MINUS_AT_START)
  if (format.minusAtEnd) takeMinus(MINUS_AT_END)
  let plain = ''
  for (const ch of rest) {
    const digit = digitValue(ch)
    if (digit !== undefined) plain += String(digit)
    else if (ch === '.' || ch === ',' || ch === ' ') plain += ch
    // The signs that only divide groups: the apostrophes and the Arabic sign.
    else if (ch === "'" || ch === '\u2019') plain += "'"
    else if (ch === '\u066c') plain += 'g'
    // The signs that only divide decimals: the Arabic sign, and a special sign of the currency.
    else if (ch === '\u066b' || ch === format.decimal) plain += 'd'
    else return null
  }
  return { plain, negative }
}

/**
 * A whole amount with group signs. The signs are the same sign, with three digits after each of them. In India, the groups
 * before the last one have two digits. An amount does not start with a zero.
 */
const GROUPED = /^[1-9]\d{0,2}([.,' g])(?:\d{3}\1)*\d{3}$|^[1-9]\d?([.,' g])(?:\d{2}\2)+\d{3}$/

/** The position of the decimal sign, or -1. */
function decimalPosition(plain: string, format: AmountFormat): number {
  const signs = plain.replace(/\d/g, '')
  const last = signs.at(-1)
  // A sign that occurs two times divides groups. The spaces, the apostrophes, and the Arabic group sign always do.
  if (last === undefined || !'.,d'.includes(last) || signs.indexOf(last) !== signs.length - 1) return -1
  const at = plain.lastIndexOf(last)
  // The group sign of the locale that occurs alone can also be the decimal sign of a different keyboard. With three digits
  // after it, it is a group sign: 1,234. With a different count of digits, or with only zeros before it, it is a decimal
  // sign: 25,50 and 0,500.
  const group = last === format.group && signs.length === 1 && plain.length - at - 1 === 3 && /[1-9]/.test(plain.slice(0, at))
  return group ? -1 : at
}

/**
 * Converts the text of an amount to the integer of the minor unit (text-field/money-input). A negative amount has one minus
 * sign before it. The result is null for a text that is not an amount, for a text with two meanings, and for an amount with
 * too many decimal digits: it never rounds (text-field/money-no-round). It reads each text that formatMinor writes.
 */
export function parseMinor(text: string, currency: string, locale?: Intl.LocalesArgument): number | null {
  const format = formatOf(currency, locale)
  const read = readAmount(text, currency, format)
  if (!read || !/\d/.test(read.plain)) return null
  const { plain, negative } = read
  const at = decimalPosition(plain, format)
  const whole = at < 0 ? plain : plain.slice(0, at)
  const fraction = at < 0 ? '' : plain.slice(at + 1)
  if (!/^\d*$/.test(whole) && !GROUPED.test(whole)) return null
  if (fraction.length > format.digits) return null
  const minor = Number(`${whole.replace(/\D/g, '')}${fraction.padEnd(format.digits, '0')}`)
  if (!Number.isSafeInteger(minor)) return null
  // Zero has no sign.
  return negative && minor !== 0 ? -minor : minor
}

/** The parts of an amount without the symbol of the currency. */
const AMOUNT_PARTS = new Set<Intl.NumberFormatPartTypes>(['minusSign', 'integer', 'group', 'decimal', 'fraction', 'nan'])

/**
 * Writes an integer of the minor unit in the format of the locale, with no symbol: "1,234.50", "1.234,50", "-5.00"
 * (text-field/money-format). It gives the digits to Intl as a text, thus a large amount stays exact. For a number that is
 * not an integer, for example the result of 1.1 * 100, it writes NaN, as Intl does: it never rounds an amount.
 */
export function formatMinor(minor: number, currency: string, locale?: Intl.LocalesArgument): string {
  const { intl, digits } = formatOf(currency, locale)
  const all = String(Math.abs(minor)).padStart(digits + 1, '0')
  const exact = `${minor < 0 ? '-' : ''}${all.slice(0, all.length - digits)}${digits ? `.${all.slice(-digits)}` : ''}`
  return intl
    .formatToParts(Number.isSafeInteger(minor) ? (exact as `${number}`) : Number.NaN)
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
