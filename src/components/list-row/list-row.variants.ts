// The look of the List row (contract: ir/contracts/list-row.json). The tokens and the geometry of the contract
// (--mono-list-row-*, components.css) give each value.

/** plain: a row of a list. outline: one row that stands alone. */
export type ListRowVariant = 'plain' | 'outline'

/**
 * The row: the full width is the target (list-row/one-target). One class reads the pressed fill, then the hover fill, then
 * the fill of the variant.
 */
export const row = [
  'box-border flex w-full min-w-0 items-center gap-(--mono-list-row-gap) border-0 text-start text-mono-fg no-underline',
  'bg-[color:var(--row-down,var(--row-over,var(--row-fill)))]',
  'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring',
].join(' ')

export const rows: Record<ListRowVariant, string> = {
  plain: [
    'min-h-(--mono-list-row-min-height) px-(--mono-list-row-padding-inline) py-(--mono-list-row-padding-block) [--row-fill:transparent]',
    // list-row/focus: the ring is on the inner side of the edge.
    'focus-visible:outline-offset-(--mono-list-row-focus-offset)',
  ].join(' '),
  outline: [
    'min-h-(--mono-list-row-outline-min-height) px-(--mono-list-row-outline-padding-inline) py-(--mono-list-row-outline-padding-block)',
    'rounded-mono-lg [--row-fill:var(--mono-color-role-surface)] shadow-[inset_0_0_0_var(--mono-list-row-outline-border)_var(--mono-color-role-line)]',
    'focus-visible:outline-offset-(--mono-focus-ring-offset)',
  ].join(' '),
}

export const rowStates = {
  // list-row/fill: Tailwind puts hover: in @media (hover: hover). Thus a phone shows only the pressed fill. On a fill, a
  // soft badge gets the surface color as its ground, and the second line gets a stronger color on the pressed fill.
  default: [
    'cursor-pointer',
    'hover:[--row-over:var(--mono-color-role-hover)] active:[--row-down:var(--mono-color-role-pressed)]',
    'hover:[--badge-ground:var(--mono-color-role-surface)] active:[--badge-ground:var(--mono-color-role-surface)] active:[--row-muted:var(--mono-color-role-fg-2)]',
  ].join(' '),
  disabled: 'cursor-not-allowed opacity-(--mono-opacity-disabled)',
} as const

/** The start part. An icon has the size of the icons of a navigation. */
export const start = 'flex shrink-0 items-center text-mono-fg-2 [&>svg]:size-(--mono-size-icon-nav)'

/** list-row/long: the texts have one third of this space or more. If the end part leaves less, it goes below them. */
export const content = 'flex min-w-0 flex-1 flex-wrap items-center gap-x-(--mono-list-row-gap) gap-y-(--mono-list-row-end-gap)'
/** list-row/long: a long text goes to more lines. */
export const texts = 'flex min-w-1/3 flex-1 flex-col items-start gap-(--mono-list-row-text-gap) wrap-anywhere'
export const title = 'text-mono-body text-mono-fg'
export const text = 'text-mono-caption text-[color:var(--row-muted,var(--mono-color-role-fg-muted))]'
/** list-row/code */
export const textCode = 'font-mono-code'

/** The end part: the badge is below the value (list-row/layout). */
export const end = 'ms-auto flex max-w-full shrink-0 flex-col items-end gap-(--mono-list-row-end-gap)'
export const value = 'text-mono-body font-mono-strong whitespace-nowrap text-mono-fg-strong tabular-nums'

/** list-row/direction: the chevron mirrors. */
export const chevron = 'size-(--mono-list-row-chevron-size) shrink-0 text-[color:var(--row-muted,var(--mono-color-role-fg-muted))] rtl:-scale-x-100'

/**
 * The list fills its container, also with a negative margin: a list of plain rows goes to the two edges of the screen.
 * list-row/list: plain rows have no line and no gap between them, and outline rows have a gap.
 */
export const list = 'm-0 flex min-w-0 list-none flex-col p-0'
export const item = 'min-w-0 not-first:has-[>[data-variant=outline]]:mt-(--mono-list-row-list-gap)'
