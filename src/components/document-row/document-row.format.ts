// The texts of a file: its type, its size, and the two parts of its name. The file upload and the document viewer use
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

/**
 * document-row/name-cut: the two parts of a file name. The layout cuts the end of the first part. The second part has
 * the last characters and the extension, and the layout always shows it.
 */
export function splitFileName(name: string): [start: string, end: string] {
  const [, base = name, extension = ''] = EXTENSION.exec(name) ?? []
  // A character that a person sees can have more than one code unit, for example a letter with an accent or an emoji.
  const letters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(base)].map((s) => s.segment)
  const cut = Math.max(0, letters.length - KEPT)
  return [letters.slice(0, cut).join(''), letters.slice(cut).join('') + extension]
}

const UNITS = ['kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const

export interface SizeOptions {
  locale?: Intl.LocalesArgument
  /** Rounds up. Thus the size of a file that is a small amount more than the limit does not show the limit. */
  up?: boolean
}

/** The unit for an amount: 1 KB is 1,000 bytes, and 1 MB is 1,000,000 bytes. */
function unitOf(bytes: number): { unit: (typeof UNITS)[number]; divisor: number } {
  const power = Math.min(UNITS.length, Math.max(1, Math.floor(Math.log10(Math.max(bytes, 1)) / 3)))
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

/** The amount of an upload in the unit of the total: ["96", "240 KB"]. */
export function formatAmount(loaded: number, total: number, { locale }: SizeOptions = {}): [loaded: string, total: string] {
  const { divisor } = unitOf(total)
  const done = Math.min(loaded, total) / divisor
  return [new Intl.NumberFormat(locale, { ...digits(total / divisor), roundingMode: 'floor' }).format(done), formatFileSize(total, { locale })]
}

/** The percentage of an upload. It rounds down: 99.6 % is "99%" (document-row/not-done). */
export const formatPercent = (fraction: number, locale?: Intl.LocalesArgument): string =>
  new Intl.NumberFormat(locale, { style: 'percent', roundingMode: 'floor' }).format(Math.min(Math.max(fraction, 0), 1))
