// The tests of the match of a search. The tests of the combobox examine each letter (combobox/match).
import { describe, expect, it } from 'vitest'
import { fold, matchParts, words } from './match'

const hits = (text: string, query: string | readonly string[]) => matchParts(text, query).filter((part) => part.hit).map((part) => part.text)

describe('the match of a search', () => {
  it('has no case, no accents, and no strokes', () => {
    expect(['Caf\u00e9', '\u0141\u00f3d\u017a', 'S\u00f8rby', 'Stra\u00dfe'].map(fold)).toEqual(['cafe', 'lodz', 'sorby', 'strasse'])
    expect(words('  Caf\u00e9  \u0141\u00f3d\u017a ')).toEqual(['cafe', 'lodz'])
  })

  it('marks each word of a query, or the texts of a list, in the original text', () => {
    expect(matchParts('Caf\u00e9 \u0141\u00f3d\u017a', 'lod')).toEqual([{ text: 'Caf\u00e9 ', hit: false }, { text: '\u0141\u00f3d', hit: true }, { text: '\u017a', hit: false }])
    expect(hits('Green Field School', 'school green')).toEqual(['Green', 'School'])
    expect(hits('Green Field School', ['green field'])).toEqual(['Green Field'])
    expect(hits('Green Field School', ['field green'])).toEqual([])
    expect(matchParts('Green', [])).toEqual([{ text: 'Green', hit: false }])
  })
})
