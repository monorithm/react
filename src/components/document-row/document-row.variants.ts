// The look of the Document row (contract: ir/contracts/document-row.json). The tokens and the geometry of the contract
// (--mono-document-row-*, components.css) give each value.
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

/** The list of the rows. */
export const list = 'm-0 flex list-none flex-col p-0'
/** An item of the list: a line of 1 px between two rows. */
export const item = 'min-w-0 border-0 border-solid border-mono-line-subtle not-first:border-t-(length:--mono-document-row-row-line)'

/**
 * The row. document-row/size: the page is the highest part in each state, thus the height does not change. The texts start
 * at the start side, also in a parent that centers its text.
 */
export const row = [
  'flex min-w-0 flex-wrap items-center text-start gap-(--mono-document-row-row-gap) px-(--mono-document-row-row-padding-inline) py-(--mono-document-row-row-padding-block)',
  // document-row/focus: a script gives the row the focus when its actions go away. The ring follows the medium radius.
  'rounded-mono-md',
  FOCUS,
].join(' ')

/**
 * The page: a small sheet with a fold at its top right corner, as on a sheet of paper. It has no mirror. document-row/page: the
 * type follows the text size of the user, and it stops when four letters fill the width of the page.
 */
export const page = [
  'relative grid shrink-0 place-items-end justify-center overflow-hidden',
  'h-(--mono-document-row-page-height) w-(--mono-document-row-page-width) pb-(--mono-document-row-page-text-bottom)',
  'rounded-mono-sm bg-mono-selected font-mono-code font-mono-strong text-[length:min(var(--mono-document-row-page-text-size),var(--mono-document-row-page-text-max-size))] leading-none tracking-(--mono-letter-spacing-code)',
  'text-[color:var(--document-type,var(--mono-color-role-fg-2))]',
  "before:absolute before:top-0 before:right-0 before:size-(--mono-document-row-page-fold) before:content-['']",
  'before:rounded-bl-(--mono-document-row-page-fold-radius) before:bg-mono-line-strong',
  // document-row/forced-colors: the browser removes the fills. The system colors then show the edge and the fold.
  'forced-colors:before:bg-[CanvasText]',
  EDGE,
].join(' ')
/** document-row/refused: the type has the danger text color. The message also tells the problem. */
export const pageRefused = '[--document-type:var(--mono-color-role-danger-text)]'

/**
 * document-row/size: a box that knows if the text of the user is larger than 130 %. No query of CSS gives the size of
 * the text. Thus the middle element is a container with the width of the box, and with a larger text it is 9,999 px wider. The
 * inner element has the width of the box again, and the outer element cuts the difference. In the box, the variant
 * @min-[9999px]: is for a larger text.
 */
export const scaleBox = 'block min-w-0 overflow-x-clip [--text-larger:clamp(0px,(1rem_-_20.8px)_*_99999,9999px)]'
export const scaleQuery = '@container block w-[calc(100%+var(--text-larger))]'
export const scaleContent = 'w-[calc(100%-var(--text-larger))]'

/**
 * The name and the details. They need 80 px next to the actions, and 224 px with a text size of 200 %. With less room, the
 * actions go below them. The page stays next to them (max-width).
 */
export const text = 'flex-[1_1_calc(9rem-64px)] max-w-[calc(100%-var(--mono-document-row-page-width)-var(--mono-document-row-row-gap))]'
export const textLines = 'flex flex-col items-start gap-(--mono-document-row-text-gap) @min-[9999px]:[--document-lines:normal]'
export const name = 'text-mono-body font-mono-strong text-mono-fg-strong'

/**
 * document-row/name-cut: the parts on one line. dir="auto" on the element gives the line the direction of the name
 * (document-row/direction). The first part gives its space first, and shows the three dots. It keeps the width of three
 * digits, thus the dots always show. Then the last characters give their space, from their start. The extension stays.
 * With a text size of more than 130 %, the parts are one text that wraps.
 */
export const nameLine = [
  'relative w-fit max-w-full min-w-0 overflow-hidden wrap-anywhere [display:var(--name-line,flex)] [white-space:var(--name-space,pre)]',
  '@min-[9999px]:[--name-line:block] @min-[9999px]:[--name-space:pre-wrap] @min-[9999px]:[--name-part:inline] @min-[9999px]:[--name-copy:none]',
].join(' ')
/** The hidden copy of the text gives the minimum width: three digits, but not more than the text. Thus a short name has no gap. */
export const nameStart = [
  '[display:var(--name-part,grid)] shrink-[9999] grid-cols-[minmax(auto,max-content)]',
  'before:invisible before:[display:var(--name-copy,block)] before:h-0 before:w-[3ch] before:max-w-max before:[grid-area:1/1] before:content-[attr(data-text)]',
].join(' ')
export const nameCut = 'min-w-0 overflow-hidden text-ellipsis [grid-area:1/1]'
export const nameWhole = 'shrink-0'
export const nameKept = '[display:var(--name-part,flex)] min-w-0 justify-end overflow-hidden'
export const nameExtension = 'shrink-0'

/**
 * The second line: the details, the amount of the upload, or the message. document-row/size: each one stays on one line, and
 * its end is cut. Only the message can use more lines, and it breaks a long word, for example an address.
 */
const line = 'max-w-full min-w-0 text-mono-caption'
const oneLine = 'overflow-hidden text-ellipsis wrap-anywhere [white-space:var(--document-lines,nowrap)]'
export const details = `${line} ${oneLine} text-mono-fg-muted tabular-nums`
export const message = `${line} wrap-anywhere text-mono-danger-text`
export const uploading = `${line} flex w-full items-center gap-(--mono-document-row-bar-gap) text-mono-fg-muted tabular-nums [flex-wrap:var(--document-bar-wrap,nowrap)] @min-[9999px]:[--document-bar-wrap:wrap] @min-[9999px]:pt-(--mono-space-1)`
export const examiningText = `min-w-0 ${oneLine}`
export const examining = `${line} flex items-center gap-(--mono-document-row-spinner-gap) text-mono-fg-muted [--mono-size-icon:var(--mono-document-row-spinner-size)]`

/** document-row/uploading: the bar. In a narrow row, it gives its space to the amount first. With a larger text, it has its own line. */
export const barTrack = [
  'h-(--mono-document-row-bar-height) w-[var(--document-bar-width,var(--mono-document-row-bar-width))] min-w-0 shrink-[9999] overflow-hidden rounded-mono-full bg-mono-selected',
  '@min-[9999px]:[--document-bar-width:100%]',
  // document-row/forced-colors: the edge of the track is out of the track, thus it needs 1 px on the two sides.
  'forced-colors:mx-px',
  EDGE,
].join(' ')
/** The fill grows from the start side. The component sets --document-fraction from 0 to 1. */
export const barFill = [
  'block size-full origin-left scale-x-(--document-fraction) rounded-mono-full bg-mono-accent forced-colors:bg-[Highlight] rtl:origin-right',
  'transition-[scale] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')
export const amount = `min-w-0 ${oneLine}`

export const actions = 'ms-auto flex shrink-0 items-center gap-[var(--document-actions-gap,0px)]'
/** View and Download have the gap of the row. The actions of a failed upload have none: the name needs the space. */
export const actionsReady = '[--document-actions-gap:var(--mono-document-row-row-gap)]'
