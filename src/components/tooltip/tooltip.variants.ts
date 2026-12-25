// The look of the Tooltip (contract: tooltip). The tokens give the colors and the text size, and --mono-tooltip-* gives
// the geometry (components.css).
import { EDGE } from '@monorithm/react/lib/forced-colors'

/**
 * The box around the tip. The browser puts it above the page (popover), and it gives it a look: these classes remove the look.
 * The class of its layer comes from the trigger, for a browser that has no such boxes (tooltip/layer).
 */
export const tooltipPositioner = [
  'fixed [inset:0_auto_auto_0] overflow-visible bg-transparent',
  // tooltip/stay: the gap is a part of the box. Thus the pointer can go across it onto the tip.
  'data-[side=top]:pb-(--mono-tooltip-tip-offset) data-[side=bottom]:pt-(--mono-tooltip-tip-offset)',
  // During its exit, the tip takes no press: the press is for the control below it.
  'has-[[data-ending-style]]:pointer-events-none',
].join(' ')

/** The tip: the inverse colors of the theme (tooltip/look). */
export const tooltipTip = [
  'flex w-max items-center gap-(--mono-tooltip-keys-gap)',
  // tooltip/wrap: one line for a short text, and more lines for a long text. The text does not truncate.
  'max-w-[min(var(--mono-tooltip-tip-max-width),calc(100vw-var(--mono-space-1)*2))] text-start [overflow-wrap:anywhere]',
  'px-(--mono-tooltip-tip-padding-inline) py-(--mono-tooltip-tip-padding-block) rounded-mono-sm',
  // tooltip/density: the caption size of the density.
  'bg-mono-fg-strong text-mono-bg text-mono-caption',
  // tooltip/look: with forced colors, the fill goes away, and an outline shows the edge.
  EDGE,
  // tooltip/motion: it fades in for 150 ms with ease-out, and it fades out for 100 ms with ease-in.
  'data-[side=bottom]:origin-top data-[side=top]:origin-bottom [transition-property:opacity,scale,translate]',
  '[transition-duration:var(--mono-duration-fast)] [transition-timing-function:var(--mono-easing-out)]',
  'data-[ending-style]:[transition-duration:var(--mono-duration-press)] data-[ending-style]:[transition-timing-function:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
  // tooltip/motion: it starts 4 px nearer to the trigger, at scale 0.98.
  'data-[side=bottom]:[--tip-from:calc(var(--mono-tooltip-open-offset)*-1)] data-[side=top]:[--tip-from:var(--mono-tooltip-open-offset)]',
  'data-[starting-style]:scale-[var(--tip-still-scale,var(--mono-scale-menu-in))]',
  'data-[starting-style]:translate-y-[var(--tip-still-move,var(--tip-from,0px))]',
  // tooltip/motion-reduced: no move and no scale. The fade stays.
  'motion-reduce:[--tip-still-scale:1] motion-reduce:[--tip-still-move:0px]',
  '[[data-motion=reduced]_&]:[--tip-still-scale:1] [[data-motion=reduced]_&]:[--tip-still-move:0px]',
].join(' ')

/** The key of the control, after the label (tooltip/keys). */
export const tooltipKeys = 'shrink-0 font-mono-code tracking-(--mono-letter-spacing-code) whitespace-nowrap opacity-(--mono-opacity-hint)'
