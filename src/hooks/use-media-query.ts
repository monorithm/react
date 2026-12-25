// The hook of a media query, for a component that changes its structure with the window or the device. For a change of the
// look only, use the breakpoints in the classes.
import { useCallback, useSyncExternalStore } from 'react'
import { tokens } from '@monorithm/react/tokens/values'

const TABLET = tokens['breakpoint.tablet'].value.value
const DESKTOP = tokens['breakpoint.desktop'].value.value

/** The media queries of the breakpoints of the language. A media query cannot read a custom property. */
export const media = {
  /** The layout of a phone: a width less than the tablet breakpoint. */
  belowTablet: `(width < ${TABLET}px)`,
  /** A tablet or a desktop. */
  fromTablet: `(min-width: ${TABLET}px)`,
  /** A phone or a tablet: a width less than the desktop breakpoint. */
  belowDesktop: `(width < ${DESKTOP}px)`,
  /** The layout of a desktop. */
  fromDesktop: `(min-width: ${DESKTOP}px)`,
} as const

const listOf = (query: string): MediaQueryList | undefined =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined

/**
 * True when the media query matches, also after a change. The server and the hydration give the fallback, thus the
 * hydration matches. Then the client gives the real value before the first paint. An environment with no media queries also
 * gives the fallback.
 */
export function useMediaQuery(query: string, fallback = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = listOf(query)
      list?.addEventListener?.('change', onChange)
      return () => list?.removeEventListener?.('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => listOf(query)?.matches ?? fallback,
    () => fallback,
  )
}
