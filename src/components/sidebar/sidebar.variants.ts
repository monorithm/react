// The look of the Sidebar (contract: ir/contracts/sidebar.json). Each size comes from the tokens and from
// --mono-sidebar-* (components.css).

/**
 * The bar: 240 px with a line at its end side (sidebar/bar). It scrolls when it is higher than the window (sidebar/scroll). A
 * larger text of the user makes it wider: a long word then stays on one line.
 */
export const bar = [
  'relative flex w-[max(var(--mono-size-sidebar),var(--mono-sidebar-width-text))] shrink-0 flex-col gap-(--mono-sidebar-group-gap) overflow-y-auto not-data-[fits]:overscroll-contain bg-mono-bg',
  // The App shell sets --navigation-safe-bottom: the fill goes to the bottom edge, and the destinations stay above it.
  'px-(--mono-sidebar-padding-inline) pt-(--mono-sidebar-padding-block) pb-[calc(var(--mono-sidebar-padding-block)+var(--navigation-safe-bottom,0px))]',
  // sidebar/keyboard: the focus ring of a destination at the edge of a list that scrolls is not cut.
  'scroll-py-[calc(var(--mono-focus-ring-width)+var(--mono-focus-ring-offset))]',
  'border-0 border-e-(length:--mono-sidebar-line) border-solid border-mono-line-subtle',
].join(' ')

export const groupLabel = [
  'flex min-h-(--mono-sidebar-group-label-height) items-center ps-(--mono-sidebar-destination-padding)',
  'mb-(--mono-sidebar-destination-gap) text-mono-caption text-mono-fg-muted wrap-anywhere',
].join(' ')
export const list = 'm-0 flex list-none flex-col gap-(--mono-sidebar-destination-gap) p-0'

/**
 * A destination: the full row is the target (sidebar/destination). A long label makes it higher, and the space above and below
 * the label does not change (sidebar/label-long).
 */
export const destination = [
  'relative flex min-h-(--mono-size-nav-item) w-full items-center gap-(--mono-sidebar-icon-gap) rounded-mono-md px-(--mono-sidebar-destination-padding)',
  'py-[calc((var(--mono-size-nav-item)-var(--mono-line-height-body))/2)]',
  'select-none text-mono-body no-underline [-webkit-tap-highlight-color:transparent]',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')

// sidebar/forced-colors: the browser removes the fill. The system colors then show the current destination and its ring.
const current = [
  'bg-mono-selected text-mono-fg',
  'forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:focus-visible:outline-[CanvasText]',
].join(' ')
// sidebar/disabled: the content has the disabled opacity. The focus ring stays visible.
const disabled = 'cursor-not-allowed *:opacity-(--mono-opacity-disabled)'
/** The state of a destination. The component picks one of them, thus two classes never set the same property. */
export const destinations = {
  // sidebar/hover: Tailwind puts hover: in @media (hover: hover).
  default: 'cursor-pointer text-mono-fg-2 hover:bg-mono-hover hover:text-mono-fg active:bg-mono-pressed',
  current: `cursor-pointer ${current}`,
  disabled: `${disabled} text-mono-fg-2`,
  disabledCurrent: `${disabled} ${current}`,
} as const

export const icon = 'inline-flex size-(--mono-size-icon) shrink-0 items-center justify-center [&>svg]:size-full'
/** An icon that points forward or back mirrors in right-to-left. An icon of a real object keeps its form. */
export const mirrored = 'rtl:-scale-x-100'
export const label = 'min-w-0 flex-1 text-start wrap-anywhere'
export const labelCurrent = 'font-mono-strong'
/** sidebar/forced-colors: the count of the current destination is on the fill of the system. It has the color of the label. */
export const countCurrent = 'forced-colors:bg-[HighlightText] forced-colors:text-[Highlight]'
/** sidebar/count: a dot of 8 px in the accent color, at the end side. With forced colors, it has the color of its row. */
const dot = 'size-(--mono-sidebar-dot-size) shrink-0 rounded-mono-full bg-mono-accent'
export const dots = {
  default: `${dot} forced-colors:bg-[LinkText]`,
  current: `${dot} forced-colors:bg-[HighlightText]`,
} as const
