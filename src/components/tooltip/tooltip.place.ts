// The place of the tip (contract: tooltip, the clause position): above its trigger at the center, or below it.
import { space1 } from '@monorithm/react/tokens/numbers'

export type TooltipSide = 'top' | 'bottom'

interface Size {
  width: number
  height: number
}

/** A box in the window: the trigger, or the part of the window that the user sees. */
export interface Area extends Size {
  left: number
  top: number
}

/** The space between the tip and the edge of the window. */
const EDGE = space1

const between = (min: number, value: number, max: number): number => Math.max(min, Math.min(value, max))

export interface Place {
  side: TooltipSide
  left: number
  top: number
  /** True when there is no space on the two sides: the tip is then on its trigger. A page with no layout has no size. */
  covers: boolean
}

/** The side and the top left corner of the tip. The height of the tip includes the gap to the trigger. */
export function placeOf(trigger: Area, tip: Size, view: Area, side: TooltipSide): Place {
  const bottom = trigger.top + trigger.height
  const space = { top: trigger.top - view.top, bottom: view.top + view.height - bottom }
  const other = side === 'top' ? 'bottom' : 'top'
  const need = tip.height + EDGE
  // With no space on the two sides, the tip takes the side with more space.
  const to = space[side] >= Math.min(need, space[other]) ? side : other
  const center = trigger.left + trigger.width / 2
  const inside = between(view.left + EDGE, center - tip.width / 2, view.left + view.width - EDGE - tip.width)
  const at = to === 'top' ? trigger.top - tip.height : bottom
  // A trigger as high as the window has no space above it and below it: the tip is then on the trigger.
  const top = Math.max(space.top, space.bottom) < need ? between(view.top + EDGE, at, view.top + view.height - EDGE - tip.height) : at
  // A trigger can be out of the window, for example in a row that scrolls. Its tip then stays at the trigger.
  return { side: to, left: between(center - tip.width, inside, center), top, covers: top !== at && tip.height > 0 }
}
