// The tests of the timing rule: the values of the language, the limits, and the two modes.
import { describe, expect, it } from 'vitest'
import { reducedTime, transitionTime } from './timing'

describe('the timing rule', () => {
  it('a change in place takes 150 ms', () => {
    expect(transitionTime(0)).toBe(150)
  })

  it('a push of 390 px takes 364 ms', () => {
    expect(transitionTime(390)).toBe(364)
  })

  it('each doubling of (1 + D / 8) adds 38 ms', () => {
    expect([8, 24, 56, 120].map((d) => transitionTime(d))).toEqual([188, 226, 264, 302])
  })

  it('a productive transition is 400 ms or less, and an expressive transition is 540 ms or less', () => {
    expect(transitionTime(100_000)).toBe(400)
    expect(transitionTime(100_000, 'expressive')).toBe(540)
    expect(transitionTime(Number.POSITIVE_INFINITY)).toBe(400)
  })

  it('an expressive transition takes 1.35 times the time', () => {
    expect(transitionTime(0, 'expressive')).toBe(203)
    expect(transitionTime(56, 'expressive')).toBe(356)
  })

  it('the time does not decrease when the travel increases', () => {
    const times = Array.from({ length: 200 }, (_, i) => transitionTime(i * 10))
    expect(times.every((t, i) => i === 0 || t >= (times[i - 1] as number))).toBe(true)
  })

  it('the direction of the travel has no effect, and a travel that is not a number is a change in place', () => {
    expect(transitionTime(-98)).toBe(transitionTime(98))
    expect(transitionTime(Number.NaN)).toBe(150)
  })

  it('reduced motion has a fade in of 150 ms and a fade out of 100 ms', () => {
    expect(reducedTime).toEqual({ in: 150, out: 100 })
  })
})
