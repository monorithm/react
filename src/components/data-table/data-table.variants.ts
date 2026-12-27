// The look of the Data table (contract: ir/contracts/data-table.json). Each size comes from the tokens and from
// --mono-data-table-* (components.css). A row sets one local custom property, --dt-fill, and its cells read it. Thus the
// cells that stay at the start side have the same fill as the row, on an opaque surface.
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'

/**
 * A destructive button in a row or in the bulk bar has its soft fill on the surface, and not on the tint of the row or of the bar. If
 * not, the two fills together give its label a low contrast.
 */
const dangerGround = '[&_[data-variant=destructive]]:[--btn-fill:var(--mono-danger-soft-on-surface)]'

/**
 * The fill of a row at hover and when it is selected. A selected row keeps its fill at hover (data-table/row). A soft badge
 * has the surface below its own fill, as a destructive button has.
 */
const rowFill = [
  '[--dt-fill:transparent] not-data-[selected]:hover:[--dt-fill:var(--mono-color-role-hover)]',
  'data-[selected]:[--dt-fill:var(--mono-color-role-accent-soft)] [--badge-ground:var(--mono-color-role-surface)]',
  dangerGround,
].join(' ')

/** data-table/motion: the fill changes in dur-fast. Reduced motion keeps the change of color. */
const fillMotion = 'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)'

/**
 * The container: the surface, a line, and the large radius. The rows of the grid are the toolbar, the chips of the list
 * layout, the rows, and the footer. The bulk bar of the list layout can thus stay at the top of all of them.
 */
export const container = [
  'relative isolate grid w-full min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_auto_auto] overflow-clip text-start print:overflow-visible',
  'rounded-mono-lg border-(length:--mono-data-table-line) border-mono-line bg-mono-surface text-mono-body text-mono-fg',
].join(' ')

const bar = [
  'flex items-center gap-(--mono-data-table-toolbar-gap)',
  'min-h-(--mono-data-table-toolbar-min-height) px-(--mono-data-table-toolbar-padding-inline) py-(--mono-data-table-toolbar-padding-block)',
  'border-b-(length:--mono-data-table-line) border-mono-line-subtle',
].join(' ')

/**
 * The toolbar. Under the bulk bar it is not visible, but it keeps its height: the rows do not move (data-table/bulk). Its
 * place has the tint of the bar, because the bar of the list layout has only one row. While a popup of the toolbar has the
 * focus, the controls are only transparent: when the popup closes, its button can get the focus (data-table/focus-stays).
 */
export const toolbar = cx(
  bar,
  "relative flex-wrap row-start-1 col-start-1 [&[data-covered]>*]:opacity-0 data-[covered='']:invisible",
  "data-[covered]:before:visible data-[covered]:before:absolute data-[covered]:before:inset-0 data-[covered]:before:bg-mono-accent-soft data-[covered]:before:content-['']",
)

/**
 * data-table/focus: in the list layout, the bulk bar stays at the top of the window. The browser scrolls to a control that
 * gets the focus, and the control is not under the bar. useBarHeight gives the height of a bar with more than one row, and useCover
 * the space of an app bar above it.
 */
const belowBar =
  '**:scroll-mt-[calc(var(--dt-top,var(--dt-above,0px))+var(--dt-bar,var(--mono-size-control-md)_+_2*var(--mono-data-table-toolbar-padding-block))+var(--mono-space-2))]'

/**
 * The bulk bar: the accent tint on the surface, in the place of the toolbar (data-table/bulk). It has one row: thus it is not
 * higher than the toolbar, and it does not cover the chips.
 */
export const bulkBar = {
  // Only with a very large text in a narrow table, Clear selection goes to a second row. If not, the bar would cut it.
  table: cx(bar, dangerGround, 'flex-wrap z-4 row-start-1 col-start-1 bg-mono-surface bg-[linear-gradient(var(--mono-color-role-accent-soft),var(--mono-color-role-accent-soft))]'),
  // In the list layout, the page scrolls. The bar stays at the top until the end of the list, below the app bar of an app shell. During
  // a long press, it takes no pointer (useLongPress).
  list: cx(
    bar,
    dangerGround,
    'z-4 row-start-1 row-end-[-1] col-start-1 self-start sticky top-[var(--dt-top,var(--app-shell-cover,0px))] in-data-[held]:pointer-events-none',
    'bg-mono-surface bg-[linear-gradient(var(--mono-color-role-accent-soft),var(--mono-color-role-accent-soft))]',
  ),
} as const

export const bulkCount = 'shrink-0 whitespace-nowrap font-mono-strong text-mono-fg-strong tabular-nums'
/** The row of the actions, between the count and Clear selection. It has the free space of the bar (useFitting). */
export const bulkActions = 'relative flex min-w-(--mono-size-control-md) flex-1 items-center justify-end gap-(--mono-data-table-toolbar-gap)'
/** An action with no space in the row: it is in the menu. It is not visible, but it keeps its width for the next measurement. */
export const bulkAction = 'w-max shrink-0 data-[away]:absolute data-[away]:invisible'
/** The title of the toolbar. */
export const heading = 'font-mono-strong text-mono-fg-strong'
/** The controls at the end side of the toolbar. In a narrow toolbar, they go to the next line together. */
export const endControls = 'ms-auto flex flex-wrap items-center justify-end gap-(--mono-data-table-toolbar-gap)'

/** The search field: 240 px in the table layout. In the list layout, 240 px or more: the other controls go to the next line. */
export const search = {
  table: 'w-(--mono-data-table-search-width) max-w-full',
  list: 'min-w-0 flex-[1_1_var(--mono-data-table-search-width)]',
} as const

/** The chips of the list layout: one row that scrolls horizontally. Its scroll bar does not show (data-table/list). */
export const chipRow = [
  belowBar,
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

/**
 * The box of the rows. In the table layout, it scrolls in the two directions (data-table/header). On paper, it does not
 * scroll: all the rows and all the columns show (data-table/pages).
 */
export const viewport = {
  table: cx(
    'relative row-start-3 col-start-1 min-w-0 overflow-auto overscroll-x-contain aria-busy:min-h-[var(--dt-height,0px)]',
    'max-h-[var(--dt-max,var(--mono-data-table-viewport-max-height))] print:max-h-none print:overflow-visible',
    // data-table/focus: the browser scrolls to a control that gets the focus, of the table or of the app. The control is then
    // not under the header or the identifier.
    'scroll-pt-[calc(var(--dt-head,0px)+var(--mono-space-2))] scroll-ps-[var(--dt-stay,0px)]',
    ringInside,
  ),
  list: cx('row-start-3 col-start-1 min-w-0', ringInside),
} as const

/**
 * The controls of the header, and those of the cells that stay at the start side, are always in view. When they get the focus,
 * the box does not scroll: these margins move their place by the scroll padding of the box (data-table/focus).
 */
const focusPlace = {
  header: '**:scroll-mt-[calc((var(--dt-head,0px)+var(--mono-space-2))*-1)] **:scroll-mb-[calc(var(--dt-head,0px)+var(--mono-space-2))]',
  stay: '**:scroll-ms-[calc(var(--dt-stay,0px)*-1)] **:scroll-me-[var(--dt-stay,0px)]',
} as const

/** The table. Separate borders: a collapsed border does not stay with a header that stays at the top. */
export const table = [
  'w-full border-separate border-spacing-0',
  // With no footer, the line of the container is also the line below the last row (data-table/pages).
  'in-data-[footer=none]:[&>tbody>:last-child]:[--dt-last-color:transparent] in-data-[footer=none]:[&>tbody>:last-child]:[--dt-last-line:0px]',
].join(' ')

/** The padding of a cell with a value. The cells of the checkbox and of the actions have their own. */
export const cellPadding = 'px-(--mono-data-table-cell-padding-inline)'

/**
 * A line of a cell, inside its height. Thus a row is 44 px high, also with its line. With forced colors, the browser removes
 * the shadow. Then a bar in the color of the system shows the line (data-table/forced-colors). It has no part in the height.
 */
const line = [
  'shadow-[inset_0_calc(var(--mono-data-table-line)*-1)_0_var(--dt-line)]',
  // The bar needs a cell with a position. The class of a cell that stays in view is stronger.
  'forced-colors:[:where(&)]:relative',
  "forced-colors:before:absolute forced-colors:before:inset-x-0 forced-colors:before:top-auto forced-colors:before:bottom-0 forced-colors:before:content-['']",
  'forced-colors:before:h-[var(--dt-last-line,var(--mono-data-table-line))] forced-colors:before:bg-[CanvasText]',
].join(' ')

/** A header cell: it stays at the top when the rows scroll (data-table/header). */
export const headerCell = cx(
  line,
  focusPlace.header,
  'sticky top-0 whitespace-nowrap bg-mono-surface [--dt-line:var(--mono-color-role-line)]',
  'h-(--mono-data-table-header-height) text-mono-caption font-mono-strong text-mono-fg-muted',
)
/** The layer of a header cell: over the rows. The headers that also stay at the start side are over the other headers. */
export const headerLayer = { default: 'z-2', stay: cx('z-3', focusPlace.stay) } as const

/** The alignment of a column: numbers and amounts at the end side (data-table/values). */
export const align = { start: 'text-start', end: 'text-end' } as const

/** data-table/density: the target of a small control is the minimum target of the density or more, at its center. */
const target = [
  "relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-['']",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')

/** The button of a header (data-table/sort). Its padding goes past the edges of the text, thus the text stays aligned. */
export const sortButton = [
  'inline-flex min-h-(--mono-size-control-sm) cursor-pointer items-center gap-(--mono-data-table-sort-gap) rounded-mono-sm',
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

export const row = cx(rowFill, fillMotion, 'group/row bg-[color:var(--dt-fill)] break-inside-avoid')

/** The cell of a row: 44 px high in the two densities (data-table/row, data-table/density). */
export const cell = cx(line, 'h-(--mono-data-table-row-height) whitespace-nowrap text-mono-body [--dt-line:var(--dt-last-color,var(--mono-color-role-line-subtle))]')

/**
 * The cells that stay at the start side: the checkbox and the identifier (data-table/header). They have an opaque
 * surface, and the fill of the row on it. When the table scrolls horizontally, the identifier shows a line at its end.
 */
export const stay = {
  cell: [
    focusPlace.stay,
    'sticky z-1 bg-mono-surface',
    "before:absolute before:inset-x-0 before:top-0 before:bottom-[var(--dt-last-line,var(--mono-data-table-line))] before:-z-1 before:bg-[color:var(--dt-fill)] before:content-['']",
    'before:transition-[background-color] before:duration-(--mono-duration-fast) before:ease-(--mono-easing-standard)',
  ].join(' '),
  select: 'start-0',
  /** The identifier comes after the column of the checkboxes. */
  after: 'start-(--mono-data-table-select-width)',
  edge: [
    "after:pointer-events-none after:absolute after:inset-y-0 after:end-0 after:w-(--mono-data-table-line) after:content-['']",
    'in-data-[scrolled]:after:bg-mono-line forced-colors:in-data-[scrolled]:after:bg-[CanvasText]',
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
/**
 * The part of a text that the search finds (data-table/match-sign). It has no other weight: the identifier has the strong
 * weight in each row, and the columns keep their width. The line shows the mark on a selected row, which has the same fill.
 * With forced colors, the browser removes the shadow, and the colors of the system for a mark show.
 */
export const matchLook = [
  'bg-mono-accent-soft text-inherit shadow-[inset_0_calc(var(--mono-data-table-match-line)*-1)_0_var(--mono-color-role-accent)]',
  'forced-colors:bg-[Mark] forced-colors:text-[MarkText]',
].join(' ')
/** A date with no year has its year on paper (data-table/current-year). */
export const onPaper = { full: 'print:before:content-[attr(data-full)]', short: 'print:hidden' } as const
export const link = cx('rounded-mono-sm underline-offset-2 hover:underline', FOCUS)
/** A link in the table layout. In the list layout, the target is the full item (itemLink). */
export const cellLink = target
/**
 * A long identifier wraps in the table layout (data-table/header). In a table that scrolls, its column has 40 % of the box or
 * less, thus the user can scroll to each other column. A short identifier stays on one line. --dt-box comes from the box
 * (useScrolls).
 */
const wraps =
  'inline-block align-middle whitespace-normal [overflow-wrap:anywhere] [--dt-most:calc(var(--dt-box,100vw)*0.4-2*var(--mono-data-table-cell-padding-inline)-var(--dt-arrow-space,0px))]'
/**
 * A text of the table, in data-text: a line that is not visible and has no height keeps the smallest width of the column, 40 %
 * of the box or less. The text itself has no limit: in a table with free space, the browser gives it that space.
 */
const sized =
  "before:invisible before:block before:h-0 before:max-w-(--dt-most) before:overflow-hidden before:whitespace-nowrap before:content-[attr(data-text)]"
/** The content that the app gives can have a picture: 40 px and this padding have the height of a row. It always has the limit. */
const limited = 'w-max max-w-(--dt-most)'
// The line below the identifier takes the padding away, and its box has one padding for the two lines (stack).
const padding = { text: 'py-[var(--dt-name-padding,var(--mono-space-2))]', cell: 'py-[var(--dt-name-padding,var(--mono-space-0-5))]' } as const
export const wrap = {
  text: cx(wraps, sized, padding.text),
  code: cx(wraps, sized, 'before:font-mono-code before:text-mono-caption before:font-mono-regular', padding.text),
  value: cx(wraps, limited, padding.text),
  cell: cx(wraps, limited, padding.cell),
} as const
/**
 * The identifier with a line below it, in the tablet layout (data-table/tablet). The two lines, their gap, and the padding have
 * the height of a row. With this gap, the focus ring of the link does not touch the text below it.
 */
export const stack = [
  'flex flex-col items-start gap-(--mono-data-table-below-gap) [--dt-name-padding:0px]',
  'pt-(--mono-data-table-below-padding-top) pb-(--mono-data-table-below-padding-bottom)',
].join(' ')
/** The target of the link starts at the top of the row. Thus the minimum target of touch is the full height of the row. */
export const stackLink = [
  "relative after:absolute after:start-0 after:-top-(--mono-data-table-below-padding-top) after:size-full after:content-['']",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')
export const belowLine = cx(wraps, limited, 'text-mono-caption text-mono-fg-2')
/** The header of the identifier wraps too, or its text makes the column wider. The arrow of the sort has its own space. */
export const wrapHeader = cx(
  wraps,
  sized,
  'py-(--mono-space-1) text-start [button>&]:[--dt-arrow-space:calc(var(--mono-data-table-sort-gap)+var(--mono-data-table-sort-icon))]',
)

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
/** The second line of an item with no amount: its text is small (itemDetails). */
export const skeletonDetails = 'text-mono-small'
/** The second line of the skeleton of an identifier (stack): a full line of small text, and a shape with a space above it. */
export const skeletonBelow = { line: 'flex min-h-[1lh] w-full items-end text-mono-caption', shape: 'w-1/2 min-w-8 leading-none' } as const
/** The place of the menu of an item: with one line of text, the menu gives the item its height. */
export const skeletonActions = 'size-(--mono-size-control-md) shrink-0'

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
export const list = [
  belowBar,
  'flex flex-col in-data-[footer=none]:[&>:last-child]:[--dt-last-color:transparent]',
].join(' ')

/** An item: the checkbox, the two lines of text, and the actions. The link or the checkbox covers the full item. */
export const item = cx(
  rowFill,
  fillMotion,
  ringInside,
  'group/row relative flex items-center gap-(--mono-data-table-toolbar-gap) bg-[color:var(--dt-fill)] break-inside-avoid',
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
/**
 * While the user selects, the checkbox is the only target of an item: its label covers the item. The box itself is above that
 * target. Thus an automatic test that presses the checkbox at its center finds the checkbox there.
 */
export const itemSelect = {
  place: 'flex w-(--mono-size-control-unit) shrink-0',
  box: "[&>span]:[--mono-checkbox-row-gap:0px] [&_[role=checkbox]]:z-1 after:absolute after:inset-0 after:content-['']",
} as const
/** The two words of the button that starts and ends the selection. They share one cell: the button keeps its width. */
export const selectWords = 'grid [&>*]:col-start-1 [&>*]:row-start-1'
/** The actions are over the target of the item. */
export const itemActions = 'relative z-1 flex shrink-0 items-center'
/** The footer of the list layout: the range, and Load more in its center. */
export const listFooter = [
  belowBar,
  'row-start-4 col-start-1 flex flex-col items-center gap-(--mono-data-table-state-gap)',
  'px-(--mono-data-table-toolbar-padding-inline) py-(--mono-data-table-toolbar-padding-block)',
  'text-mono-small text-mono-fg-2 tabular-nums',
].join(' ')

/**
 * The mark of an item of the Columns menu: the box of a checkbox, 10 px from the label (data-table/columns). The icon takes
 * the color of its place: with forced colors, the browser does not change a color that is on the icon.
 */
export const columnMark = {
  place: 'inline-flex shrink-0 me-(--mono-data-table-column-gap) text-mono-accent-fg',
  icon: 'size-full',
} as const
