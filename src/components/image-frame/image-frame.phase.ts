// The phase of one image: it loads, it is loaded, or it failed. The events of the element give the phase. An image can
// also end its load before React adds the events (server rendering, or a copy in the cache). Thus the hook examines
// the element one time for each source.
import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react'

export type ImagePhase = 'loading' | 'loaded' | 'failed'

/**
 * The phase of the image with this source, and the function that the events call. onSettle tells the result one time for
 * each source, also when the load ended before the events.
 */
export function useImagePhase(
  image: RefObject<HTMLImageElement | null>,
  source: string,
  onSettle?: (phase: 'loaded' | 'failed') => void,
): [ImagePhase, (phase: 'loaded' | 'failed') => void] {
  const [result, setResult] = useState<{ source: string; phase: ImagePhase }>({ source, phase: 'loading' })
  const latest = useRef(onSettle)
  useLayoutEffect(() => {
    latest.current = onSettle
  })
  const told = useRef('')
  const settle = useCallback(
    (phase: 'loaded' | 'failed') => {
      setResult({ source, phase })
      const key = `${phase} ${source}`
      if (told.current === key) return
      told.current = key
      latest.current?.(phase)
    },
    [source],
  )

  useLayoutEffect(() => {
    const el = image.current
    // An image that has not started has no current source.
    if (!el?.complete || !el.currentSrc) return
    if (el.naturalWidth > 0) {
      settle('loaded')
      return
    }
    // A failed image has no width. An SVG image with no size can also have no width: decode() tells the difference.
    let current = true
    el.decode?.().then(
      () => current && settle('loaded'),
      () => current && settle('failed'),
    )
    return () => {
      current = false
    }
  }, [image, settle])

  // A new source starts in the loading phase, also before its first event.
  return [result.source === source ? result.phase : 'loading', settle]
}
