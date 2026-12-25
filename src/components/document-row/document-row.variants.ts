// The look of the Document row (contract: ir/contracts/document-row.json). The tokens and the geometry of the contract
// (--mono-document-row-*, components.css) give each value.

/** The list of the rows. */
export const list = 'm-0 flex list-none flex-col p-0'
/** An item of the list: a line of 1 px between two rows. */
export const item = 'min-w-0 border-0 border-solid border-mono-line-subtle not-first:border-t-(length:--mono-document-row-row-line)'

/** The row. document-row/size: the page is the highest part in each state, thus the height does not change. */
export const row = 'flex min-w-0 items-center gap-(--mono-document-row-row-gap) px-(--mono-document-row-row-padding-inline) py-(--mono-document-row-row-padding-block)'

/** The page: a small sheet with a fold at its top right corner, as on a sheet of paper. It has no mirror. */
export const page = [
  'relative grid shrink-0 place-items-end justify-center overflow-hidden',
  'h-(--mono-document-row-page-height) w-(--mono-document-row-page-width) pb-(--mono-document-row-page-text-bottom)',
  'rounded-mono-sm bg-mono-selected font-mono-code font-mono-strong text-(length:--mono-document-row-page-text-size) leading-none',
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
 * document-row/name-cut: the two parts on one line. The first part gives its space and shows the three dots. dir="auto"
 * on the element gives the line the direction of the name (document-row/direction).
 */
export const nameLine = 'flex w-fit max-w-full min-w-0 overflow-hidden whitespace-pre'
export const nameStart = 'min-w-0 overflow-hidden text-ellipsis'
export const nameEnd = 'shrink-0'

/** The second line: the details, the amount of the upload, or the message. */
const line = 'max-w-full min-w-0 text-mono-caption'
export const details = `${line} text-mono-fg-muted tabular-nums`
export const message = `${line} text-mono-danger-text`
export const uploading = `${line} flex w-full items-center gap-(--mono-document-row-bar-gap) text-mono-fg-muted tabular-nums`
export const examining = `${line} flex items-center gap-(--mono-document-row-spinner-gap) text-mono-fg-muted [--mono-size-icon:var(--mono-document-row-spinner-size)]`

/** document-row/uploading: the bar. In a narrow row, it gives its space to the amount. */
export const barTrack = 'h-(--mono-document-row-bar-height) w-(--mono-document-row-bar-width) min-w-0 overflow-hidden rounded-mono-full bg-mono-selected'
/** The fill grows from the start side. The component sets --document-fraction from 0 to 1. */
export const barFill = [
  'block size-full origin-left scale-x-(--document-fraction) rounded-mono-full bg-mono-accent rtl:origin-right',
  'transition-[scale] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')
export const amount = 'shrink-0'

export const actions = 'flex shrink-0 items-center'
