// The axes of the trigger, for the tip in the portal: the portal is not inside the elements of the trigger. Thus the
// tip gets the theme, the density, the motion, and the direction of the trigger.

export interface TooltipAxes {
  theme?: string
  density?: string
  motion?: string
  dir: 'ltr' | 'rtl'
}

export const NO_AXES: TooltipAxes = { dir: 'ltr' }

export function axesOf(trigger: HTMLElement | null): TooltipAxes {
  if (!trigger) return NO_AXES
  const axis = (name: string) => trigger.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  return { theme: axis('data-theme'), density: axis('data-density'), motion: axis('data-motion'), dir: axis('dir') === 'rtl' ? 'rtl' : 'ltr' }
}

/** The gap between the trigger and the tip, from the geometry of the positioner (tooltip/position). */
export function offsetOf(positioner: Element | null): number {
  if (!positioner) return 0
  const value = Number.parseFloat(getComputedStyle(positioner).getPropertyValue('--mono-tooltip-tip-offset'))
  return Number.isFinite(value) ? value : 0
}
