// The bars of the waveform (audio-player/waveform). The media processing gives the peaks of the item, from 0 to 1, with
// any number of values. The player makes the same number of bars for each item, and a small waveform hides a part of them.

/** The number of bars in a wide waveform. */
export const BARS = 72

/** The height of each bar, from 0 to 1. With more peaks than bars, a bar has the largest peak of its part of the item. */
export function barsOf(peaks: ArrayLike<number>, count: number = BARS): number[] {
  const { length } = peaks
  if (length === 0) return []
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * length) / count)
    const to = Math.max(from + 1, Math.floor(((i + 1) * length) / count))
    // A loop, because one part can have more values than a call of a function can take.
    let top = 0
    for (let at = from; at < to; at += 1) {
      const peak = peaks[at] ?? 0
      if (peak > top && peak < Infinity) top = peak
    }
    return Math.min(top, 1)
  })
}
