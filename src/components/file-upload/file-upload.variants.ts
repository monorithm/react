// The look of the File upload (contract: ir/contracts/file-upload.json). The tokens and the geometry of the contract
// (--mono-file-upload-*, components.css) give each value.
import { CONTROL_EDGE, EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

/** The root: the label, the files, and the help text or the error, in one column. */
export const field = [
  // A long word breaks, for example a file name in a message. The label starts at the start side in each parent.
  'flex min-w-0 flex-col gap-(--mono-file-upload-name-gap) text-start wrap-anywhere',
  // The shared look of the error reads these local custom properties.
  '[--field-icon:var(--mono-file-upload-error-icon)] [--field-icon-gap:var(--mono-file-upload-error-icon-gap)]',
].join(' ')
/**
 * Some parts are only in one density. Two local custom properties give them their display. With no attribute on the page, a
 * finger gives the touch density, as in the tokens.
 */
const density = [
  '[--upload-pointer:block] [--upload-touch:none]',
  '[[data-density=touch]_&]:[--upload-pointer:none] [[data-density=touch]_&]:[--upload-touch:block]',
  'pointer-coarse:[:root:not([data-density])_&]:not-[[data-density=pointer]_&]:[--upload-pointer:none]',
  'pointer-coarse:[:root:not([data-density])_&]:not-[[data-density=pointer]_&]:[--upload-touch:block]',
].join(' ')
export const upload = `flex min-w-0 flex-col gap-(--mono-file-upload-section-gap) ${density}`

/** A line of 1 px inside the edge. A state sets --upload-ring. */
const ring = 'shadow-[inset_0_0_0_var(--mono-file-upload-tile-ring)_var(--upload-ring,var(--mono-color-role-line-strong))]'
/** While the user holds files above the component, the place for them has the accent colors. */
const over = '[[data-over]_&]:[--upload-fill:var(--mono-color-role-accent-soft)] [[data-over]_&]:[--upload-ring:var(--mono-color-role-accent)]'
/** file-upload/forced-colors: the browser removes the fill and the line. The edge of the place then shows the same state. */
const overEdge = 'forced-colors:[[data-over]_&]:outline-2 forced-colors:[[data-over]_&]:outline-[Highlight]'
/** file-upload/form: with an error, the place for new files has the danger color. */
const invalid = '[[data-invalid]_&]:[--upload-ring:var(--mono-color-role-danger)]'
const colors = 'transition-[background-color,box-shadow] duration-(--mono-duration-fast) ease-(--mono-easing-standard)'

/** The area for files, while there is no file. */
export const area = [
  'flex flex-col items-center justify-center gap-(--mono-file-upload-area-gap) rounded-mono-lg p-(--mono-file-upload-area-padding) text-center',
  'bg-[color:var(--upload-fill,var(--mono-color-role-surface))]',
  ring,
  over,
  invalid,
  colors,
  EDGE,
  overEdge,
].join(' ')
export const areaIcon = 'block size-(--mono-file-upload-area-icon) text-mono-fg-2 [&>svg]:size-full'
export const areaTitle = 'font-mono-strong text-mono-body text-mono-fg-strong'
/** On the accent fill of the area, while the user holds files above it, the muted text has a low contrast. */
const areaText = 'text-mono-fg-muted [[data-over]_&]:text-mono-fg-2'
export const areaHint = `text-mono-small ${areaText}`
export const areaPaste = `text-mono-caption ${areaText}`
/** A touch screen has no drop and no paste: the title and the texts are different. */
export const onlyPointer = '[display:var(--upload-pointer)]'
export const onlyTouch = '[display:var(--upload-touch)]'

/**
 * The tiles. file-upload/progress: with a larger text, a tile is larger too, and two tiles have room next to each other.
 * tan(atan2(1rem, 16px)) is the text size of the user as a number: 1 at 100 %, and 2 at 200 %.
 */
export const grid = [
  'm-0 flex list-none flex-wrap gap-(--mono-file-upload-tile-gap) p-0 select-none [-webkit-touch-callout:none]',
  '[--upload-tile:max(var(--mono-file-upload-tile-size),min(var(--mono-file-upload-tile-size)_*_tan(atan2(1rem,16px)),(100%_-_var(--mono-file-upload-tile-gap))_/_2))]',
].join(' ')
/** A tile is a square. It is higher only when its text needs more room. */
const square = 'w-(--upload-tile) aspect-square'

/**
 * A tile. file-upload/motion: the CSS moves it with spring-quick, and with spring-sheet at the release of a drag. With
 * reduced motion, it has no transition.
 */
export const tile = [
  `relative grid shrink-0 rounded-mono-lg bg-mono-raised ${square}`,
  // The first time is the time of the position: file-upload.move.ts reads it, and sets it to 0 during a drag.
  '[transition-property:translate,scale,box-shadow]',
  '[transition-duration:var(--tile-time,var(--mono-spring-quick-duration)),var(--mono-duration-fast),var(--mono-duration-fast)]',
  '[transition-timing-function:var(--tile-ease,var(--mono-spring-quick)),var(--mono-easing-standard),var(--mono-easing-standard)]',
  'data-[release]:[--tile-time:var(--mono-spring-sheet-duration)] data-[release]:[--tile-ease:var(--mono-spring-sheet)]',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
  // The tile that the user moves is above the other tiles. A drag lifts it until the release.
  'data-[held]:z-1 data-[lifted]:shadow-mono-overlay',
  'scale-[var(--tile-lift,none)] data-[lifted]:[--tile-lift:var(--tile-still,var(--mono-scale-lift))]',
  'data-[release]:[--tile-still:1] motion-reduce:[--tile-still:1] [[data-motion=reduced]_&]:[--tile-still:1]',
].join(' ')
export const tileRefused = `relative grid shrink-0 rounded-mono-lg bg-mono-danger-soft shadow-[inset_0_0_0_var(--mono-file-upload-tile-ring)_var(--mono-color-role-danger)] ${square} ${EDGE} forced-colors:-outline-offset-1`

/** The picture fills the tile. A picture has no mirror in right-to-left. */
export const picture = 'pointer-events-none absolute inset-0 block size-full rounded-mono-lg object-cover'
/** A dark shade below the text of the tile, thus the text is visible on each picture. */
export const shade = 'pointer-events-none absolute inset-0 rounded-mono-lg bg-mono-media-scrim'

/** file-upload/forced-colors: a border shows the edge of a tile. The focus ring is an outline, thus the two can show together. */
const tileEdge = 'forced-colors:border forced-colors:border-solid forced-colors:border-[CanvasText]'

/** The handle: the full tile is the target. Its ring is above the picture. */
export const handle = [
  'absolute inset-0 m-0 block size-full cursor-grab rounded-mono-lg border-0 bg-transparent p-0 active:cursor-grabbing',
  'shadow-[inset_0_0_0_var(--handle-width,var(--mono-file-upload-tile-ring))_var(--handle-ring,var(--mono-color-role-line-subtle))]',
  'aria-pressed:[--handle-ring:var(--mono-color-role-fg-strong)] aria-pressed:[--handle-width:var(--mono-file-upload-tile-picked-ring)]',
  tileEdge,
  'forced-colors:aria-pressed:border-(length:--mono-file-upload-tile-picked-ring) forced-colors:aria-pressed:border-[Highlight]',
  FOCUS,
].join(' ')

/** The line of a tile that has no handle. */
export const line = `pointer-events-none absolute inset-0 rounded-mono-lg shadow-[inset_0_0_0_var(--mono-file-upload-tile-ring)_var(--mono-color-role-line-subtle)] ${tileEdge}`

/** The content of a tile with a state: the sign, the text, and the action, one below the other. It fills the tile. */
export const content = [
  'pointer-events-none relative flex min-w-0 flex-col items-center [justify-content:var(--upload-place,center)] text-center',
  'gap-[var(--upload-gap,var(--mono-file-upload-tile-content-gap))] px-(--mono-file-upload-tile-padding) pt-[var(--upload-top,var(--mono-file-upload-tile-padding))]',
  'pb-[var(--upload-bottom,var(--mono-file-upload-tile-padding))] text-mono-caption [&>button]:pointer-events-auto',
].join(' ')
export const contentMuted = 'text-[color:var(--upload-text,var(--mono-color-role-fg-muted))]'
/**
 * On the shade, the sign, the type, and the name have the color of the percentage. An empty item above them and one below them keep them at
 * the center of the tile. The one below keeps the place of the percentage free: with a larger text, the name goes up, and the tile is higher.
 * It is 1 px smaller than this place. Thus, with the usual text size, Latin text stays exactly at the center. A script with higher lines goes
 * up by some pixels.
 */
export const contentShaded = [
  '[--upload-text:var(--mono-color-media-fg)] before:flex-1 after:flex-1 after:text-mono-small',
  'after:min-h-[calc(1lh+var(--mono-file-upload-bar-gap)+var(--mono-file-upload-bar-height)+var(--mono-file-upload-bar-inset)-var(--mono-file-upload-tile-padding)-var(--mono-file-upload-tile-content-gap)-1px)]',
].join(' ')
/** The label of the cover and the remove button are in the first row of the tile. With this class, the row stays free too. */
export const contentShadedTop =
  'before:text-mono-micro before:min-h-[calc(max(1lh,var(--mono-file-upload-remove-size))+var(--mono-file-upload-label-inset)-var(--mono-file-upload-tile-padding)-var(--mono-file-upload-tile-content-gap))]'
export const contentProblem = 'font-mono-strong text-mono-danger-text'
/**
 * A failed file has the most content: a text of one or two lines, the name, and the action. The content is at the bottom of
 * the tile with small spaces, thus the first line is not below the remove button.
 */
export const contentFailed = '[--upload-place:flex-end] [--upload-top:0px] [--upload-gap:var(--mono-file-upload-tile-failed-gap)] [--upload-bottom:var(--mono-file-upload-tile-failed-gap)]'
/** With no sign, this space keeps the first line below the middle of the remove button. A long text makes the tile higher. */
export const failedTop = 'h-[calc(var(--mono-file-upload-label-inset)+var(--mono-file-upload-remove-size)/2)] shrink-0'
/** The cover has two marks in this row, the label and the remove button. Thus the sign has no place, and the text starts below the row. */
export const failedCover = 'h-[calc(var(--mono-file-upload-label-inset)+var(--mono-file-upload-remove-size))] shrink-0'
/** The sign is an item of the content, thus it needs no display of its own. */
export const sign = 'size-(--mono-file-upload-tile-sign-size) shrink-0 [&>svg]:size-full'
/** The spinner reads the icon size of its context. */
export const spinner = 'inline-flex [--mono-size-icon:var(--mono-file-upload-tile-sign-size)]'
/** The name of a file that has no picture. */
export const namePlace = 'w-full shrink-0'
export const nameCenter = 'flex justify-center'
export const fileName = 'font-mono-regular text-[color:var(--upload-text,var(--mono-color-role-fg))]'
export const fileType = 'font-mono-code font-mono-strong text-mono-small text-[color:var(--upload-text,var(--mono-color-role-fg-2))]'

/** file-upload/progress: the percentage and the bar, at the bottom of the tile. */
export const amount =
  'pointer-events-none absolute inset-x-(--mono-file-upload-bar-inset) bottom-(--mono-file-upload-bar-inset) flex flex-col gap-(--mono-file-upload-bar-gap) font-mono-code text-mono-small text-mono-media-fg tabular-nums'
export const barTrack = `block h-(--mono-file-upload-bar-height) w-full overflow-hidden rounded-mono-full bg-mono-media-track ${EDGE}`
/** The fill grows from the start side. The tile sets --upload-fraction from 0 to 1. */
export const barFill = [
  'block size-full origin-left scale-x-(--upload-fraction) rounded-mono-full bg-mono-media-fg forced-colors:bg-[Highlight] rtl:origin-right',
  'transition-[scale] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/** The labels on the picture. The sizes of the pill come from this geometry. With forced colors, they keep their colors, as the picture does. */
const pill = 'pointer-events-none forced-colors:forced-color-adjust-none absolute inset-s-(--mono-file-upload-label-inset) [--media-pill-height:var(--mono-file-upload-label-height)] [--media-pill-padding:var(--mono-file-upload-label-padding)]'
export const cover = `${pill} top-(--mono-file-upload-label-inset)`
export const length = `${pill} bottom-(--mono-file-upload-label-inset)`

/** The place of the remove button, and its sizes. */
export const remove =
  'absolute top-(--mono-file-upload-label-inset) inset-e-(--mono-file-upload-label-inset) flex [--media-button-size:var(--mono-file-upload-remove-size)] [--media-button-icon:var(--mono-file-upload-remove-icon)]'

export const add = [
  'flex w-full cursor-pointer flex-col items-center justify-center gap-(--mono-file-upload-add-gap) wrap-anywhere',
  'm-0 rounded-mono-lg border-0 p-(--mono-file-upload-tile-padding) font-mono-text text-mono-small text-mono-fg-2',
  'bg-[color:var(--upload-fill,var(--add-hover,transparent))] not-data-[disabled]:hover:[--add-hover:var(--mono-color-role-hover)]',
  'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-(--mono-opacity-disabled)',
  ring,
  over,
  invalid,
  colors,
  FOCUS,
  CONTROL_EDGE,
  overEdge,
].join(' ')
/** The place of the action that adds a file: a tile. */
export const addPlace = `grid shrink-0 ${square}`
export const addIcon = 'block size-(--mono-file-upload-add-icon) [&>svg]:size-full'

/** file-upload/refuse: one line for each refused file. */
export const problems = 'm-0 flex list-none flex-col gap-(--mono-file-upload-problem-gap) p-0 text-mono-small text-mono-danger-text'
export const problem = 'flex items-start gap-(--mono-file-upload-add-gap)'
/** The icon is at the center of the first line. */
export const problemIcon = 'flex h-lh shrink-0 items-center [&>svg]:size-(--mono-file-upload-problem-icon)'
export const status = 'flex items-center gap-(--mono-file-upload-area-gap) text-mono-small text-mono-fg-2 [--mono-size-icon:var(--mono-file-upload-problem-icon)]'
