// The match of the combobox (combobox/match, combobox/match-sign): each word of the query must be in the path or in the
// name. Case, accents, and strokes do not change the result.
import { fold, words } from '@monorithm/react/lib/match'
import type { ComboboxOption } from './combobox.types'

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
