// The match of a search: the text of the user, and the texts that contain it. Each component with a search uses it: the
// combobox, the command menu, the locale picker, and the data table. Case, accents, and strokes do not change the result.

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

export interface MatchPart {
  text: string
  /** The part matches the query. */
  hit: boolean
}

/** The characters that a reader sees: a letter with its marks. */
const CHARACTERS = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/**
 * The parts of a text, for the mark of the match. The parts together are the full text. The query is the text of the user:
 * each of its words is a match. For a search that finds something different, give the list of the folded texts to mark.
 */
export function matchParts(label: string, query: string | readonly string[]): MatchPart[] {
  // The folded text, and the position in the label for each of its characters: a folded character can be longer.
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
  for (const word of typeof query === 'string' ? words(query) : query) {
    const start = folded.indexOf(word)
    if (start < 0) continue
    // The end is the start of the next character. Thus a vowel sign stays with its letter, and a character that gives two
    // letters is a match also when the query has only the first one.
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
