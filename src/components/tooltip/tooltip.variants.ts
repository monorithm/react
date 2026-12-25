// The look of the Tooltip (contract: tooltip). The tokens give the colors and the text size, and --mono-tooltip-* gives
// the geometry (components.css).

/** The positioner. The class of its layer comes from the trigger (tooltip/layer). */
export const tooltipPositioner = 'outline-none'

/** The tip: the inverse colors of the theme (tooltip/look). */
export const tooltipTip = [
  'flex w-max items-center gap-(--mono-tooltip-keys-gap)',
  // tooltip/wrap: one line for a short text, and more lines for a long text. The text does not truncate.
  'max-w-[min(var(--mono-tooltip-tip-max-width),var(--available-width))] text-start [overflow-wrap:anywhere]',
  'px-(--mono-tooltip-tip-padding-inline) py-(--mono-tooltip-tip-padding-block) rounded-mono-sm',
  // tooltip/density: the caption size of the density.
  'bg-mono-fg-strong text-mono-bg text-mono-caption outline-none',
  // tooltip/motion: it fades in for 150 ms with ease-out, and it fades out for 100 ms with ease-in.
  'origin-(--transform-origin) [transition-property:opacity,scale,translate]',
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
