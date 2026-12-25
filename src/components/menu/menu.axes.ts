// The axes of the trigger, for the menu and the action sheet in the portal: the portal is not inside the elements of
// the trigger. Thus the popup gets the theme, the density, the motion, the language, and the direction of the trigger.
import { type RefObject, useLayoutEffect, useState } from 'react'
import { offsetOf, useOverlayAxes } from '@monorithm/react/hooks/use-overlay-axes'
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

/**
 * The axes of the trigger, from the first frame of the menu. They change with the page while the menu is open: for example, a
 * side sheet becomes a modal sheet, with a higher layer, when the window becomes narrow (menu/layer).
 */
export function useMenuAxes(open: boolean, trigger: RefObject<HTMLElement | null>): MenuAxes & { trigger?: string } {
  const axes = useOverlayAxes(open, () => trigger.current)
  // The id comes from the element: a control of the app can have an id of its own. A dialog that an item opens finds the
  // trigger with it, and gives the focus back.
  const [place, setPlace] = useState<{ offset: number; trigger?: string }>({ offset: 0 })
  useLayoutEffect(() => {
    if (open) setPlace({ offset: offsetOf(trigger.current, '--mono-menu-menu-offset'), trigger: trigger.current?.id || undefined })
  }, [open, trigger])
  return { ...axes, ...place }
}
