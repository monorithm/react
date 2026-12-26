// The sign of a negative number. The language writes the true minus sign, U+2212. Intl gives a hyphen in most locales. A
// form still sends the plain number, each field that reads a number accepts the two signs, and a copy has the hyphen.
import type { ClipboardEvent } from 'react'

const SIGNS: ReadonlySet<Intl.NumberFormatPartTypes> = new Set(['minusSign', 'exponentMinusSign'])

/**
 * The parts of a number with the true minus sign. Only the hyphen in the part of the sign changes: a mark for the direction
 * of the text stays, for example in Hebrew and in Arabic, and so does the sign of a locale that has its own.
 */
export const trueMinus = (parts: readonly Intl.NumberFormatPart[]): Intl.NumberFormatPart[] =>
  parts.map((part) => (SIGNS.has(part.type) ? { ...part, value: part.value.replace('-', '\u2212') } : part))

const textOf = (parts: readonly Intl.NumberFormatPart[]): string => parts.map((part) => part.value).join('')
/** The digits of a number, with no sign and no other text. */
const digitsOf = (parts: readonly Intl.NumberFormatPart[]): string => textOf(parts.filter(({ type }) => type === 'integer' || type === 'fraction'))

/**
 * The text of a number, as `format.format` gives it, with the true minus sign. A number that is zero, also only after it is
 * rounded, has no sign: Intl writes "-0" for -0.4 with no decimals.
 */
export function numberText(format: Intl.NumberFormat, value: number): string {
  const text = format.format(value)
  const isNegative = value < 0 || Object.is(value, -0)
  // The parts need more time than the text, and most numbers have no sign.
  if (!isNegative && !text.includes('-')) return text
  const parts = format.formatToParts(value)
  const zero = format.formatToParts(0)
  // The app can ask for a sign before each number. A fall that is rounded to zero gets no plus sign: it is not a rise.
  if (isNegative && digitsOf(parts) === digitsOf(zero)) return textOf(zero.filter(({ type }) => type !== 'plusSign'))
  return textOf(trueMinus(parts))
}

/** The sign first, before a number or before a short name: "-5", "-US$5", "-F CFA 5", "-%5". Not "-" alone. */
const SIGN_FIRST = /^([\p{Cf}\s]*)-(?!\s+\p{L})(?=[^\p{Nd}-]{0,10}\p{Nd})/u
/**
 * The currency or the unit first, as in Dutch and in the formats of Switzerland: "\u20ac -5", "$-5", "CHF-5". With no space and
 * no sign of a currency, only the codes that these formats often have: a text such as "TOP-10" is not an amount, and TOP is
 * also the code of a currency.
 */
const NAME_FIRST = /^([^\p{Nd}-]{0,10}(?:\s|\p{Sc}\p{L}{0,2}|CHF|Fr\.|EUR|USD|GBP))-(?=\p{Nd})/u
/** The sign last, as in Frisian: "\u20ac 5,00-". In "\u20ac 5,-" the hyphen tells that there are no cents. */
const SIGN_LAST = /^([^\p{Nd}-]{0,3}\p{Sc}\s*\p{Nd}(?:[\p{Nd}.,]*\p{Nd})?)-$/u

/**
 * The sign of a number after the first one, directly before the number or its currency: "-5 (-3%)", "-US$5 to -US$3",
 * "-R$ 5 (-R$ 3)", "-F CFA 5 (-F CFA 3)", "CHF-5 (CHF-3)".
 */
const SIGN_LATER = /(?<![\p{L}\p{Nd}-](?<!CHF|EUR|USD|GBP))-(?=(?:%|\p{L}*\p{Sc}\s?|\p{L}[\p{L}.\s]{0,8}\s)?\p{Nd})/gu

/**
 * A number that the app wrote as a text, with the true minus sign. Other texts stay, for example a code or a date. When the
 * first number has the sign, each negative number after it gets the same sign.
 */
export function textWithTrueMinus(text: string): string {
  const first = [SIGN_FIRST, NAME_FIRST, SIGN_LAST].reduce((now, sign) => now.replace(sign, '$1\u2212'), text)
  return first.includes('\u2212') ? first.replace(SIGN_LATER, '\u2212') : first
}

/** The true minus sign of a number in a text, before the number or directly after it. Not the sign of a subtraction. */
export const TRUE_MINUS = /(?<!\p{Nd}\s*)\u2212(?=[^\p{Nd}\u2212]{0,10}\p{Nd})|(?<=\p{Nd})\u2212$/gu

/**
 * Gives a copy of a part of a field the hyphen for the true minus sign: a spreadsheet and most programs read only the hyphen
 * as the sign of a number. Use it as the onCopy and the onCut of the field. For a box with numbers, use usePlainCopy.
 */
export function copyPlainMinus(event: ClipboardEvent<HTMLElement>): void {
  const input = event.currentTarget as HTMLInputElement
  const page = input.ownerDocument
  const part = input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0)
  // A disabled field does not get the focus. In Chrome, only the selection of the page then has the text.
  const text = input.disabled && !part ? String(page.getSelection()) : part
  const plain = text.replace(TRUE_MINUS, '-')
  const isCut = event.type === 'cut'
  if (plain === text || (isCut && input.matches(':read-only'))) return
  event.clipboardData.setData('text/plain', plain)
  event.preventDefault()
  // The browser deletes the text, as the user does with a key. Thus the field gets the change, and Undo brings the text back.
  if (isCut) page.execCommand('delete')
}

/**
 * The look of a negative number in a line that wraps. A browser can end a line between the true minus sign and the sign of a
 * currency, and the next line then shows a positive amount. With this look, the number goes to the next line in one piece. A
 * number that is wider than its line fills the line before it wraps, thus the sign stays next to the first digits.
 */
export const ONE_PIECE = 'inline-block max-w-full break-all'
