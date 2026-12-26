// The look of the Video player (contract: ir/contracts/video-player.json). The tokens and the geometry of the contract
// (--mono-video-player-*, components.css) give each value. The states set local custom properties, and one class for each
// property reads them. Thus two classes never set the same property.
import { EDGE } from '@monorithm/react/lib/forced-colors'

/** A target of the minimum size of the density or more, at the center of the control. */
const target = [
  "after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-['']",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')

/** The ring on a picture: the color of the text on media, with the dark shade between the ring and the control. */
const ringColor = '[--mono-color-role-ring:var(--mono-color-media-fg)]'

/** video-player/motion: the controls fade, and with reduced motion they show and go away at once. */
const fade = [
  'opacity-[var(--player-opacity,1)] transition-opacity duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/** The press scale of a button at the center, and no scale with reduced motion. */
const press = [
  '[--player-press:var(--mono-scale-press-icon)] active:scale-[var(--player-press)]',
  'motion-reduce:[--player-press:1] [[data-motion=reduced]_&]:[--player-press:1]',
].join(' ')

/** The player. video-player/size: the ratio gives the height, thus no state and no video changes the size. */
export const container = [
  'group/player @container relative block w-full min-w-0 overflow-hidden outline-none select-none text-start',
  'aspect-(--mono-ratio-wide) bg-mono-media-ground text-mono-media-fg',
  // video-player/full-screen: no radius on the full screen.
  'rounded-[var(--player-radius,var(--mono-radius-lg))] [&:fullscreen]:[--player-radius:0px]',
  // video-player/hide: a hidden control takes no press. video-player/controls: the keyboard focus shows the controls.
  'data-[controls=hidden]:cursor-none',
  'data-[controls=hidden]:not-has-[:focus-visible]:[--player-opacity:0] data-[controls=hidden]:not-has-[:focus-visible]:[--player-events:none]',
  // video-player/captions: with no controls, the captions go to the bottom edge.
  'data-[controls=hidden]:not-has-[:focus-visible]:[--player-below-captions:0px]',
  // video-player/forced-colors: the theme of the system does not change a picture. Thus the parts on it keep their colors.
  'forced-colors:forced-color-adjust-none',
  EDGE,
].join(' ')

/** The picture: complete, on the ground. */
export const picture = 'absolute inset-0 block size-full object-contain'

/**
 * video-player/size: a small player with a larger text has the time on a line of its own above the controls, for example a
 * player of 358 px with a text size of 200 %. The parts above the controls read the height of this line. At the normal text
 * size, two lines of the time are not higher than a control, thus the time stays next to the controls. The first part of the
 * limit gives this. The second part is the width of the controls and of a long time, for example 1:01:40 / 1:30:00.
 */
const timeLine = '@max-[min(50rem_-_600px,8rem_+_264px)]:[--player-time-line:calc(var(--mono-line-height-caption)_+_var(--mono-video-player-control-gap))]'

/** The center: only its parts take a press. */
export const center = [
  'pointer-events-none absolute inset-0 grid place-items-center',
  // video-player/size: in a small player, the center is the center of the part above the controls.
  // A container query cannot read a custom property: a test compares the width with the geometry (compact.below-width).
  '@max-[480px]:bottom-[calc(var(--player-bar)_+_var(--player-time-line,0px))]',
  timeLine,
].join(' ')

/** The dark circle at the center of a picture, for an icon or for the spinner. The parent gives its size. */
export const circle = 'grid size-(--media-center-size) place-items-center rounded-mono-full bg-mono-media-scrim text-mono-media-fg'

/** The sizes that more than one part reads: the center, one control, and the height of the controls with no shade above. */
export const sizes = [
  '[--media-center-size:var(--mono-video-player-center-size)] [--media-center-icon:var(--mono-video-player-center-icon)]',
  '[--media-center-spinner:var(--mono-video-player-center-spinner)] [--media-button-icon:var(--mono-video-player-control-icon)]',
  '[--media-button-size:max(var(--mono-video-player-control-size),var(--mono-size-target-min))]',
  '[--player-bar:calc(var(--mono-video-player-timeline-height)_+_var(--mono-video-player-bar-gap)_+_var(--media-button-size)_+_var(--mono-video-player-bar-padding-end))]',
].join(' ')

/** The large play button. For a finger, it also shows pause while the controls show. */
export const centerButton = [
  circle,
  '[pointer-events:var(--player-events,auto)] cursor-pointer border-0 p-0 hover:bg-mono-media-shade',
  // video-player/captions: in a small player, the caption is more important. The bar has the same control. A larger text
  // needs more space: the limit is 480 px at the normal text size, and it follows the text size of the user.
  '@max-[max(480px,30rem)]:group-has-[[data-part=captions]]/player:hidden',
  fade,
  press,
].join(' ')

export const centerIcon = 'size-(--media-center-icon)'

/** The spinner: the circle shows only when the spinner shows, thus a short wait changes nothing. */
export const centerSpinner = 'opacity-0 has-[[data-shown]]:opacity-100 [--mono-size-icon:var(--media-center-spinner)]'

/** video-player/ended */
export const replay = [
  'pointer-events-auto relative inline-flex cursor-pointer items-center whitespace-nowrap rounded-mono-md border-0',
  'min-h-(--mono-size-control-sm) gap-(--mono-video-player-replay-gap) px-(--mono-video-player-replay-padding)',
  'bg-mono-media-scrim hover:bg-mono-media-shade font-mono-strong text-mono-small text-mono-media-fg',
  '[&>svg]:size-(--mono-video-player-replay-icon)',
  press,
  target,
].join(' ')

/** video-player/failed: the danger-soft fill on the ground, over the picture. With forced colors, it has the colors of the system. */
export const failure = [
  'absolute inset-0 flex flex-col items-center justify-center text-center text-mono-caption wrap-anywhere',
  'gap-(--mono-video-player-center-gap) p-(--mono-video-player-failure-padding)',
  'bg-mono-media-ground bg-[image:linear-gradient(var(--mono-color-role-danger-soft),var(--mono-color-role-danger-soft))]',
  // Firefox keeps the color that comes from the parent, thus the text has the color of the system here.
  'forced-colors:forced-color-adjust-auto forced-colors:text-[CanvasText]',
].join(' ')

/**
 * The bar with its shade. The shade has its full strength behind the controls and fades above them, thus each control has
 * a sufficient contrast on a light picture.
 */
export const bar = [
  'pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-(--mono-video-player-bar-gap)',
  'px-(--mono-video-player-bar-padding-inline) pt-(--mono-video-player-bar-fade) pb-(--mono-video-player-bar-padding-end)',
  'bg-[image:linear-gradient(to_top,var(--mono-color-media-shade)_calc(100%-var(--mono-video-player-bar-fade)),transparent)]',
  '[&>*]:[pointer-events:var(--player-events,auto)]',
  fade,
].join(' ')

/** The row of controls. */
export const controls = 'flex flex-wrap items-center gap-(--mono-video-player-control-gap)'

/** The last control at the start side. When the time is on its own line, the other controls stay at the end side. */
export const startControls = 'me-auto'

/** The control that a small player does not have room for. */
export const wideOnly = '@max-[480px]:hidden'

/**
 * The time: the length goes to a second line when the two do not fit on one line. In a small player with a larger text, the
 * time is above the controls.
 */
export const timeText = [
  'ms-(--mono-video-player-time-inset) min-w-0 flex-[1_1_var(--player-time-width,0%)] font-mono-code text-mono-caption tabular-nums',
  '@max-[min(50rem_-_600px,8rem_+_264px)]:[--player-time-width:100%] @max-[min(50rem_-_600px,8rem_+_264px)]:order-first',
].join(' ')
export const timeLength = 'whitespace-nowrap'

/** The timeline: the target of a press or a drag. A vertical drag scrolls the page. */
export const timeline = [
  'relative h-(--mono-video-player-timeline-height) w-full cursor-pointer touch-pan-y rounded-mono-sm has-[:disabled]:cursor-default',
  // The target goes above the timeline and to the controls, and not over the controls.
  "after:absolute after:inset-x-0 after:-bottom-(--mono-video-player-bar-gap) after:h-(--mono-size-target-min) after:content-['']",
  // The focus is on the slider in the timeline. The timeline shows the ring.
  ringColor,
  'has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-(length:--mono-focus-ring-width)',
  'has-[:focus-visible]:outline-mono-ring has-[:focus-visible]:outline-offset-(--mono-focus-ring-offset)',
].join(' ')

export const timelineTrack =
  'absolute inset-x-0 top-1/2 h-(--mono-video-player-timeline-track) -translate-y-1/2 overflow-hidden rounded-mono-full bg-mono-media-track'
/** The two parts start at the left in each language. */
export const timelineLoaded = 'absolute inset-0 origin-left scale-x-(--player-loaded) bg-mono-media-buffered'
export const timelinePlayed = 'absolute inset-0 origin-left scale-x-(--player-played) bg-mono-media-fg'
export const knob =
  'absolute top-1/2 start-[calc(var(--player-played)*100%)] size-(--mono-video-player-timeline-knob) -translate-1/2 rounded-mono-full bg-mono-media-fg'

/** The slider: it covers the timeline. The keyboard and assistive technology use it, and the pointer uses the timeline. */
export const timelineSlider = 'pointer-events-none absolute inset-0 m-0 size-full appearance-none opacity-0'

/**
 * video-player/captions: the place of the panel, above the controls. A panel that is higher than its place starts at the
 * top edge and goes over the controls (safe). Thus its first line always shows.
 */
export const captionPlace = [
  'pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center [justify-content:safe_flex-end] pt-(--mono-video-player-captions-gap)',
  'bottom-[calc(var(--player-below-captions,calc(var(--player-bar)_+_var(--player-time-line,0px)))_+_var(--mono-video-player-captions-gap))]',
  timeLine,
].join(' ')
/** The text on its panel. In a small player, the lines of the file become one text, because each one would wrap. */
export const captionPanel = [
  'max-w-4/5 shrink-0 text-center [white-space:var(--caption-lines,pre-line)] @max-[480px]:[--caption-lines:normal]',
  'rounded-mono-sm bg-mono-media-caption px-(--mono-video-player-captions-padding-inline) py-(--mono-video-player-captions-padding-block)',
  // video-player/captions-size: the text follows the text size of the user. It stops at 20 px in a player of 480 px, and this
  // maximum grows with a wider player (20 of 480 is 1 of 24). The line height stops at 28 of 20. A test compares the two
  // numbers with the geometry.
  'text-[length:min(var(--mono-video-player-captions-size),max(var(--mono-video-player-captions-compact-max-size),100cqi/24))]',
  'leading-[min(var(--mono-video-player-captions-line-height),1.4em)]',
].join(' ')
