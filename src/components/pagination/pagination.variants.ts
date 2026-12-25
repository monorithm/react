// The look of the Pagination (contract: ir/contracts/pagination.json). Each size comes from the tokens and from
// --mono-pagination-* (components.css).

/** pagination/layouts: the width of the window sets the part that shows. The other part is not in the accessibility tree. */
export const pagesLayouts = { auto: 'hidden mono-tablet:flex', always: 'flex' } as const
export const moreLayouts = { auto: 'flex mono-tablet:hidden', always: 'flex' } as const

export const pages = 'items-center justify-center'
export const row = 'm-0 flex list-none items-center gap-(--mono-pagination-page-gap) p-0'

/** A control of the pages: a page, Previous, or Next (pagination/target). */
export const control = [
  'inline-flex h-(--mono-size-control-md) min-w-(--mono-size-control-md) items-center justify-center rounded-mono-md',
  'select-none border-0 px-(--mono-pagination-page-padding) text-mono-small tabular-nums no-underline',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')

/** The state of a control. A component picks one of them, thus two classes never set the same property. */
export const controls = {
  default: 'cursor-pointer bg-transparent text-mono-fg-2 hover:bg-mono-hover active:bg-mono-pressed',
  // pagination/current: the selected fill, a border of 1 px, and the strong weight.
  current: 'cursor-pointer bg-mono-selected font-mono-strong text-mono-fg-strong shadow-[inset_0_0_0_var(--mono-pagination-current-border)_var(--mono-color-role-line)]',
  disabled: 'cursor-not-allowed bg-transparent text-mono-fg-2 opacity-(--mono-opacity-disabled)',
} as const

export const arrow = 'inline-flex size-(--mono-size-icon) shrink-0 [&>svg]:size-full'
/** pagination/direction: the glyph mirrors in right-to-left. The turn of Previous then stays correct. */
export const arrowBack = 'rotate-180'
export const gap = 'px-(--mono-pagination-gap-padding) text-mono-caption text-mono-fg-muted'

export const more = 'w-full flex-col items-center gap-(--mono-pagination-more-gap) p-(--mono-pagination-more-padding)'
export const count = 'rounded-mono-sm text-mono-caption text-mono-fg-muted tabular-nums'
