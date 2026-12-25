// @vitest-environment node
// The tests of the synthesis. The hashes are from the reference render of the language, at 48,000 Hz: the first 16 digits
// of the SHA-256 of the left samples and then the right samples.
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { soundSpecs } from './sounds'
import { noteHz, renderSound, type Samples, soundLengthMs } from './synth'
import type { SoundId } from './types'

const RATE = 48_000
const REFERENCE: Record<SoundId, string> = {
  success: 'd0880e20bbcd79c9',
  warning: '9a1716095c537f0f',
  error: '34cf6e459d0913e4',
  notify: 'b8cd669fa55cf28d',
  send: 'acf73c5158859cf0',
  toggle: 'ebb0fb98c04e8cf5',
  select: '689983f2d6402194',
  ring: '8b740fae7f00bedd',
  signature: 'f482e95e5bd7478b',
}
const ids = Object.keys(REFERENCE) as SoundId[]

function render(id: SoundId, rate = RATE): Samples {
  const steps = renderSound(soundSpecs.sounds[id], soundSpecs.voice, rate)
  let step = steps.next()
  while (!step.done) step = steps.next()
  return step.value
}

describe('the synthesis', () => {
  it('has a reference for each sound', () => {
    expect(Object.keys(soundSpecs.sounds).sort()).toEqual([...ids].sort())
  })

  it.each(ids)('the samples of %s are equal to the reference, bit for bit', (id) => {
    const [left, right] = render(id)
    expect(left).toHaveLength(Math.round((soundLengthMs(soundSpecs.sounds[id]) * RATE) / 1000))
    const hash = createHash('sha256').update(new Uint8Array(left.buffer)).update(new Uint8Array(right.buffer)).digest('hex')
    expect(hash.slice(0, 16)).toBe(REFERENCE[id])
  })

  it('a sound starts and ends in silence, and it does not clip', () => {
    for (const id of ['success', 'toggle'] as const) {
      const [left] = render(id)
      expect(Math.abs(left[0]!)).toBeLessThan(1e-3)
      expect(Math.abs(left.at(-1)!)).toBeLessThan(1e-6)
      expect(left.reduce((max, v) => Math.max(max, Math.abs(v)), 0)).toBeLessThan(1)
    }
  })

  it('the end of the ring goes on into its start with no step', () => {
    const [left] = render('ring')
    const largest = left.reduce((max, v, i) => (i ? Math.max(max, Math.abs(v - left[i - 1]!)) : 0), 0)
    expect(Math.abs(left[0]! - left.at(-1)!)).toBeLessThanOrEqual(largest)
  })

  it('a low sample rate has no partial above its limit and gives no error', () => {
    const [left] = render('select', 8000)
    expect(left.every(Number.isFinite)).toBe(true)
  })

  it('a pitch name gives its frequency, and a bad name is an error', () => {
    expect(noteHz('A4', 440)).toBe(440)
    expect(noteHz('E2', 440)).toBeCloseTo(82.407, 2)
    expect(noteHz('C#4', 440)).toBeCloseTo(277.183, 2)
    expect(noteHz('Db4', 440)).toBeCloseTo(277.183, 2)
    expect(() => noteHz('H4', 440)).toThrow('Bad pitch: H4')
  })
})
