// The look of the Action bar (contract: action-bar). One set of classes reads local custom properties, and each layout
// sets them. Thus two classes never set the same property.
import { cx } from '@monorithm/react/lib/cx'

/** auto: a row, and a column at a width of less than 768 px. row and stack: the same layout for all widths. */
export type ActionBarLayout = 'auto' | 'row' | 'stack'
/** inline: after the content. bottom: at the bottom edge while the content scrolls (action-bar/bottom). */
export type ActionBarPlacement = 'inline' | 'bottom'

const base = [
  'flex w-full justify-end',
  // The DOM has the start content, the secondary actions, and the primary action. The column shows the reverse order:
  // the primary action is at the top, and the start content is last (action-bar/order, action-bar/stack).
  '[flex-direction:var(--ab-direction,row)] [align-items:var(--ab-align,center)] [flex-wrap:var(--ab-wrap,wrap)]',
  'gap-[var(--ab-gap,var(--mono-action-bar-row-gap))]',
].join(' ')

/** The size of an action in the column: the full width and the large height (action-bar/stack). */
const stack = [
  '[--ab-direction:column-reverse] [--ab-align:stretch] [--ab-wrap:nowrap] [--ab-gap:var(--mono-action-bar-stack-gap)]',
  '[--ab-start:0] [&_[data-mono=button]]:h-(--mono-size-control-lg) [&_[data-mono=button]]:w-full',
].join(' ')

/** The same column, in a small window only. */
const auto = [
  'max-mono-tablet:[--ab-direction:column-reverse] max-mono-tablet:[--ab-align:stretch] max-mono-tablet:[--ab-wrap:nowrap]',
  'max-mono-tablet:[--ab-gap:var(--mono-action-bar-stack-gap)] max-mono-tablet:[--ab-start:0]',
  'max-mono-tablet:[&_[data-mono=button]]:h-(--mono-size-control-lg) max-mono-tablet:[&_[data-mono=button]]:w-full',
].join(' ')

/** action-bar/bottom and action-bar/keyboard-inset: above the screen keyboard and the bottom safe area. */
const bottom = [
  'sticky bottom-[var(--ab-keyboard,0px)] z-10 bg-mono-surface border-t-(length:--mono-action-bar-bar-line-width) border-mono-line-subtle',
  'px-(--mono-space-4) pt-(--mono-space-4) pb-[calc(var(--mono-space-4)+var(--ab-safe,env(safe-area-inset-bottom,0px)))]',
].join(' ')

export function actionBar(layout: ActionBarLayout, placement: ActionBarPlacement): string {
  return cx(base, layout === 'stack' && stack, layout === 'auto' && auto, placement === 'bottom' && bottom)
}

/** The start content: it takes the free space of the row, thus the actions stay at the end side (action-bar/start). */
export const actionBarStart = 'flex min-w-0 items-center text-mono-small text-mono-fg-muted [flex:var(--ab-start,1)_1_auto]'
