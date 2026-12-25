// The look of the Data table (contract: ir/contracts/data-table.json). Each size comes from the tokens and from
// --mono-data-table-* (components.css). A row sets one local custom property, --dt-fill, and its cells read it. Thus the
// cells that stay at the start side have the same fill as the row, on an opaque surface.
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'

/**
 * The fill of a row at hover and when it is selected. A selected row keeps its fill at hover (data-table/row). A soft badge
 * has the surface below its own fill. If not, the two fills together give its text a low contrast.
 */
const rowFill = [
  '[--dt-fill:transparent] not-data-[selected]:hover:[--dt-fill:var(--mono-color-role-hover)]',
  'data-[selected]:[--dt-fill:var(--mono-color-role-accent-soft)] [--badge-ground:var(--mono-color-role-surface)]',
].join(' ')

/** data-table/motion: the fill changes in dur-fast. Reduced motion keeps the change of color. */
const fillMotion = 'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)'

/**
 * The container: the surface, a line, and the large radius. The rows of the grid are the toolbar, the chips of the list
 * layout, the rows, and the footer. The bulk bar of the list layout can thus stay at the top of all of them.
 */
export const container = [
  'relative isolate grid w-full min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_auto_auto] overflow-clip text-start',
  'rounded-mono-lg border-(length:--mono-data-table-line) border-mono-line bg-mono-surface text-mono-body text-mono-fg',
].join(' ')

const bar = [
  'flex items-center gap-(--mono-data-table-toolbar-gap)',
  'min-h-(--mono-data-table-toolbar-min-height) px-(--mono-data-table-toolbar-padding-inline) py-(--mono-data-table-toolbar-padding-block)',
  'border-b-(length:--mono-data-table-line) border-mono-line-subtle',
].join(' ')

/**
 * The toolbar. Under the bulk bar it is not visible, but it keeps its height: the rows do not move (data-table/bulk). Its
 * place has the tint of the bar, because the bar of the list layout has only one row.
 */
export const toolbar = cx(
  bar,
  'relative flex-wrap row-start-1 col-start-1 data-[covered]:invisible',
  "data-[covered]:before:visible data-[covered]:before:absolute data-[covered]:before:inset-0 data-[covered]:before:bg-mono-accent-soft data-[covered]:before:content-['']",
)

/** The bulk bar: the accent tint on the surface, in the place of the toolbar (data-table/bulk). */
export const bulkBar = {
  table: cx(bar, 'flex-wrap z-4 row-start-1 col-start-1 bg-mono-surface bg-[linear-gradient(var(--mono-color-role-accent-soft),var(--mono-color-role-accent-soft))]'),
  // In the list layout, the page scrolls. The bar stays at the top until the end of the list. It has one row: thus it is
  // not higher than the toolbar, and it does not cover the chips.
  list: cx(
    bar,
    'z-4 row-start-1 row-end-[-1] col-start-1 self-start sticky top-[var(--dt-top,0px)]',
    'bg-mono-surface bg-[linear-gradient(var(--mono-color-role-accent-soft),var(--mono-color-role-accent-soft))]',
  ),
} as const

export const bulkCount = 'shrink-0 whitespace-nowrap font-mono-strong text-mono-fg-strong tabular-nums'
/** The actions of the bulk bar. In the list layout, they scroll between the count and Clear selection (data-table/bulk). */
export const bulkActions = {
  table: 'contents',
  list: [
    'relative flex min-w-0 flex-1 gap-(--mono-data-table-toolbar-gap) overflow-x-auto overscroll-x-contain [scrollbar-width:none] *:first:ms-auto',
    // A box that scrolls cuts the focus ring of its buttons. This padding is the space of the ring.
    '[--dt-ring:calc(var(--mono-focus-ring-width)+var(--mono-focus-ring-offset))] p-(--dt-ring) -m-(--dt-ring)',
  ].join(' '),
} as const
/** The title of the toolbar. */
export const heading = 'font-mono-strong text-mono-fg-strong'
/** The space between the start side and the end side of the bulk bar. */
export const spacer = 'flex-1'
/** The controls at the end side of the toolbar. In a narrow toolbar, they go to the next line together. */
export const endControls = 'ms-auto flex flex-wrap items-center justify-end gap-(--mono-data-table-toolbar-gap)'

/** The search field: 240 px in the table layout. In the list layout, 240 px or more: the other controls go to the next line. */
export const search = {
  table: 'w-(--mono-data-table-search-width) max-w-full',
  list: 'min-w-0 flex-[1_1_var(--mono-data-table-search-width)]',
} as const

/** The chips of the list layout: one row that scrolls horizontally. Its scroll bar does not show (data-table/list). */
export const chipRow = [
  'relative row-start-2 col-start-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none]',
  'px-(--mono-data-table-toolbar-padding-inline) py-(--mono-data-table-toolbar-padding-block)',
  'border-b-(length:--mono-data-table-line) border-mono-line-subtle',
].join(' ')
/** The set of chips in that row: as wide as its chips, thus they do not wrap. */
export const chipSet = 'w-max'
/** The count of a chip: the muted text color, or the color of the label when the chip is on. */
export const chipCount =
  'text-mono-caption tabular-nums text-[color:var(--dt-count,var(--mono-color-role-fg-muted))] in-aria-pressed:[--dt-count:currentColor]'

/** data-table/focus: the box of the rows shows the focus ring inside its edge, because the container cuts what is outside. */
const ringInside = [
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring',
  'focus-visible:outline-offset-[calc(var(--mono-focus-ring-width)*-1)]',
].join(' ')

/** The box of the rows. In the table layout, it scrolls in the two directions (data-table/header). */
export const viewport = {
  table: cx('relative row-start-3 col-start-1 min-w-0 overflow-auto overscroll-x-contain', ringInside),
  list: cx('row-start-3 col-start-1 min-w-0', ringInside),
} as const

/** The table. Separate borders: a collapsed border does not stay with a header that stays at the top. */
export const table = [
  'w-full border-separate border-spacing-0',
  // With no footer, the line of the container is also the line below the last row (data-table/pages).
  'in-data-[footer=none]:[&>tbody>:last-child]:[--dt-last-color:transparent] in-data-[footer=none]:[&>tbody>:last-child]:[--dt-last-line:0px]',
].join(' ')

/** The padding of a cell with a value. The cells of the checkbox and of the actions have their own. */
export const cellPadding = 'px-(--mono-data-table-cell-padding-inline)'

/** A line of a cell, inside its height. Thus a row is 44 px high, also with its line. */
const line = 'shadow-[inset_0_calc(var(--mono-data-table-line)*-1)_0_var(--dt-line)]'

/** A header cell: it stays at the top when the rows scroll (data-table/header). */
export const headerCell = cx(
  line,
  'sticky top-0 whitespace-nowrap bg-mono-surface [--dt-line:var(--mono-color-role-line)]',
  'h-(--mono-data-table-header-height) text-mono-caption font-mono-strong text-mono-fg-muted',
)
/** The layer of a header cell: over the rows. The headers that also stay at the start side are over the other headers. */
export const headerLayer = { default: 'z-2', stay: 'z-3' } as const

/** The alignment of a column: numbers and amounts at the end side (data-table/values). */
export const align = { start: 'text-start', end: 'text-end' } as const

/** data-table/density: the target of a small control is the minimum target of the density or more, at its center. */
const target = [
  "relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-['']",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')

/** The button of a header (data-table/sort). Its padding goes past the edges of the text, thus the text stays aligned. */
export const sortButton = [
  'inline-flex h-(--mono-size-control-sm) cursor-pointer items-center gap-(--mono-data-table-sort-gap) rounded-mono-sm',
  'px-(--mono-data-table-sort-padding-inline) -mx-(--mono-data-table-sort-padding-inline)',
  'text-[color:var(--dt-label,var(--mono-color-role-fg-muted))] data-[sorted]:[--dt-label:var(--mono-color-role-fg-strong)]',
  'hover:bg-mono-hover hover:[--dt-label:var(--mono-color-role-fg-strong)]',
  // The arrow reads these two: it shows only on the sorted column, and up is half a turn.
  'data-[sorted]:[--dt-arrow:visible] data-[sorted=ascending]:[--dt-turn:180deg]',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  FOCUS,
  target,
].join(' ')

/** The arrow is at the free side of the label. Thus the label stays over the first letter, or over the last figure. */
export const sortSide = { start: 'flex-row', end: 'flex-row-reverse' } as const

/** The arrow. On the other columns it is not visible, but it keeps its place (data-table/sort, data-table/motion). */
export const sortArrow = [
  'size-(--mono-data-table-sort-icon) shrink-0 [visibility:var(--dt-arrow,hidden)] rotate-[var(--dt-turn,0deg)]',
  'transition-[rotate] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

export const row = cx(rowFill, fillMotion, 'group/row bg-[color:var(--dt-fill)]')

/** The cell of a row: 44 px high in the two densities (data-table/row, data-table/density). */
export const cell = cx(line, 'h-(--mono-data-table-row-height) whitespace-nowrap text-mono-body [--dt-line:var(--dt-last-color,var(--mono-color-role-line-subtle))]')

/**
 * The cells that stay at the start side: the checkbox and the identifier (data-table/header). They have an opaque
 * surface, and the fill of the row on it. When the table scrolls horizontally, the identifier shows a line at its end.
 */
export const stay = {
  cell: [
    'sticky z-1 bg-mono-surface',
    "before:absolute before:inset-x-0 before:top-0 before:bottom-[var(--dt-last-line,var(--mono-data-table-line))] before:-z-1 before:bg-[color:var(--dt-fill)] before:content-['']",
    'before:transition-[background-color] before:duration-(--mono-duration-fast) before:ease-(--mono-easing-standard)',
  ].join(' '),
  select: 'start-0',
  /** The identifier comes after the column of the checkboxes. */
  after: 'start-(--mono-data-table-select-width)',
  edge: [
    "after:pointer-events-none after:absolute after:inset-y-0 after:end-0 after:w-(--mono-data-table-line) after:content-['']",
    'in-data-[scrolled]:after:bg-mono-line',
  ].join(' '),
} as const

/** The cell of a checkbox: the full cell is the target (data-table/row). */
export const selectCell = 'w-(--mono-data-table-select-width) min-w-(--mono-data-table-select-width) max-w-(--mono-data-table-select-width) p-0'
/** The checkbox with a label for assistive technology only: no gap, and the box at the center of the cell. */
export const selectBox = 'h-(--mono-data-table-row-height) justify-center [&>span]:[--mono-checkbox-row-gap:0px]'
export const selectBoxHeader = 'h-(--mono-data-table-header-height) justify-center [&>span]:[--mono-checkbox-row-gap:0px]'

/** The cell of the actions: the menu at the end side of the row. */
export const actionsCell = 'w-(--mono-data-table-actions-width) min-w-(--mono-data-table-actions-width) px-(--mono-data-table-actions-padding-inline) text-end'

/** The identifier: a link in the strong text color (data-table/row). */
export const identifier = 'font-mono-strong text-mono-fg-strong tabular-nums'
/** A code: the font of the code and the regular weight, also in the first column (data-table/values). */
export const codeLook = 'font-mono-code text-mono-caption font-mono-regular'
export const link = cx('rounded-mono-sm underline-offset-2 hover:underline', FOCUS)
/** A link in the table layout. In the list layout, the target is the full item (itemLink). */
export const cellLink = target
/**
 * A long identifier wraps in the table layout (data-table/header). Its column has 40 % of the box or less, thus the user can
 * scroll to each other column. A short identifier stays on one line. --dt-box is the width of the box (useScrolls).
 */
export const wrap = [
  'inline-block w-max max-w-[calc(var(--dt-box,100vw)*0.4-2*var(--mono-data-table-cell-padding-inline))]',
  'whitespace-normal align-middle [overflow-wrap:anywhere] py-(--mono-space-2)',
].join(' ')

/** The color and the figures of each type of value (data-table/values). */
export const valueLook = {
  text: 'text-mono-fg',
  number: 'text-mono-fg-2 tabular-nums',
  amount: 'font-mono-strong text-mono-fg-strong tabular-nums',
  date: 'text-mono-fg-2 tabular-nums',
  status: '',
  custom: 'text-mono-fg',
} as const

/** The skeleton of a value: a line of text, not as wide as its column. */
export const skeleton = { start: 'w-3/4 min-w-8', end: 'ms-auto w-1/2 min-w-8' } as const

/** The state that replaces the rows: a title, a text, and an action, at the center (data-table/states). */
export const state = [
  'flex flex-col items-center gap-(--mono-data-table-state-gap) text-center',
  'px-(--mono-data-table-state-padding-inline) py-(--mono-data-table-state-padding-block)',
].join(' ')
export const stateIcon = 'inline-flex size-(--mono-size-icon-lg) text-mono-fg-muted [&>svg]:size-full'
export const stateTitle = { default: 'font-mono-strong text-mono-fg-strong', error: 'font-mono-strong text-mono-danger-text' } as const
export const stateText = 'text-mono-small text-mono-fg-muted'

/** The footer: the range at the start side, and the pager at the end side (data-table/pages). */
export const footer = [
  'row-start-4 col-start-1 flex flex-wrap items-center justify-between gap-(--mono-data-table-pager-gap)',
  'min-h-(--mono-data-table-pager-min-height) px-(--mono-data-table-toolbar-padding-inline) py-(--mono-data-table-pager-padding-block)',
  'text-mono-small text-mono-fg-2 tabular-nums',
].join(' ')
export const pager = 'flex flex-wrap items-center gap-(--mono-data-table-pager-control-gap)'
export const pagerPage = 'px-(--mono-data-table-pager-control-gap) text-center'

// The list layout (data-table/list).
export const list = 'flex flex-col in-data-[footer=none]:[&>:last-child]:[--dt-last-color:transparent]'

/** An item: the checkbox, the two lines of text, and the actions. The link or the checkbox covers the full item. */
export const item = cx(
  rowFill,
  fillMotion,
  ringInside,
  'group/row relative flex items-center gap-(--mono-data-table-toolbar-gap) bg-[color:var(--dt-fill)]',
  'px-(--mono-data-table-item-padding-inline) py-(--mono-data-table-item-padding-block)',
  'border-b-(length:--mono-data-table-line) border-[color:var(--dt-last-color,var(--mono-color-role-line-subtle))]',
)
/** data-table/long-press: the press does not select text, and it does not open the preview of the link. */
export const itemPress = 'touch-manipulation select-none [-webkit-touch-callout:none]'
export const itemText = 'flex min-w-0 flex-1 flex-col gap-(--mono-data-table-item-gap)'
export const itemLine = 'flex min-w-0 items-center justify-between gap-(--mono-data-table-toolbar-gap)'
export const itemDetails = 'min-w-0 text-mono-small text-mono-fg-2 [overflow-wrap:anywhere]'
/** The target of an item is the full item: the link opens the record. */
export const itemLink = "after:absolute after:inset-0 after:content-['']"
/** While the user selects, the checkbox is the only target of an item: its label covers the item. */
export const itemSelect = {
  place: 'flex w-(--mono-size-control-unit) shrink-0',
  box: "[&>span]:[--mono-checkbox-row-gap:0px] after:absolute after:inset-0 after:content-['']",
} as const
/** The actions are over the target of the item. */
export const itemActions = 'relative z-1 flex shrink-0 items-center'
/** The footer of the list layout: the range, and Load more in its center. */
export const listFooter = [
  'row-start-4 col-start-1 flex flex-col items-center gap-(--mono-data-table-state-gap)',
  'px-(--mono-data-table-toolbar-padding-inline) py-(--mono-data-table-toolbar-padding-block)',
  'text-mono-small text-mono-fg-2 tabular-nums',
].join(' ')

/** The mark of an item of the Columns menu: the box of a checkbox, 10 px from the label (data-table/columns). */
export const columnMark = {
  place: 'inline-flex shrink-0 me-(--mono-data-table-column-gap)',
  icon: 'size-full text-mono-accent-fg',
} as const
