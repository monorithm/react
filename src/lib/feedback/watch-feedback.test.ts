// The tests of test/watch-feedback.ts: it must see each way to start a haptic or a sound, or the tests that use it prove
// nothing.
import { describe, expect, it, vi } from 'vitest'
import { type FeedbackCall, watchFeedback } from '@monorithm/react/test/watch-feedback'

type Sound = { webkitAudioContext: typeof AudioContext }

const ways: [string, FeedbackCall, () => unknown][] = [
  ['a vibration', 'vibrate', () => navigator.vibrate(20)],
  ['an audio element', 'play', () => new Audio('/a.mp3').play()],
  ['a video element', 'play', () => document.createElement('video').play()],
  ['an audio context', 'AudioContext', () => new AudioContext()],
  ['an audio context with the old name', 'AudioContext', () => new (window as unknown as Sound).webkitAudioContext()],
]

describe('the watch of the feedback', () => {
  it('passes when nothing starts', () => {
    const feedback = watchFeedback()
    expect(feedback.calls).toEqual([])
    feedback.expectNone()
  })

  it.each(ways)('fails after %s', async (_, call, start) => {
    const feedback = watchFeedback()
    await start()
    expect(feedback.calls).toEqual([call])
    expect(() => feedback.expectNone()).toThrow('a component must not start a haptic or a sound')
  })

  it('sees a vibration through a navigator that a test replaces', () => {
    const feedback = watchFeedback()
    vi.stubGlobal('navigator', Object.create(navigator, { geolocation: { value: {} } }))
    navigator.vibrate(20)
    vi.unstubAllGlobals()
    expect(feedback.calls).toEqual(['vibrate'])
  })

  describe('at the end of the test', () => {
    const state = () => [navigator, HTMLMediaElement.prototype, globalThis].flatMap((target, i) => Object.entries(Object.getOwnPropertyDescriptors(target)).filter(([key]) => ['vibrate', 'play', 'AudioContext', 'webkitAudioContext'].includes(key)).map(([key, own]) => [i, key, own.value]))
    const first = state()

    it('changes the functions of the browser', () => {
      watchFeedback()
      expect(state()).toHaveLength(4)
    })

    it('puts them back', () => expect(state()).toEqual(first))
  })
})
