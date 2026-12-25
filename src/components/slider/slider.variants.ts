// The look of the Slider (contract: slider). The tokens give the colors, the text sizes, and the springs, and
// --mono-slider-* gives the geometry (components.css).
// Only transforms move the thumbs and the fill. Each thumb is in a carrier that is as wide as the track. The carrier
// moves by a part of its own width: thus no code measures the track, and a new width of the page starts no motion.
// The component sets --sl-start, --sl-end, and --sl-at: the places of the values, from 0 (minimum) to 1 (maximum).

/** The field: the label row, the band of the track, and the texts below it. */
export const sliderField = 'group/slider flex w-full min-w-0 flex-col gap-(--mono-slider-field-gap) text-mono-small'

/** The label row: the label at the start side, the value at the end side. A long value goes to a second line. */
export const sliderRow = 'flex flex-wrap items-baseline justify-between gap-x-(--mono-slider-row-gap)'

/** The label: the look of the label of the other fields (slider/name). */
export const sliderLabel = 'min-w-0 font-mono-strong text-mono-fg-2'

/** The value: the strong text color, with tabular figures (slider/value). */
export const sliderValue = 'font-mono-strong text-mono-fg-strong tabular-nums group-data-[disabled]/slider:opacity-(--mono-opacity-disabled)'

/** The target: the band of the track. */
export const sliderTarget = [
  'cursor-pointer touch-none select-none',
  // slider/target: 24 px high for pointer, 44 px high for touch. The margins keep the height of the band in the layout.
  'h-(--mono-size-target-min) my-[calc((var(--mono-slider-band-height)-var(--mono-size-target-min))/2)]',
  // slider/target: at the two ends, half of the thumb and its focus ring are out of the track, and in the target. Near the
  // edges of a narrow window, the target ends at the edge: the slider does not make the page wider.
  '[--sl-side:calc(var(--mono-slider-thumb-size)/2+var(--mono-focus-ring-width)+var(--mono-focus-ring-offset))]',
  '[--sl-edge:max(--spacing(2),min(var(--sl-side),calc((100vw-100%)/2)))]',
  'px-(--sl-edge) -mx-(--sl-edge)',
  // The carriers go out of the track at the start side. The clip stops a scroll of the page.
  'overflow-clip',
  // slider/direction: the sign of each move. It follows the nearest dir, also for a left-to-right part of a
  // right-to-left page.
  '[--sl-sign:1] [&:dir(rtl)]:[--sl-sign:-1]',
  // slider/motion: spring-control, and spring-quick after a key.
  '[--sl-ease:var(--mono-spring-control)] [--sl-duration:var(--mono-spring-control-duration)]',
  'data-[by=key]:[--sl-ease:var(--mono-spring-quick)] data-[by=key]:[--sl-duration:var(--mono-spring-quick-duration)]',
  // slider/disabled
  'group-data-[disabled]/slider:cursor-not-allowed group-data-[disabled]/slider:opacity-(--mono-opacity-disabled)',
].join(' ')

/** The full length of the track: the place of the track and of the carriers. */
export const sliderRail = 'relative flex size-full items-center'

/** The track (slider/look). Forced colors keep the track, the fill, and the thumb. */
export const sliderTrack = 'h-(--mono-slider-track-height) w-full overflow-hidden rounded-mono-full bg-mono-pressed forced-colors:bg-[GrayText]'

/** The fill: from the start edge to the thumb, or between the two thumbs (slider/look, slider/direction). */
export const sliderFill = [
  'h-full bg-mono-accent forced-colors:bg-[Highlight] origin-left [&:dir(rtl)]:origin-right',
  'translate-x-[calc(var(--sl-sign)*var(--sl-start)*100%)] scale-x-[calc(var(--sl-end)-var(--sl-start))]',
].join(' ')

/** The carrier of a thumb: its end edge is at the value. The thumb that has the focus is above the other thumb. */
export const sliderCarrier = [
  'pointer-events-none absolute inset-0 focus-within:z-1',
  'translate-x-[calc(var(--sl-sign)*(var(--sl-at)-1)*100%)]',
].join(' ')

/** The motion of the fill and of the carriers (slider/motion). A drag does not have it: they follow the pointer. */
export const sliderMotion = [
  'transition-[translate,scale] duration-(--sl-duration) ease-(--sl-ease)',
  // slider/motion-reduced: no movement.
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/** The thumb: a white circle of the control unit, with its center at the end edge of the carrier (slider/look). */
export const sliderThumb = [
  'pointer-events-auto end-[calc(var(--mono-slider-thumb-size)/-2)] size-(--mono-slider-thumb-size)',
  'rounded-mono-full bg-mono-switch-knob-on shadow-mono-thumb forced-colors:bg-[ButtonText]',
  // slider/look: the shadow alone has a contrast of 1.5:1 on the light surface. The field line has 3:1 or more.
  'ring-1 ring-mono-field-line',
  // slider/focus: the focus ring of the language, for keyboard focus only. The input in the thumb has the focus.
  'has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-(length:--mono-focus-ring-width)',
  'has-[:focus-visible]:outline-mono-ring has-[:focus-visible]:outline-offset-(--mono-focus-ring-offset)',
].join(' ')

/** The texts below the band: the limits, then the help text. */
export const sliderFoot = 'flex flex-col gap-(--mono-slider-help-gap)'

/** The limits: the minimum at the start side, the maximum at the end side (slider/limits). */
export const sliderLimits = [
  'flex justify-between gap-x-(--mono-slider-row-gap) text-mono-caption text-mono-fg-muted tabular-nums',
  'group-data-[disabled]/slider:opacity-(--mono-opacity-disabled)',
].join(' ')

/** The help text, or the cause of the disabled state (slider/help, slider/disabled). */
export const sliderHelp = 'text-mono-small text-mono-fg-muted'
