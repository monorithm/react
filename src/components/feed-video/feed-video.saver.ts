// The data saver (feed-video/quiet): the option of the app, or the option of the browser.
import { useSyncExternalStore } from 'react'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'

interface Connection extends EventTarget {
  saveData?: boolean
}
const connection = (): Connection | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as { connection?: Connection }).connection)

function subscribe(onChange: () => void): () => void {
  const source = connection()
  source?.addEventListener?.('change', onChange)
  return () => source?.removeEventListener?.('change', onChange)
}

/** True when the user wants to use less data. The prop of the app comes first. */
export function useDataSaver(option: boolean | undefined): boolean {
  const saved = useSyncExternalStore(
    subscribe,
    () => connection()?.saveData === true,
    () => false,
  )
  const reduced = useMediaQuery('(prefers-reduced-data: reduce)')
  return option ?? (saved || reduced)
}
