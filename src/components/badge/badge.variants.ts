// The look of the Badge and the Badge count (contract: ir/contracts/badge.json). Each size comes from the tokens and from
// --mono-badge-* (components.css).
import { PAGE_SIDE } from '@monorithm/react/lib/page-side'
import { OWN_HEIGHT } from '@monorithm/react/lib/row'

/** The signal of the status (badge/variant). */
export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'highlight'

/** soft: a soft fill in the color of the signal. outline: a border and no signal, for example for a draft (badge/outline). */
export type BadgeVariant = 'soft' | 'outline'

/** accent: new items. quiet: a number that is not new (badge/count). */
export type BadgeCountVariant = 'accent' | 'quiet'

/** badge/forced-colors: the browser removes the fill and the shadow. A border then shows the shape. */
const shape = 'forced-colors:border-(length:--mono-badge-border)'

/** The container of a status. */
export const badge = [
  'inline-flex max-w-full shrink-0 items-center gap-(--mono-badge-gap) align-middle',
  // badge/size: the height of the density, the caption size, and the strong weight. A long label goes to a second line.
  OWN_HEIGHT,
  'min-h-(--mono-size-control-xs) px-(--mono-badge-padding) py-0.5 rounded-mono-sm',
  // badge/direction: the lines start at the side of the page, also when the badge is in a part that aligns with the end side.
  'text-start text-mono-caption font-mono-strong',
  shape,
].join(' ')

/**
 * badge/contrast: a soft fill is transparent, thus the color below it changes the contrast of the label. The fill is a layer
 * above --badge-ground. An area with a tint, for example a selected row, sets --badge-ground to the surface color.
 */
const fill = 'bg-[color:var(--badge-ground,transparent)] bg-[linear-gradient(var(--badge-fill),var(--badge-fill))]'

/** badge/variant and badge/solid: the soft fill and the text color of each signal. */
export const badgeTones: Record<BadgeTone, string> = {
  neutral: `${fill} [--badge-fill:var(--mono-color-role-selected)] text-mono-fg`,
  info: `${fill} [--badge-fill:var(--mono-color-role-accent-soft)] text-mono-accent-text`,
  success: `${fill} [--badge-fill:var(--mono-color-role-success-soft)] text-mono-success-text`,
  warning: `${fill} [--badge-fill:var(--mono-color-role-warning-soft)] text-mono-warning-text`,
  danger: `${fill} [--badge-fill:var(--mono-color-role-danger-soft)] text-mono-danger-text`,
  highlight: `${fill} [--badge-fill:var(--mono-color-role-violet-soft)] text-mono-violet-text`,
}

/** badge/outline: an inset border. Thus it does not add to the height. */
export const badgeOutline = 'text-mono-fg-2 shadow-[inset_0_0_0_var(--mono-badge-border)_var(--mono-color-role-line)]'

/** badge/dot: 6 px, in the color of the label. */
export const badgeDot = 'size-(--mono-badge-dot-size) shrink-0 rounded-mono-full bg-current forced-colors:bg-[CanvasText]'

export const badgeLabel = `min-w-0 wrap-break-word ${PAGE_SIDE}`

/** badge/count: a round container with tabular figures. */
export const badgeCount = [
  'inline-flex shrink-0 items-center justify-center align-middle',
  OWN_HEIGHT,
  'min-h-(--mono-badge-count-height) min-w-(--mono-badge-count-min-width) px-(--mono-badge-count-padding) rounded-mono-full',
  'whitespace-nowrap text-mono-tab-label leading-none font-mono-strong tabular-nums',
  shape,
].join(' ')

export const badgeCountVariants: Record<BadgeCountVariant, string> = {
  accent: 'bg-mono-accent text-mono-accent-fg',
  quiet: 'bg-mono-selected text-mono-fg-2',
}
