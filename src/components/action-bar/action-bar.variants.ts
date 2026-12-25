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

/**
 * action-bar/bottom and action-bar/keyboard-inset: above the screen keyboard and the bottom safe area. A low window, for
 * example at a zoom of 400%, keeps its height for the content.
 *
 * action-bar/tab-bar: above the tab bar of the page, which also has the safe area. The app shell gives the true height of the
 * tab bar. A dialog and a sheet cover the tab bar, thus a bar in them stays at their bottom edge.
 */
const bottom = [
  '[@media(min-height:320px)]:sticky bottom-[max(var(--ab-keyboard,0px),var(--ab-tab-bar,0px))] z-10 border-t-(length:--mono-action-bar-bar-line-width)',
  'pt-(--mono-space-4) pb-[calc(var(--mono-space-4)+var(--ab-safe,env(safe-area-inset-bottom,0px)))]',
  'max-mono-tablet:[:root:has([data-mono=tab-bar])_&:not([role$=dialog]_*)]:[--ab-tab-bar:var(--app-shell-tab-bar,calc(var(--mono-size-tab-bar)_+_env(safe-area-inset-bottom,0px)))]',
  'max-mono-tablet:[:root:has([data-mono=tab-bar])_&:not([role$=dialog]_*)]:[--ab-safe:0px]',
].join(' ')

/** The fill and the line are in the box of the bar, with a padding at the sides. */
const filled = 'px-(--mono-space-4) border-mono-line-subtle bg-mono-surface'

/**
 * action-bar/flush: the fill and the line go over the margin of the page. An image of the border can be larger than the box,
 * and it does not make the page wider, as a margin or an element does. Its first pixel is the line. The width of the window
 * sets the margin, as in the app shell.
 */
const flushed = [
  '[--ab-margin:var(--mono-space-4)] mono-tablet:[--ab-margin:var(--mono-space-6)] mono-desktop:[--ab-margin:var(--mono-space-10)]',
  'border-transparent [border-image-slice:0_fill] [border-image-width:0] [border-image-outset:0_var(--ab-margin)]',
  '[border-image-source:linear-gradient(var(--mono-color-role-line-subtle)_var(--mono-action-bar-bar-line-width),var(--mono-color-role-surface)_0)]',
].join(' ')

export function actionBar(layout: ActionBarLayout, placement: ActionBarPlacement, flush: boolean): string {
  return cx(base, layout === 'stack' && stack, layout === 'auto' && auto, placement === 'bottom' && cx(bottom, flush ? flushed : filled))
}

/** The start content: it takes the free space of the row, thus the actions stay at the end side (action-bar/start). */
export const actionBarStart = 'flex min-w-0 items-center text-mono-small text-mono-fg-muted [flex:var(--ab-start,1)_1_auto]'
