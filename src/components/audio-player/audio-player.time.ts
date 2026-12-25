// The time of a media item as text: "0:07", "12:03", "1:02:03". The audio player, the video player, the feed video, and
// the recorder use it.

/** The time in the digits of the locale. It rounds down. A value that is not finite, for example a duration that is not known, gives "0:00". */
export function formatTime(seconds: number, locale?: Intl.LocalesArgument): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const one = new Intl.NumberFormat(locale, { useGrouping: false })
  const two = new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: 2 })
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = two.format(total % 60)
  return hours > 0 ? `${one.format(hours)}:${two.format(minutes)}:${rest}` : `${one.format(minutes)}:${rest}`
}
