// The bars of the waveform (audio-player/waveform). The media processing gives the peaks of the item, from 0 to 1, with
// any number of values. The player makes the same number of bars for each item, and a small waveform hides a part of them.

/** The number of bars in a wide waveform. */
export const BARS = 72

/** The height of each bar, from 0 to 1. With more peaks than bars, a bar has the largest peak of its part of the item. */
export function barsOf(peaks: readonly number[], count: number = BARS): number[] {
  if (peaks.length === 0) return []
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * peaks.length) / count)
    const to = Math.max(from + 1, Math.floor(((i + 1) * peaks.length) / count))
    const top = Math.max(...peaks.slice(from, to).map((p) => (Number.isFinite(p) ? p : 0)))
    return Math.min(Math.max(top, 0), 1)
  })
}
