// The form of the recorder on this device: hold for a finger, toggle for each other pointer.
import { useSyncExternalStore } from 'react'

const COARSE = '(pointer: coarse)'

const query = (): MediaQueryList | undefined =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(COARSE) : undefined

function subscribe(onChange: () => void): () => void {
  const media = query()
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

/** True when the main pointer is a finger. The server and the first render of the client give false. */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => query()?.matches === true,
    () => false,
  )
}
