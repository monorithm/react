// The look of the Audio player (contract: ir/contracts/audio-player.json). The tokens and the geometry of the contract
// (--mono-audio-player-*, components.css) give each value. The states set local custom properties, and one class for
// each property reads them. Thus two classes never set the same property.
import { CONTROL_EDGE, EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

/** The surface: the parts on one line. audio-player/failed: the danger-soft fill, with no ring. audio-player/forced-colors: an edge. */
export const container = [
  'relative flex w-full min-w-0 items-center rounded-mono-lg text-start',
  'gap-(--mono-audio-player-container-gap) py-(--mono-audio-player-container-padding-block)',
  'ps-(--mono-audio-player-container-padding-start) pe-(--mono-audio-player-container-padding-end)',
  'bg-[color:var(--audio-fill,var(--mono-color-role-raised))]',
  'shadow-[inset_0_0_0_var(--mono-audio-player-container-ring)_var(--audio-ring,var(--mono-color-role-line-subtle))]',
  'data-[state=failed]:[--audio-fill:var(--mono-color-role-danger-soft)] data-[state=failed]:[--audio-ring:transparent]',
  // audio-player/loading: the line of the waveform while the spinner shows.
  'has-[[data-shown]]:[--audio-wait:var(--mono-color-role-selected)]',
  EDGE,
].join(' ')

/** audio-player/density: the target is the minimum target of the density or more, at the center of the control. */
const target = [
  "after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-['']",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')

/** audio-player/motion: the press scale, and no scale with reduced motion. */
const press = [
  '[--audio-press:var(--mono-scale-press-icon)] active:scale-[var(--audio-press)]',
  'motion-reduce:[--audio-press:1] [[data-motion=reduced]_&]:[--audio-press:1]',
  '[transition-property:background-color,color,scale] ease-(--mono-easing-standard)',
  '[transition-duration:var(--mono-duration-fast),var(--mono-duration-fast),var(--mono-duration-press)]',
].join(' ')

/** The place of the round control, and the spinner on it (audio-player/loading). */
export const playPlace = 'group/play relative inline-grid shrink-0'
export const playSpinner = 'pointer-events-none absolute inset-0 grid place-items-center text-mono-fg-strong'

/** The round control. audio-player/density: 40 px, and the minimum target of 44 px for touch. */
export const playButton = [
  'relative inline-grid shrink-0 cursor-pointer select-none place-items-center rounded-mono-full border-0 p-0',
  'size-[max(var(--mono-audio-player-play-size),var(--mono-size-target-min))]',
  'bg-[color:var(--play-fill,var(--mono-color-role-primary))] text-[color:var(--play-color,var(--mono-color-role-primary-fg))]',
  'hover:bg-[color:var(--play-fill-hover,var(--mono-color-role-primary-hover))]',
  'shadow-[inset_0_0_0_var(--mono-audio-player-container-ring)_var(--play-ring,transparent)]',
  // audio-player/loading: the selected fill and no icon while the spinner shows. The spinner shows after its delay, thus
  // a short wait does not change the control.
  'group-has-[[data-shown]]/play:[--play-fill:var(--mono-color-role-selected)] group-has-[[data-shown]]/play:[--play-fill-hover:var(--mono-color-role-pressed)]',
  // audio-player/failed: the danger ring, and the icon in the danger text color.
  'data-[state=failed]:[--play-fill:transparent] data-[state=failed]:[--play-fill-hover:var(--mono-color-role-danger-soft)]',
  'data-[state=failed]:[--play-color:var(--mono-color-role-danger-text)] data-[state=failed]:[--play-ring:var(--mono-color-role-danger)]',
  press,
  FOCUS,
  CONTROL_EDGE,
].join(' ')
export const playIcon = 'size-(--mono-audio-player-play-icon) group-has-[[data-shown]]/play:invisible'

/** The waveform: the timeline and the target of a press or a drag. A vertical drag scrolls the page. */
export const wave = [
  '@container relative flex min-w-0 flex-1 cursor-pointer touch-pan-y select-none items-center rounded-mono-sm',
  'h-(--mono-audio-player-waveform-height)',
  'has-[:disabled]:cursor-default',
  target,
  // audio-player/keyboard: the focus is on the slider in the waveform. The waveform shows the ring.
  'has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-(length:--mono-focus-ring-width)',
  'has-[:focus-visible]:outline-mono-ring has-[:focus-visible]:outline-offset-(--mono-focus-ring-offset)',
].join(' ')

/** The slider: it covers the waveform. The keyboard and assistive technology use it, and the pointer uses the waveform. */
export const waveSlider = 'pointer-events-none absolute inset-0 m-0 size-full appearance-none opacity-0'

/**
 * The bars: 72 in a wide waveform, 36 below 288 px, 18 below 144 px, and 9 below 72 px, for example in a small player with
 * a large text. Thus a bar keeps its minimum width, and it is never a wide block. A container query cannot read a custom
 * property: a test compares the three widths with the geometry (waveform.wide-from-width, compact-below-width, and
 * small-below-width).
 */
export const waveBars = [
  'flex size-full items-center gap-(--mono-audio-player-waveform-bar-gap)',
  '@max-[288px]:[&>*:nth-child(even)]:hidden @max-[144px]:[&>*:nth-child(4n+3)]:hidden',
  '@max-[72px]:[&>*:nth-child(8n+5)]:hidden',
].join(' ')

/** One bar. audio-player/waveform: the strong color for the played part, the faint color for the remaining part. */
export const waveBar = [
  'flex-1 rounded-mono-full min-h-(--mono-audio-player-waveform-bar-min-height) min-w-(--mono-audio-player-waveform-bar-min-width)',
  'bg-[color:var(--bar-color,var(--mono-color-role-fg-faint))] data-[played]:[--bar-color:var(--mono-color-role-fg-strong)]',
  // audio-player/forced-colors: the browser removes the fill. The system colors then show the bars.
  'forced-colors:bg-[CanvasText] forced-colors:data-[played]:bg-[Highlight]',
].join(' ')

/**
 * The line of an item with no waveform data, and its played part. The line starts at the left in each language.
 * audio-player/loading: before the first play, the line is quiet while the spinner shows.
 */
export const waveLine = [
  'block h-(--mono-audio-player-waveform-line-height) w-full overflow-hidden rounded-mono-full',
  'bg-[color:var(--line-color,var(--mono-color-role-fg-faint))] data-[start]:[--line-color:var(--audio-wait,var(--mono-color-role-fg-faint))]',
  'forced-colors:bg-[CanvasText]',
].join(' ')
export const waveLinePlayed = 'block size-full origin-left scale-x-(--audio-fraction) bg-mono-fg-strong forced-colors:bg-[Highlight]'

/**
 * The time: the code font with figures of the same width. audio-player/time: it has the width of the longest time of the
 * item, thus a change does not move the other parts.
 */
export const timeText = [
  'shrink-0 font-mono-code text-mono-caption tabular-nums text-mono-fg-muted',
  'min-w-[max(var(--mono-audio-player-time-min-width),var(--audio-time-width))]',
].join(' ')

/** The speed. */
export const speedButton = [
  'relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-mono-md border-0',
  'min-h-(--mono-size-control-sm) min-w-(--mono-audio-player-speed-min-width) px-(--mono-audio-player-speed-padding)',
  'bg-mono-selected hover:bg-mono-pressed text-mono-caption font-mono-strong tabular-nums text-mono-fg-strong',
  press,
  target,
  FOCUS,
  CONTROL_EDGE,
].join(' ')

/** The problem and the next step (audio-player/failed). */
export const message = 'min-w-0 flex-1 text-mono-small text-mono-danger-text wrap-anywhere'
