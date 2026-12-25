// The look of the Document row (contract: ir/contracts/document-row.json). The tokens and the geometry of the contract
// (--mono-document-row-*, components.css) give each value.
import { FOCUS } from '@monorithm/react/lib/row'

/** The list of the rows. */
export const list = 'm-0 flex list-none flex-col p-0'
/** An item of the list: a line of 1 px between two rows. */
export const item = 'min-w-0 border-0 border-solid border-mono-line-subtle not-first:border-t-(length:--mono-document-row-row-line)'

/** The row. document-row/size: the page is the highest part in each state, thus the height does not change. */
export const row = [
  'flex min-w-0 items-center gap-(--mono-document-row-row-gap) px-(--mono-document-row-row-padding-inline) py-(--mono-document-row-row-padding-block)',
  // document-row/focus: a script gives the row the focus when its actions go away. The ring follows the medium radius.
  'rounded-mono-md',
  FOCUS,
].join(' ')

/** The page: a small sheet with a fold at its top right corner, as on a sheet of paper. It has no mirror. */
export const page = [
  'relative grid shrink-0 place-items-end justify-center overflow-hidden',
  'h-(--mono-document-row-page-height) w-(--mono-document-row-page-width) pb-(--mono-document-row-page-text-bottom)',
  'rounded-mono-sm bg-mono-selected font-mono-code font-mono-strong text-(length:--mono-document-row-page-text-size) leading-none tracking-(--mono-letter-spacing-code)',
  'text-[color:var(--document-type,var(--mono-color-role-fg-2))]',
  "before:absolute before:top-0 before:right-0 before:size-(--mono-document-row-page-fold) before:content-['']",
  'before:rounded-bl-(--mono-document-row-page-fold-radius) before:bg-mono-line-strong',
].join(' ')
/** document-row/refused: the type has the danger text color. The message also tells the problem. */
export const pageRefused = '[--document-type:var(--mono-color-role-danger-text)]'

/** The name and the details. */
export const text = 'flex min-w-0 flex-1 flex-col items-start gap-(--mono-document-row-text-gap)'
export const name = 'text-mono-body font-mono-strong text-mono-fg-strong'

/**
 * document-row/name-cut: the parts on one line. dir="auto" on the element gives the line the direction of the name
 * (document-row/direction). The first part gives its space first, and shows the three dots. It keeps the width of three
 * digits, thus the dots always show. Then the last characters give their space, from their start. The extension stays.
 */
export const nameLine = 'relative flex w-fit max-w-full min-w-0 overflow-hidden whitespace-pre'
export const nameStart = 'min-w-[3ch] shrink-[9999] overflow-hidden text-ellipsis'
export const nameWhole = 'shrink-0'
export const nameKept = 'flex min-w-0 justify-end overflow-hidden'
export const nameExtension = 'shrink-0'

/**
 * The second line: the details, the amount of the upload, or the message. document-row/size: each one stays on one line, and
 * its end is cut. Only the message can use more lines, and it breaks a long word, for example an address.
 */
const line = 'max-w-full min-w-0 text-mono-caption'
const oneLine = 'overflow-hidden text-ellipsis whitespace-nowrap'
export const details = `${line} ${oneLine} text-mono-fg-muted tabular-nums`
export const message = `${line} wrap-anywhere text-mono-danger-text`
export const uploading = `${line} flex w-full items-center gap-(--mono-document-row-bar-gap) text-mono-fg-muted tabular-nums`
export const examiningText = `min-w-0 ${oneLine}`
export const examining = `${line} flex items-center gap-(--mono-document-row-spinner-gap) text-mono-fg-muted [--mono-size-icon:var(--mono-document-row-spinner-size)]`

/** document-row/uploading: the bar. In a narrow row, it gives its space to the amount first. */
export const barTrack = 'h-(--mono-document-row-bar-height) w-(--mono-document-row-bar-width) min-w-0 shrink-[9999] overflow-hidden rounded-mono-full bg-mono-selected'
/** The fill grows from the start side. The component sets --document-fraction from 0 to 1. */
export const barFill = [
  'block size-full origin-left scale-x-(--document-fraction) rounded-mono-full bg-mono-accent rtl:origin-right',
  'transition-[scale] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')
export const amount = `min-w-0 ${oneLine}`

export const actions = 'flex shrink-0 items-center gap-[var(--document-actions-gap,0px)]'
/** View and Download have the gap of the row. The actions of a failed upload have none: the name needs the space. */
export const actionsReady = '[--document-actions-gap:var(--mono-document-row-row-gap)]'
