// The tests of the content of an optional part.
import { describe, expect, it } from 'vitest'
import { isEmpty } from './is-empty'

describe('the content of an optional part', () => {
  it('is empty when nothing shows on the screen', () => {
    expect([undefined, null, false, true, ''].map(isEmpty)).toEqual([true, true, true, true, true])
  })
  it('is not empty for the number 0, a text, an element, or a list', () => {
    expect([0, ' ', 'late', <b key="b">late</b>, ['late']].map(isEmpty)).toEqual([false, false, false, false, false])
  })
})
