// The tests of the texts of a component.
import { describe, expect, it } from 'vitest'
import { withMessages } from './with-messages'

const english = { next: 'Next', count: (n: number) => `${n} items` }

describe('the texts of a component', () => {
  it('are the texts of the app, and the default for each text that the app does not give', () => {
    expect(withMessages(english, undefined)).toEqual(english)
    expect(withMessages(english, { next: 'Weiter' })).toEqual({ next: 'Weiter', count: english.count })
  })
  it('have the default for a translation that is missing, and an empty text of the app stays', () => {
    const texts = withMessages(english, { next: undefined, count: undefined })
    expect([texts.next, texts.count(2)]).toEqual(['Next', '2 items'])
    expect(withMessages(english, { next: '' }).next).toBe('')
  })
  it('do not change the default texts', () => {
    withMessages(english, { next: 'Weiter' })
    expect(english.next).toBe('Next')
  })
})
