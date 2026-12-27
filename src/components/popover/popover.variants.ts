// The look of the Popover (contract: popover). The tokens give the colors and the text sizes, and --mono-popover-*
// gives the geometry (components.css).
import { cx } from '@monorithm/react/lib/cx'
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

/** md: a small task. lg: a list, for example the notifications (popover/width). */
export type PopoverSize = 'md' | 'lg'

/** The positioner. The class of its layer comes from the trigger (popover/layer). */
export const popoverPositioner = 'outline-none'

/**
 * popover/trigger-look: while the popover is open, a button of the language keeps its hover look. It does not read data-popup-open:
 * a tooltip of Base UI on the trigger also sets it, while only the tip shows.
 */
export const popoverTrigger = [
  '[&[aria-expanded=true]:is([data-mono$=button],[data-mono=avatar],[data-mono=chip])]:bg-[color:var(--btn-fill-hover,var(--btn-fill,transparent))]',
  '[&[aria-expanded=true]:is([data-mono$=button],[data-mono=avatar],[data-mono=chip])]:border-[color:var(--btn-border-hover,var(--btn-border,transparent))]',
  '[&[aria-expanded=true][data-mono=button][data-variant=destructive]]:[--btn-label:var(--mono-color-role-fg-strong)]',
  '[&[aria-expanded=true][data-mono=list-row]]:[--row-over:var(--mono-color-role-hover)]',
].join(' ')

const surface = [
  'relative flex flex-col rounded-mono-lg bg-mono-raised shadow-mono-overlay text-start text-mono-body text-mono-fg',
  // popover/width: it becomes narrower in a small window, and a high content scrolls.
  'w-(--pop-width) max-w-(--available-width) max-h-(--available-height) overflow-y-auto overscroll-contain',
  // popover/motion: from the corner of the trigger, in for 150 ms with ease-out, out for 100 ms with ease-in.
  'origin-(--transform-origin) [transition-property:opacity,scale,translate]',
  '[transition-duration:var(--mono-duration-fast)] [transition-timing-function:var(--mono-easing-out)]',
  'data-[ending-style]:[transition-duration:var(--mono-duration-press)] data-[ending-style]:[transition-timing-function:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
  // popover/motion: it starts 4 px nearer to the trigger, at scale 0.98. The move is vertical in each direction.
  'data-[side=bottom]:[--pop-from:calc(var(--mono-popover-open-offset)*-1)] data-[side=top]:[--pop-from:var(--mono-popover-open-offset)]',
  'data-[starting-style]:scale-[var(--pop-still-scale,var(--mono-scale-menu-in))]',
  'data-[starting-style]:translate-y-[var(--pop-still-move,var(--pop-from,0px))]',
  // popover/motion-reduced: no move and no scale. The fade stays.
  'motion-reduce:[--pop-still-scale:1] motion-reduce:[--pop-still-move:0px]',
  '[[data-motion=reduced]_&]:[--pop-still-scale:1] [[data-motion=reduced]_&]:[--pop-still-move:0px]',
  // popover/forced-colors: the browser removes the shadow. An outline then shows the edge.
  EDGE,
  // The surface gets the focus when its content has no control.
  FOCUS,
].join(' ')

/** The surface. With no padding, the content draws its own rows to the edges (flush). */
export function popoverSurface(size: PopoverSize, flush: boolean): string {
  return cx(
    surface,
    size === 'lg' ? '[--pop-width:var(--mono-popover-surface-width-large)]' : '[--pop-width:var(--mono-popover-surface-width)]',
    !flush && 'gap-(--mono-popover-surface-gap) p-(--mono-popover-surface-padding)',
  )
}

export const popoverHeader = 'flex flex-col gap-(--mono-popover-header-gap)'
/** popover/width: a long address goes to a second line. */
export const popoverTitle = 'text-mono-body font-mono-strong wrap-anywhere text-mono-fg-strong'
export const popoverDescription = 'text-mono-caption wrap-anywhere text-mono-fg-muted'
/** The content of the bottom sheet: the same gap as in the popover (popover/phone). */
export const popoverSheetContent = 'flex flex-col gap-(--mono-popover-surface-gap)'
/** The rows of the content go to the edges of the bottom sheet: the content has the padding of the sheet around it. */
export const popoverSheetFlush = '-mx-(--mono-space-4)'
