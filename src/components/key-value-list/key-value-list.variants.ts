// The look of the Key-value list (contract: ir/contracts/key-value-list.json). Each size comes from the tokens and from
// --mono-key-value-list-* (components.css).

/**
 * key-value-list/large-text: --kv-large is 1px from a text size of 160 %, else 0px. No query of CSS gives the size of the text,
 * but a style query reads a property that has a type. Thus the list is no size container: it keeps the width of its content in a
 * popover. The threshold is 0.1 px below 160 %, because a browser rounds the size. In a browser with no style query, the two
 * columns stay.
 */
export const LARGE_TEXT = `@property --kv-large { syntax: '<length>'; inherits: true; initial-value: 0px }`

/** The rows: a gap of 8 px and the small size (key-value-list/layout, key-value-list/style). With one column, the gap is 16 px. */
export const list = [
  'm-0 flex w-full flex-col text-mono-small [--kv-large:clamp(0px,(1rem_-_25.5px)_*_9999,1px)]',
  'gap-[max(var(--mono-key-value-list-row-gap),min(var(--mono-key-value-list-stacked-row-gap),var(--kv-large)_*_9999))]',
].join(' ')
/** One row: the key at the start side, the value at the end side. The direction of the layout mirrors it. */
export const row = [
  'flex items-baseline justify-between gap-(--mono-key-value-list-column-gap)',
  '[@container_style(--kv-large:1px)]:flex-col [@container_style(--kv-large:1px)]:items-start [@container_style(--kv-large:1px)]:gap-(--mono-key-value-list-stacked-gap)',
].join(' ')
/** key-value-list/wrap: a long word wraps. The key has half of the width or less, and the value becomes narrow first. */
export const key = 'min-w-0 max-w-1/2 text-mono-fg-2 wrap-anywhere [@container_style(--kv-large:1px)]:max-w-full'
/** The key keeps its width next to a text. Next to a number, the key becomes narrow, because the number does not wrap. */
export const keyShrink = { text: 'shrink-0', number: 'shrink' } as const
export const value = 'm-0 min-w-0 text-end [@container_style(--kv-large:1px)]:max-w-full [@container_style(--kv-large:1px)]:text-start'

/** The color and the weight of a value (key-value-list/strong, key-value-list/empty-value). */
export const valueTones = {
  default: 'text-mono-fg',
  strong: 'font-mono-strong text-mono-fg-strong',
  empty: 'text-mono-fg-muted',
} as const

/** key-value-list/number: tabular figures on one line. Below its key, a number that is longer than the list wraps. */
export const valueNumber =
  'shrink-0 whitespace-nowrap tabular-nums [@container_style(--kv-large:1px)]:whitespace-normal [@container_style(--kv-large:1px)]:wrap-anywhere'
export const valueText = 'wrap-anywhere'
