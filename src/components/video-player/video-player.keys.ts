// The keys of the player (video-player/keys).
import type { KeyboardEvent } from 'react'

/** The seconds that an arrow key moves. */
export const SEEK_STEP = 5

export interface PlayerActions {
  toggle: () => void
  sound: () => void
  move: (seconds: number) => void
  /** Not given when the video has no captions. */
  captions?: () => void
  /** Not given when the device has no full screen. */
  full?: () => void
}

/**
 * The key as a letter of the Latin alphabet. A keyboard of a different alphabet, for example Arabic, gives its own letter:
 * the position of the key then gives the Latin letter.
 */
const letterOf = ({ key, code }: KeyboardEvent): string => (/^[a-z]$/i.test(key) ? key : code?.startsWith('Key') ? code.slice(3) : '').toLowerCase()

/** The action of a key, or undefined. A key with Control, Command, or Option belongs to the browser. */
export function actionOf(event: KeyboardEvent, actions: PlayerActions): (() => void) | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey) return undefined
  const { toggle, sound, move, captions, full } = actions
  // The timeline goes from left to right in each language, thus the right arrow key is always forward.
  if (event.key === 'ArrowLeft') return () => move(-SEEK_STEP)
  if (event.key === 'ArrowRight') return () => move(SEEK_STEP)
  // On a button, Space presses the button. Only the player and the timeline give Space to the play.
  if (event.key === ' ') return event.target instanceof HTMLButtonElement ? undefined : toggle
  return { k: toggle, m: sound, c: captions, f: full }[letterOf(event)]
}
