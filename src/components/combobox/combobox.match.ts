// The match of the combobox (combobox/match, combobox/match-sign): each word of the query must be in the path or in the
// name. Case and accents do not change the result.
import type { ComboboxOption } from './combobox.types'

const MARKS = /\p{M}/gu

/** A text with no case and no accents. */
export const fold = (text: string): string => text.normalize('NFD').replace(MARKS, '').toLowerCase()

/** The words of a query, with no case and no accents. */
export const words = (query: string): string[] => fold(query).split(/\s+/).filter(Boolean)

/** The options that match the query. The options with a match in the name come first (combobox/match). */
export function matchOptions(options: readonly ComboboxOption[], query: string): readonly ComboboxOption[] {
  const parts = words(query)
  const first = parts[0]
  if (first === undefined) return options
  const inName: ComboboxOption[] = []
  const inPath: ComboboxOption[] = []
  for (const option of options) {
    const text = fold([option.path, option.label, option.detail, option.keywords].filter(Boolean).join(' '))
    if (!parts.every((word) => text.includes(word))) continue
    ;(fold(option.label).includes(first) ? inName : inPath).push(option)
  }
  return [...inName, ...inPath]
}

export interface MatchPart {
  text: string
  /** The part matches a word of the query. */
  hit: boolean
}

/** The parts of a name, for the bold part (combobox/match-sign). The parts together are the full name. */
export function matchParts(label: string, query: string): MatchPart[] {
  // The folded text, and the position in the name for each of its characters: a folded character can be longer.
  let folded = ''
  const at: number[] = []
  let position = 0
  for (const character of label) {
    const next = fold(character)
    for (let i = 0; i < next.length; i++) at.push(position)
    folded += next
    position += character.length
  }
  const hits = new Array<boolean>(label.length).fill(false)
  for (const word of words(query)) {
    const start = folded.indexOf(word)
    if (start < 0) continue
    // The end is the start of the next folded character: thus an accent after a character stays with it.
    hits.fill(true, at[start] ?? 0, at[start + word.length] ?? label.length)
  }
  const parts: MatchPart[] = []
  for (let i = 0; i < label.length; i++) {
    const last = parts.at(-1)
    if (last && last.hit === hits[i]) last.text += label[i]
    else parts.push({ text: label[i] as string, hit: hits[i] === true })
  }
  return parts
}
