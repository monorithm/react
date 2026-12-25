// The look of the List row (contract: ir/contracts/list-row.json). The tokens and the geometry of the contract
// (--mono-list-row-*, components.css) give each value.
import { PAGE_SIDE } from '@monorithm/react/lib/page-side'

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
    'px-(--mono-list-row-padding-inline) py-(--mono-list-row-padding-block) [--row-fill:transparent]',
    '[--row-content:calc(var(--mono-list-row-min-height)-2*var(--mono-list-row-padding-block))]',
    // list-row/focus: the ring is on the inner side of the edge.
    'focus-visible:outline-offset-(--mono-list-row-focus-offset)',
  ].join(' '),
  outline: [
    'px-(--mono-list-row-outline-padding-inline) py-(--mono-list-row-outline-padding-block)',
    '[--row-content:calc(var(--mono-list-row-outline-min-height)-2*var(--mono-list-row-outline-padding-block))]',
    'rounded-mono-lg [--row-fill:var(--mono-color-role-surface)] shadow-[inset_0_0_0_var(--mono-list-row-outline-border)_var(--mono-color-role-line)]',
    // With forced colors, the browser removes the shadow. A border then shows the shape.
    'forced-colors:border-(length:--mono-list-row-outline-border)',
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

/**
 * list-row/long: the texts have one third of this space or more, or the longest word when that is more. If the end part
 * leaves less, it goes below them. list-row/layout: the minimum height of the row is here. On the row itself, a surface with
 * too little space, for example a popover, could make the row lower than its texts.
 */
export const content = 'flex min-h-(--row-content) min-w-0 flex-1 flex-wrap items-center gap-x-(--mono-list-row-gap) gap-y-(--mono-list-row-end-gap)'
/** list-row/long: a long text goes to more lines. Only a word that is longer than the full line is divided. */
export const texts = 'flex min-w-1/3 grow basis-[min-content] flex-col items-start gap-(--mono-list-row-text-gap) wrap-break-word'
export const title = `max-w-full text-mono-body text-mono-fg ${PAGE_SIDE}`
export const text = `max-w-full text-mono-caption text-[color:var(--row-muted,var(--mono-color-role-fg-muted))] ${PAGE_SIDE}`
/** list-row/code */
export const textCode = 'font-mono-code'

/** The end part: the badge is below the value (list-row/layout). */
export const end = 'ms-auto flex max-w-full shrink-0 flex-col items-end gap-(--mono-list-row-end-gap) text-end'
/** list-row/long: the end part does not shrink. Thus only a value that is longer than the full line goes to a second line. */
export const value = `max-w-full text-mono-body font-mono-strong wrap-break-word text-mono-fg-strong tabular-nums ${PAGE_SIDE}`

/** list-row/direction: the chevron mirrors. With forced colors, an icon with a color of its own does not get the color of the system. */
export const chevron =
  'size-(--mono-list-row-chevron-size) shrink-0 text-[color:var(--row-muted,var(--mono-color-role-fg-muted))] forced-colors:text-inherit rtl:-scale-x-100'

/**
 * The list fills its container, also with a negative margin: a list of plain rows goes to the two edges of the screen.
 * list-row/list: plain rows have no line and no gap between them, and outline rows have a gap.
 */
export const list = 'm-0 flex min-w-0 list-none flex-col p-0'
/** The trigger of a menu is not a direct child of the item: the menu has an element of its own around it. */
export const item = 'min-w-0 not-first:has-[[data-mono=list-row][data-variant=outline]]:mt-(--mono-list-row-list-gap)'
