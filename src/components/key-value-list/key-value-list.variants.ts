// The look of the Key-value list (contract: ir/contracts/key-value-list.json). Each size comes from the tokens and from
// --mono-key-value-list-* (components.css).

/** The rows: a gap of 8 px and the small size (key-value-list/layout, key-value-list/style). */
export const list = 'm-0 flex w-full flex-col gap-(--mono-key-value-list-row-gap) text-mono-small'
/** One row: the key at the start side, the value at the end side. The direction of the layout mirrors it. */
export const row = 'flex items-baseline justify-between gap-(--mono-key-value-list-column-gap)'
/** key-value-list/wrap: a long word wraps. The key has half of the width or less, and the value becomes narrow first. */
export const key = 'min-w-0 max-w-1/2 text-mono-fg-2 wrap-anywhere'
/** The key keeps its width next to a text. Next to a number, the key becomes narrow, because the number does not wrap. */
export const keyShrink = { text: 'shrink-0', number: 'shrink' } as const
export const value = 'm-0 min-w-0 text-end'

/** The color and the weight of a value (key-value-list/strong, key-value-list/empty-value). */
export const valueTones = {
  default: 'text-mono-fg',
  strong: 'font-mono-strong text-mono-fg-strong',
  empty: 'text-mono-fg-muted',
} as const

/** key-value-list/number: tabular figures on one line. */
export const valueNumber = 'shrink-0 whitespace-nowrap tabular-nums'
export const valueText = 'wrap-anywhere'
