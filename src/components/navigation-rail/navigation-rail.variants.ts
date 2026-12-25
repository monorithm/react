// The look of the Navigation rail (contract: ir/contracts/navigation-rail.json). Each size comes from the tokens and from
// --mono-navigation-rail-* (components.css). The sizes are the same in each density.

/** The bar: 72 px with a line at its end side (navigation-rail/bar). It scrolls in a low window. */
export const bar = [
  'relative flex w-(--mono-size-rail) shrink-0 flex-col overflow-y-auto not-data-[fits]:overscroll-contain bg-mono-bg',
  // The App shell sets --navigation-safe-bottom: the fill goes to the bottom edge, and the destinations stay above it.
  'pt-(--mono-navigation-rail-padding-block) pb-[calc(var(--mono-navigation-rail-padding-block)+var(--navigation-safe-bottom,0px))]',
  // navigation-rail/keyboard: the focus ring of a destination at the edge of a list that scrolls is not cut. A scroll bar
  // of 15 px takes the space of the destinations, thus it does not show.
  'scroll-py-[calc(var(--mono-focus-ring-width)+var(--mono-focus-ring-offset))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  'border-0 border-e-(length:--mono-navigation-rail-line) border-solid border-mono-line-subtle',
].join(' ')
export const list = 'm-0 flex list-none flex-col items-center gap-(--mono-navigation-rail-gap) p-0'

/** A destination: the icon above the label, 60 px wide (navigation-rail/target). */
export const destination = [
  'group/rail relative flex min-h-(--mono-size-target-min) w-(--mono-navigation-rail-destination-width) flex-col items-center',
  'gap-(--mono-navigation-rail-destination-gap) rounded-(--mono-navigation-rail-destination-radius) py-(--mono-navigation-rail-destination-padding)',
  'select-none no-underline [-webkit-tap-highlight-color:transparent]',
  // navigation-rail/press: at pointer down, the scale goes to 0.97 in 100 ms. With reduced motion, there is no scale.
  '[--rail-press:var(--mono-scale-press)] not-data-[disabled]:active:scale-[var(--rail-press)]',
  'motion-reduce:[--rail-press:1] [[data-motion=reduced]_&]:[--rail-press:1]',
  '[transition-property:color,scale] [transition-duration:var(--mono-duration-fast),var(--mono-duration-press)] ease-(--mono-easing-standard)',
].join(' ')

// navigation-rail/disabled: the content has the disabled opacity. The focus ring stays visible.
const disabled = 'cursor-not-allowed *:opacity-(--mono-opacity-disabled)'
/** The state of a destination. The component picks one of them, thus two classes never set the same property. */
export const destinations = {
  default: 'cursor-pointer text-mono-fg-2 hover:text-mono-fg-strong',
  current: 'cursor-pointer text-mono-fg-strong',
  disabled: `${disabled} text-mono-fg-2`,
  disabledCurrent: `${disabled} text-mono-fg-strong`,
} as const

/** The mark: a round shape of 44 by 28 px behind the icon (navigation-rail/current). */
export const mark = [
  'relative inline-flex h-(--mono-navigation-rail-mark-height) w-(--mono-navigation-rail-mark-width) shrink-0 items-center justify-center rounded-mono-full',
  'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
// With forced colors, the browser removes the fill. The system colors then show the current destination.
const system = [
  'forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]',
  // The ring of a count or of a dot has the color that is behind it.
  'forced-colors:[--rail-ring:Highlight]',
].join(' ')
export const marks = {
  default: 'group-hover/rail:bg-mono-hover',
  current: `bg-mono-selected ${system}`,
  disabled: '',
  disabledCurrent: `bg-mono-selected ${system}`,
} as const
/** navigation-rail/primary: the primary fill in the same shape, also when the primary destination is the current one. */
const primary = 'bg-mono-primary text-mono-primary-fg'
export const primaryMarks = { default: primary, current: `${primary} ${system}` } as const

export const glyph = 'inline-flex size-(--mono-size-icon-nav) items-center justify-center [&>svg]:size-full'
/** An icon that points forward or back mirrors in right-to-left. An icon of a real object keeps its form. */
export const mirrored = 'rtl:-scale-x-100'

/** The label: 11 px in each density. A long label wraps, also inside a long word (navigation-rail/label). */
export const label = 'grid max-w-full text-center text-mono-tab-label wrap-anywhere'
/** The two layers share one cell of a grid: the strong layer keeps the width. */
export const labelLayer = 'col-start-1 row-start-1'

/** navigation-rail/count: at the top of the icon, on the end side, with a ring of 2 px in the background color. */
const place = 'pointer-events-none absolute top-(--mono-navigation-rail-count-offset-top) start-[calc(50%+var(--mono-navigation-rail-count-offset-start))]'
const ring = 'shadow-[0_0_0_var(--mono-navigation-rail-count-ring)_var(--rail-ring,var(--mono-color-role-bg))]'
/**
 * The space of the count ends before the line of the rail. A short count is at the start of this space. A long count, for
 * example 99+, is wider. Then it goes out at the start side, and the rail does not cut it.
 */
export const countPlace = [
  `${place} flex justify-end`,
  'end-[calc(var(--mono-navigation-rail-count-ring)-(var(--mono-size-rail)-var(--mono-navigation-rail-line)-var(--mono-navigation-rail-mark-width))/2)]',
].join(' ')
export const countBadge = `me-auto ${ring}`
const dot = `${place} ${ring} size-(--mono-navigation-rail-dot-size) rounded-mono-full bg-mono-accent`
/** navigation-rail/forced-colors: the dot has the color of the icon that it is on. */
export const dots = {
  default: `${dot} forced-colors:bg-[LinkText]`,
  current: `${dot} forced-colors:bg-[HighlightText]`,
} as const
