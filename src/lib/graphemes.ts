// The count of characters as the reader sees them. The text field and the composer use it for their limit.

const segmenters = new Map<string, Intl.Segmenter>()

/** The count of grapheme clusters, not of code units: an emoji, or a letter with its accent, is one character. */
export function graphemes(text: string, locale?: Intl.LocalesArgument): number {
  const key = String(locale ?? '')
  let segmenter = segmenters.get(key)
  if (!segmenter) {
    segmenter = new Intl.Segmenter(locale, { granularity: 'grapheme' })
    segmenters.set(key, segmenter)
  }
  return Array.from(segmenter.segment(text)).length
}
