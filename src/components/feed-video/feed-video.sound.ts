// The option of the sound (feed-video/sound). It is one option for all the feed videos of the page, and it is off when the
// page loads: a browser does not permit sound before the first press.
import { useSyncExternalStore } from 'react'

let on = false
const listeners = new Set<() => void>()

export const isSoundOn = (): boolean => on

export function setSound(next: boolean): void {
  on = next
  for (const listener of [...listeners]) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useSoundOption = (): boolean => useSyncExternalStore(subscribe, isSoundOn, () => false)
