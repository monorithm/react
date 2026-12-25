// The match of the combobox (combobox/match, combobox/match-sign): each word of the query must be in the path or in the
// name. Case, accents, and strokes do not change the result.
import type { ComboboxOption } from './combobox.types'

/**
 * The accents: the marks of Latin, Greek, and Cyrillic, the points of Hebrew, and the vowel signs of Arabic. In the other
 * scripts, a mark is a letter: with no marks, two different words of Hindi or of Thai are the same text.
 */
const MARKS = /(?=\p{M})[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670]/gu
/** The signs that a reader cannot see: a mark for the direction from a paste, or a joiner in a name of Persian or of Hindi. */
const HIDDEN = /\p{Cf}/gu
/**
 * The plain letters for the letters that Unicode does not separate: a stroke, a hook, or two letters in one. The values are
 * those of the transform Latin-ASCII of CLDR.
 */
const PLAIN: Record<string, string> = {
  '\u00df': 'ss', // sharp s
  '\u03c2': '\u03c3', // the sigma at the end of a word
  '\u00e6': 'ae',
  '\u0153': 'oe',
  '\u00f0': 'd', // eth
  '\u00fe': 'th', // thorn
  '\u00f8': 'o', // o with a stroke
  '\u0111': 'd', // d with a stroke
  '\u0127': 'h', // h with a stroke
  '\u0131': 'i', // i with no dot
  '\u0142': 'l', // l with a stroke
  '\u014b': 'n', // eng
  '\u0167': 't', // t with a stroke
  '\u0253': 'b', // letters with a hook, and the open vowels, of the languages of West Africa
  '\u0254': 'o',
  '\u0256': 'd',
  '\u0257': 'd',
  '\u025b': 'e',
  '\u0263': 'g',
  '\u0272': 'n',
  '\u028b': 'v',
  '\u0192': 'f',
  '\u0199': 'k',
  '\u01b4': 'y',
}
const SPECIAL = new RegExp(`[${Object.keys(PLAIN).join('')}]`, 'g')

/** A text with no case, no accents, and no strokes. A wide or a narrow letter is the same as the usual letter. */
export const fold = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(HIDDEN, '')
    .replace(MARKS, '')
    .toLowerCase()
    .replace(SPECIAL, (letter) => PLAIN[letter] ?? letter)

/** The words of a query, with no case, no accents, and no strokes. */
export const words = (query: string): string[] => fold(query).split(/\s+/).filter(Boolean)

/**
 * The place of a name in the result (combobox/match): the full query, the start of the name, a part of the name, and no part
 * of it. Thus "India" and Enter do not select the British Indian Ocean Territory. The query is the text of `words`.
 */
export function placeOf(name: string, query: readonly string[]): 0 | 1 | 2 | 3 {
  const [text, wanted] = [words(name).join(' '), query.join(' ')]
  return text === wanted ? 0 : text.startsWith(wanted) ? 1 : text.includes(query[0] ?? '') ? 2 : 3
}

/** The options that match the query, in the sequence of `placeOf`. In one place, the sequence of the app stays. */
export function matchOptions(options: readonly ComboboxOption[], query: string): readonly ComboboxOption[] {
  const parts = words(query)
  if (parts.length === 0) return options
  const places: [ComboboxOption[], ComboboxOption[], ComboboxOption[], ComboboxOption[]] = [[], [], [], []]
  for (const option of options) {
    const text = fold([option.path, option.label, option.detail, option.keywords].filter(Boolean).join(' '))
    if (!parts.every((word) => text.includes(word))) continue
    // A word that does not show counts as a name only when it is the full query: "UK" gives the United Kingdom, then Ukraine.
    const place = words(option.keywords ?? '').includes(parts.join(' ')) ? 0 : placeOf(option.label, parts)
    places[place].push(option)
  }
  return places.flat()
}

export interface MatchPart {
  text: string
  /** The part matches a word of the query. */
  hit: boolean
}

/** The characters that a reader sees: a letter with its marks. */
const CHARACTERS = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/** The parts of a name, for the bold part (combobox/match-sign). The parts together are the full name. */
export function matchParts(label: string, query: string): MatchPart[] {
  // The folded text, and the position in the name for each of its characters: a folded character can be longer.
  let folded = ''
  const at: number[] = []
  let position = 0
  for (const { segment } of CHARACTERS.segment(label)) {
    const next = fold(segment)
    for (let i = 0; i < next.length; i++) at.push(position)
    folded += next
    position += segment.length
  }
  const hits = new Array<boolean>(label.length).fill(false)
  for (const word of words(query)) {
    const start = folded.indexOf(word)
    if (start < 0) continue
    // The end is the start of the next character. Thus a vowel sign stays with its letter, and a character that gives two
    // letters is bold also when the query has only the first one.
    const last = at[start + word.length - 1] ?? 0
    hits.fill(true, at[start] ?? 0, at.find((position) => position > last) ?? label.length)
  }
  const parts: MatchPart[] = []
  for (let i = 0; i < label.length; i++) {
    const last = parts.at(-1)
    if (last && last.hit === hits[i]) last.text += label[i]
    else parts.push({ text: label[i] as string, hit: hits[i] === true })
  }
  return parts
}
