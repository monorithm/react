// The axes of the trigger, for an overlay in a portal: the portal is not inside the elements of the trigger. Thus the overlay
// gets the theme, the density, the motion, the language, the direction, and the layer of its trigger.
import { useEffectEvent, useLayoutEffect, useState } from 'react'
import { type OverlayLayer, overlayLayer } from '@monorithm/react/lib/overlay-layer'

export interface OverlayAxes {
  theme?: string
  density?: string
  motion?: string
  lang?: string
  dir: 'ltr' | 'rtl'
  /** The layer: above the page, and above the sheet or the dialog that contains the trigger. */
  layer: OverlayLayer
}

/** The axes before the first opening. */
export const NO_AXES: OverlayAxes = { dir: 'ltr', layer: overlayLayer(null) }

function axesOf(trigger: Element): OverlayAxes {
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

/** The attributes that give the axes. The class gives the layer (overlay-layer.ts). */
const SOURCES = ['data-theme', 'data-density', 'data-motion', 'lang', 'dir', 'class']

/**
 * The axes of the trigger of an overlay, from the first frame of the overlay. They change with the page while the overlay is
 * open: the user can select a different theme in the overlay, and a side sheet becomes a modal sheet, with a higher layer, when
 * the window becomes narrow.
 */
export function useOverlayAxes(open: boolean, trigger: () => Element | null): OverlayAxes {
  const [axes, setAxes] = useState(NO_AXES)
  const element = useEffectEvent(trigger)
  useLayoutEffect(() => {
    const start = open ? element() : null
    if (!start) return
    const read = () => {
      const next = axesOf(start)
      setAxes((last) => (Object.keys(next) as (keyof OverlayAxes)[]).every((axis) => last[axis] === next[axis]) ? last : next)
    }
    read()
    const observer = new MutationObserver(read)
    for (let part: Element | null = start; part; part = part.parentElement) observer.observe(part, { attributeFilter: SOURCES })
    return () => observer.disconnect()
  }, [open])
  return axes
}

/** The gap between the trigger and the overlay, from the geometry of the contract: a custom property of the positioner. */
export function offsetOf(positioner: Element | null, property: `--mono-${string}`): number {
  if (!positioner) return 0
  const value = Number.parseFloat(getComputedStyle(positioner).getPropertyValue(property))
  return Number.isFinite(value) ? value : 0
}
