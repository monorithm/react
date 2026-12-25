// The look of the Badge and the Badge count (contract: ir/contracts/badge.json). Each size comes from the tokens and from
// --mono-badge-* (components.css).

export type BadgeVariant = 'neutral' | 'outline' | 'info' | 'success' | 'warning' | 'danger' | 'highlight'

/** accent: new items. quiet: a number that is not new (badge/count). */
export type BadgeCountVariant = 'accent' | 'quiet'

/** The container of a status. */
export const badge = [
  'inline-flex max-w-full shrink-0 items-center gap-(--mono-badge-gap) align-middle',
  // badge/size: the height of the density, the caption size, the strong weight, and one line.
  'h-(--mono-size-control-xs) px-(--mono-badge-padding) rounded-mono-sm',
  'whitespace-nowrap text-mono-caption font-mono-strong',
].join(' ')

/** badge/variant and badge/solid: the soft fill and the text color of each signal. */
export const badgeVariants: Record<BadgeVariant, string> = {
  neutral: 'bg-mono-selected text-mono-fg',
  // badge/outline: an inset border. Thus it does not add to the height.
  outline: 'text-mono-fg-2 shadow-[inset_0_0_0_var(--mono-badge-border)_var(--mono-color-role-line)]',
  info: 'bg-mono-accent-soft text-mono-accent-text',
  success: 'bg-mono-success-soft text-mono-success-text',
  warning: 'bg-mono-warning-soft text-mono-warning-text',
  danger: 'bg-mono-danger-soft text-mono-danger-text',
  highlight: 'bg-mono-violet-soft text-mono-violet-text',
}

/** badge/dot: 6 px, in the color of the label. */
export const badgeDot = 'size-(--mono-badge-dot-size) shrink-0 rounded-mono-full bg-current'

export const badgeLabel = 'min-w-0 truncate'

/** badge/count: a round container with tabular figures. */
export const badgeCount = [
  'inline-flex shrink-0 items-center justify-center align-middle',
  'h-(--mono-badge-count-height) min-w-(--mono-badge-count-min-width) px-(--mono-badge-count-padding) rounded-mono-full',
  'whitespace-nowrap text-mono-tab-label leading-none font-mono-strong tabular-nums',
].join(' ')

export const badgeCountVariants: Record<BadgeCountVariant, string> = {
  accent: 'bg-mono-accent text-mono-accent-fg',
  quiet: 'bg-mono-selected text-mono-fg-2',
}
