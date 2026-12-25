// The axes of the trigger, for the surface in the portal: the portal is not inside the elements of the trigger. Thus
// the surface gets the theme, the density, the motion, and the direction of the trigger.
import { useSyncExternalStore } from 'react'

export interface PopoverAxes {
  theme?: string
  density?: string
  motion?: string
  dir: 'ltr' | 'rtl'
}

export const NO_AXES: PopoverAxes = { dir: 'ltr' }

export function axesOf(trigger: Element | null): PopoverAxes {
  if (!trigger) return NO_AXES
  const axis = (name: string) => trigger.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  return { theme: axis('data-theme'), density: axis('data-density'), motion: axis('data-motion'), dir: axis('dir') === 'rtl' ? 'rtl' : 'ltr' }
}

/** The gap between the trigger and the surface, from the geometry of the positioner (popover/position). */
export function offsetOf(positioner: Element | null): number {
  if (!positioner) return 0
  const value = Number.parseFloat(getComputedStyle(positioner).getPropertyValue('--mono-popover-surface-offset'))
  return Number.isFinite(value) ? value : 0
}

/** The small window: the task opens in a bottom sheet. The value is the geometry sheet.below of the contract. */
export const SHEET_MEDIA = '(max-width: 767.98px)'

const query = () => (typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? null : window.matchMedia(SHEET_MEDIA))

function subscribe(onChange: () => void) {
  const media = query()
  media?.addEventListener?.('change', onChange)
  return () => media?.removeEventListener?.('change', onChange)
}

/** True at a width of less than 768 px. The server and the first render of the client give false. */
export const useSmallWindow = () => useSyncExternalStore(subscribe, () => query()?.matches === true, () => false)
