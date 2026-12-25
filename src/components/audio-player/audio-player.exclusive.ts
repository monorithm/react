// One item plays at a time: when an item starts, the item that played before stops (audio-player/one-item). The audio
// player, the video player, and the feed video share this one record of the page, and a recording stops the item.

let current: HTMLMediaElement | null = null

/** Makes this item the current item, and pauses the item that played before. Call it when the item starts to play. */
export function takePlayback(media: HTMLMediaElement): void {
  const before = current
  current = media
  if (before && before !== media && !before.paused) before.pause()
}

/** Forgets this item, if it is the current item. Call it when the item goes away. */
export function releasePlayback(media: HTMLMediaElement): void {
  if (current === media) current = null
}

/** Pauses the current item, for example when a recording starts. */
export function stopPlayback(): void {
  if (current && !current.paused) current.pause()
}
