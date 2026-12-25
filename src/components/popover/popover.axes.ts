// The axes of the trigger, for the surface in the portal: the portal is not inside the elements of the trigger. Thus
// the surface gets the theme, the density, the motion, the language, the direction, and the layer of the trigger.
import { type OverlayLayer, overlayLayer } from '@monorithm/react/lib/overlay-layer'

export interface PopoverAxes {
  theme?: string
  density?: string
  motion?: string
  lang?: string
  dir: 'ltr' | 'rtl'
  /** The layer: above the page, and above the sheet or the dialog that contains the trigger (popover/layer). */
  layer: OverlayLayer
}

export const NO_AXES: PopoverAxes = { dir: 'ltr', layer: overlayLayer(null) }

export function axesOf(trigger: Element | null): PopoverAxes {
  if (!trigger) return NO_AXES
  const axis = (name: string) => trigger.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  return {
    theme: axis('data-theme'),
    density: axis('data-density'),
    motion: axis('data-motion'),
    lang: axis('lang'),
    dir: axis('dir') === 'rtl' ? 'rtl' : 'ltr',
    layer: overlayLayer(trigger),
  }
}

/** The gap between the trigger and the surface, from the geometry of the positioner (popover/position). */
export function offsetOf(positioner: Element | null): number {
  if (!positioner) return 0
  const value = Number.parseFloat(getComputedStyle(positioner).getPropertyValue('--mono-popover-surface-offset'))
  return Number.isFinite(value) ? value : 0
}
