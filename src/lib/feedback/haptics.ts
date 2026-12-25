// The haptics on the web: navigator.vibrate with the patterns that have a web form (success, error, and ring). The rate
// limit drops a haptic. It never delays one.
import type { FeedbackTable, HapticId } from './types'

export interface HapticPlayer {
  play: (id: HapticId) => void
  /** False stops the output and drops each haptic after it. */
  setEnabled: (enabled: boolean) => void
  stopRing: () => void
  stop: () => void
}

const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' &&
  typeof navigator.vibrate === 'function' &&
  document.visibilityState === 'visible' &&
  // The browser stops a vibration before the first act of the user. A browser with no userActivation makes that decision.
  navigator.userActivation?.hasBeenActive !== false

const length = (pattern: number[]): number => pattern.reduce((sum, ms) => sum + ms, 0)

export function createHapticPlayer({ haptics, ring }: FeedbackTable, now: () => number = () => performance.now()): HapticPlayer {
  let enabled = true
  /** The end of the pattern that plays now. Its priority is not a hold: only the ring holds its priority. */
  let end = -Infinity
  let last = { at: -Infinity, priority: 0 }
  const lastOf = new Map<HapticId, number>()
  /** The timer of the ring: first the lead time, then the time of the pattern. */
  let ringTimer: ReturnType<typeof setTimeout> | undefined

  const stop = (): void => {
    clearTimeout(ringTimer)
    ringTimer = undefined
    // No call when nothing plays: the page can use vibrate for its own purpose.
    if (now() < end) navigator.vibrate(0)
    end = -Infinity
  }

  const start = (web: number[]): void => {
    navigator.vibrate(web)
    end = now() + length(web)
  }

  return {
    play(id) {
      const { web, priority, gapMs } = haptics.patterns[id]
      if (!web || !enabled || !canVibrate()) return
      const t = now()
      if (ringTimer !== undefined && priority <= haptics.patterns.ring.priority) return
      if (t - last.at < haptics.minGapMs && priority <= last.priority) return
      if (t - (lastOf.get(id) ?? -Infinity) < gapMs) return
      last = { at: t, priority }
      lastOf.set(id, t)
      if (id !== 'ring') return start(web)
      // The ring has one time origin for the haptic and the sound: a short time after the moment.
      stop()
      ringTimer = setTimeout(() => {
        if (!canVibrate()) {
          ringTimer = undefined
          return
        }
        start(web)
        ringTimer = setTimeout(() => {
          ringTimer = undefined
        }, length(web))
      }, ring.leadMs)
    },
    setEnabled(value) {
      enabled = value
      if (!value) stop()
    },
    stopRing() {
      if (ringTimer !== undefined) stop()
    },
    stop,
  }
}
