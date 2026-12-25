// The tests of the haptic player: the exact patterns, the conditions of the page, and the rate limit.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHapticPlayer, type HapticPlayer } from './haptics'
import { feedback } from './table'

const RING_CYCLE = [250, 150, 250, 2350, 250, 150, 250, 2350]
const vibrate = vi.fn(() => true)
let player: HapticPlayer
let active = true
let visibility: DocumentVisibilityState = 'visible'

const define = (target: object, name: string, descriptor: PropertyDescriptor) => Object.defineProperty(target, name, { configurable: true, ...descriptor })

beforeEach(() => {
  vi.useFakeTimers()
  active = true
  visibility = 'visible'
  define(navigator, 'vibrate', { value: vibrate })
  define(navigator, 'userActivation', { get: () => ({ hasBeenActive: active, isActive: active }) })
  define(document, 'visibilityState', { get: () => visibility })
  player = createHapticPlayer(feedback)
})

afterEach(() => {
  vi.useRealTimers()
  vibrate.mockClear()
  for (const name of ['vibrate', 'userActivation']) Reflect.deleteProperty(navigator, name)
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('the haptics', () => {
  it('success and error have the exact patterns of the language', () => {
    player.play('success')
    vi.advanceTimersByTime(200)
    player.play('error')
    expect(vibrate.mock.calls).toEqual([[[20, 100, 30]], [[28, 62, 28, 62, 28]]])
  })

  it('all other patterns, except the ring, have no output on the web', () => {
    const silent = Object.entries(feedback.haptics.patterns).filter(([, p]) => p.web === null)
    expect(silent.map(([id]) => id)).toEqual(['tick', 'toggle-on', 'toggle-off', 'lift', 'arm', 'disarm', 'warning'])
    for (const [id] of silent) player.play(id as 'tick')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('the ring starts 100 ms after the moment, with one call for 5 cycles (30 s)', () => {
    player.play('ring')
    vi.advanceTimersByTime(99)
    expect(vibrate).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(vibrate.mock.calls).toEqual([[Array.from({ length: 5 }, () => RING_CYCLE).flat()]])
  })

  it('the ring stops on stopRing, also before it starts', () => {
    player.play('ring')
    vi.advanceTimersByTime(3000)
    player.stopRing()
    expect(vibrate).toHaveBeenLastCalledWith(0)
    vibrate.mockClear()
    vi.advanceTimersByTime(6000)
    player.play('ring')
    vi.advanceTimersByTime(50)
    player.stopRing()
    vi.advanceTimersByTime(1000)
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('no pattern interrupts the ring, and a pattern plays after its end', () => {
    player.play('ring')
    vi.advanceTimersByTime(2000)
    player.play('error')
    player.play('ring')
    expect(vibrate).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(28_100)
    player.play('error')
    expect(vibrate).toHaveBeenCalledTimes(2)
  })

  it('the same pattern does not play again in 1000 ms, and the dropped one does not play later', () => {
    player.play('success')
    vi.advanceTimersByTime(999)
    player.play('success')
    vi.advanceTimersByTime(5000)
    expect(vibrate).toHaveBeenCalledTimes(1)
    player.play('success')
    expect(vibrate).toHaveBeenCalledTimes(2)
  })

  it('in 50 ms, only a pattern of a higher priority plays', () => {
    player.play('success')
    vi.advanceTimersByTime(49)
    player.play('error')
    player.play('ring')
    vi.advanceTimersByTime(100)
    expect(vibrate.mock.calls.map(([p]: unknown[]) => (p === 0 ? 0 : (p as number[]).length))).toEqual([3, 0, 40])
  })

  it('there is no output before the first act of the user, on a hidden page, or with no Vibration API', () => {
    active = false
    player.play('success')
    active = true
    visibility = 'hidden'
    player.play('success')
    visibility = 'visible'
    Reflect.deleteProperty(navigator, 'vibrate')
    expect(() => player.play('success')).not.toThrow()
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('a page that goes out of view in the lead time gets no ring', () => {
    player.play('ring')
    visibility = 'hidden'
    vi.advanceTimersByTime(200)
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('setEnabled(false) stops the pattern that plays and drops the next one', () => {
    player.play('error')
    player.setEnabled(false)
    expect(vibrate).toHaveBeenLastCalledWith(0)
    vi.advanceTimersByTime(2000)
    player.play('success')
    expect(vibrate).toHaveBeenCalledTimes(2)
  })

  it('stop does not call vibrate when nothing plays', () => {
    player.stop()
    player.play('success')
    vi.advanceTimersByTime(150)
    player.stop()
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
})
