// The axes of the trigger, for the menu and the action sheet in the portal: the portal is not inside the elements of
// the trigger. Thus the popup gets the theme, the density, the motion, the language, and the direction of the trigger.
import { type OverlayLayer, overlayLayer } from '@monorithm/react/lib/overlay-layer'

export interface MenuAxes {
  theme?: string
  density?: string
  motion?: string
  lang?: string
  dir: 'ltr' | 'rtl'
  /** The gap between the trigger and the menu, from the geometry: --mono-menu-menu-offset (menu/position). */
  offset: number
  /** The layer of the menu: above the surface that holds the trigger (menu/layer). */
  layer: OverlayLayer
}

export const NO_AXES: MenuAxes = { dir: 'ltr', offset: 0, layer: overlayLayer(null) }

export function axesOf(trigger: HTMLElement | null): MenuAxes {
  if (!trigger) return NO_AXES
  const axis = (name: string) => trigger.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  const offset = Number.parseFloat(getComputedStyle(trigger).getPropertyValue('--mono-menu-menu-offset'))
  return {
    theme: axis('data-theme'),
    density: axis('data-density'),
    motion: axis('data-motion'),
    lang: axis('lang'),
    dir: axis('dir') === 'rtl' ? 'rtl' : 'ltr',
    offset: Number.isFinite(offset) ? offset : 0,
    layer: overlayLayer(trigger),
  }
}
