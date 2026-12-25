// The texts of a file: its type, its size, and the parts of its name. The file upload and the document viewer use
// them too.

const EXTENSION = /^(.+)(\.[^.\s]{1,8})$/

/** The extension of a file name with no dot, in capital letters: "PDF". A name with no extension gives an empty text. */
export const fileType = (name: string): string => (EXTENSION.exec(name)?.[2] ?? '').slice(1).toUpperCase()

/** The images that a browser can show. An SVG file can hold a script, thus it is not in the list. */
const IMAGES = new Set(['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'AVIF'])

/** document-row/view: PDF files and images open in the viewer. */
export const isViewable = (type: string): boolean => type === 'PDF' || IMAGES.has(type)

/** The number of characters of the name that stay before the extension: "2026" in "statement...2026.pdf". */
const KEPT = 4

/** The number of characters that the first part keeps before its three dots. */
const SHOWN = 3

/** A name with this number of characters or less is never cut: the characters use less space than the dots save. */
const SHORT = 5

/** A letter of the Arabic script, which joins the letters of a word, or the line that makes a word longer. */
const JOINS = /^(?:(?=\p{L})\p{Script=Arabic}|\u0640)/u
/** The letters that do not join the letter after them, for example alef, dal, reh, and waw. */
const NOT_NEXT = /^[\u0621-\u0625\u0627\u0629\u062F-\u0632\u0648\u0671-\u0677\u0688-\u0699\u06C0\u06C3-\u06CB\u06CD\u06CF\u06D2\u06D3\u06D5\u06EE\u06EF\u0759-\u075B\u076B\u076C\u0771\u0773\u0774\u0778\u0779]/
/** The letters that do not join the letter before them. */
const NOT_BEFORE = /^[\u0621\u0674]/
/** The zero width joiner: a letter next to it has the form that it has in a word. */
const JOINER = '\u200d'

/** The zero width non-joiner after a letter: the writer does not join it to the next letter. */
const NON_JOINER = '\u200c'

/** The two letters join in a word. The browser does not join the letters of two elements. */
const isJoined = (before = '', next = ''): boolean =>
  JOINS.test(before) && !NOT_NEXT.test(before) && !before.includes(NON_JOINER) && JOINS.test(next) && !NOT_BEFORE.test(next)

export interface FileNameParts {
  /** The layout cuts the end of this part first, and shows three dots there. */
  start: string
  /** The last characters before the extension. The layout cuts them only when the start is at its minimum. */
  kept: string
  /** The extension with its dot. The layout does not cut it. */
  extension: string
  /** False for a short name. The layout then shows all its characters. */
  canCut: boolean
}

/**
 * document-row/name-cut: the parts of a file name. A name with no space for a start has no kept part: the layout then cuts
 * the name before the extension. Thus the three dots are always at the place of the cut.
 */
export function splitFileName(name: string): FileNameParts {
  const [, base = name, extension = ''] = EXTENSION.exec(name) ?? []
  // A character that a person sees can have more than one code unit, for example a letter with an accent or an emoji.
  const letters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(base)].map((s) => s.segment)
  const cut = letters.length > KEPT + SHOWN ? letters.length - KEPT : letters.length
  const joiner = isJoined(letters[cut - 1], letters[cut]) ? JOINER : ''
  return { start: letters.slice(0, cut).join('') + joiner, kept: joiner + letters.slice(cut).join(''), extension, canCut: letters.length > SHORT }
}

const UNITS = ['kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const

export interface SizeOptions {
  locale?: Intl.LocalesArgument
  /** Rounds up. Thus the size of a file that is a small amount more than the limit does not show the limit. */
  up?: boolean
}

/** The unit for an amount: 1 KB is 1,000 bytes, and 1 MB is 1,000,000 bytes. */
function unitOf(bytes: number): { unit: (typeof UNITS)[number]; divisor: number } {
  let power = 1
  // A value that rounds to 1,000 is 1 of the next unit.
  while (power < UNITS.length && Math.round(bytes / 1000 ** power) >= 1000) power += 1
  return { unit: UNITS[power - 1] ?? 'kilobyte', divisor: 1000 ** power }
}

const digits = (value: number, up?: boolean): Intl.NumberFormatOptions => ({
  // One digit after the point for a value less than 10, or when the value rounds up.
  maximumFractionDigits: value < 10 || up ? 1 : 0,
  roundingMode: up ? 'ceil' : 'halfExpand',
})

/** The size of a file in the language of the user: "240 KB", "1.4 MB". A file of less than 1 KB has 1 KB. */
export function formatFileSize(bytes: number, { locale, up }: SizeOptions = {}): string {
  const { unit, divisor } = unitOf(bytes)
  const value = bytes > 0 ? Math.max(bytes / divisor, unit === 'kilobyte' ? 1 : 0) : 0
  return (
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short', ...digits(value, up) })
      .formatToParts(value)
      // English writes kB. The language writes KB, as the operating systems do.
      .map((part) => (part.type === 'unit' && part.value === 'kB' ? 'KB' : part.value))
      .join('')
  )
}

/** The amount of an upload in the unit of the total: ["96", "240 KB"]. It rounds down, but the full amount is the total. */
export function formatAmount(loaded: number, total: number, { locale }: SizeOptions = {}): [loaded: string, total: string] {
  const { divisor } = unitOf(total)
  const options = digits(total / divisor)
  const done = new Intl.NumberFormat(locale, loaded < total ? { ...options, roundingMode: 'floor' } : options)
  return [done.format(Math.min(loaded, total) / divisor), formatFileSize(total, { locale })]
}

/**
 * document-row/not-done: the part of the upload that the row shows, from 0 to 0.99. The server can have each byte, but the
 * upload is complete only when the app gives the next state.
 */
export const uploadFraction = (loaded: number, total: number): number => (total > 0 ? Math.min(Math.max(loaded / total, 0), 0.99) : 0)

/** The percentage of an upload. It rounds down: 99.6 % is "99%" (document-row/not-done). */
export const formatPercent = (fraction: number, locale?: Intl.LocalesArgument): string =>
  new Intl.NumberFormat(locale, { style: 'percent', roundingMode: 'floor' }).format(Math.min(Math.max(fraction, 0), 1))
