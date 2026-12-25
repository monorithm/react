// Watches each way to start a haptic or a sound. Use it in the test of a clause "no direct feedback": a component sends a
// moment only, and the app decides the feedback.
import { expect, onTestFinished } from 'vitest'
import { FakeAudioContext } from './fake-audio'

export type FeedbackCall = 'vibrate' | 'play' | 'AudioContext'

export interface FeedbackWatch {
  /** The calls until now, in their sequence. */
  readonly calls: readonly FeedbackCall[]
  /** Fails if a vibration, an audio or video element, or an audio context started after watchFeedback(). */
  expectNone(): void
}

/** Puts a value on an object. The result puts the first state back. */
function replace(target: object, key: string, value: unknown): () => void {
  const first = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, writable: true, value })
  return () => {
    if (first) Object.defineProperty(target, key, first)
    else Reflect.deleteProperty(target, key)
  }
}

/**
 * Call it in the test, before the component renders. It ends with the test. No call makes a haptic or a sound.
 *
 *     const feedback = watchFeedback()
 *     // render the component and use it
 *     feedback.expectNone()
 */
export function watchFeedback(): FeedbackWatch {
  const calls: FeedbackCall[] = []
  class WatchedAudioContext extends FakeAudioContext {
    constructor(options?: AudioContextOptions) {
      super(options)
      calls.push('AudioContext')
    }
  }
  const undo = [
    replace(navigator, 'vibrate', () => calls.push('vibrate') > 0),
    replace(HTMLMediaElement.prototype, 'play', async () => {
      calls.push('play')
    }),
    replace(globalThis, 'AudioContext', WatchedAudioContext),
    replace(globalThis, 'webkitAudioContext', WatchedAudioContext),
  ]
  onTestFinished(() => {
    for (const restore of undo.reverse()) restore()
  })
  return { calls, expectNone: () => expect(calls, 'a component must not start a haptic or a sound').toEqual([]) }
}
