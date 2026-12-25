// The Action bar of the language (contract: action-bar): the order and the place of the actions. The actions are
// buttons of the language, and they keep their behavior.
import { type CSSProperties, type HTMLAttributes, type ReactElement, type ReactNode, type Ref, useImperativeHandle, useRef } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { useFocusAboveBar } from './action-bar.focus'
import { useKeyboardInset } from './action-bar.keyboard'
import { actionBar, type ActionBarLayout, type ActionBarPlacement, actionBarStart } from './action-bar.variants'

export type { ActionBarLayout, ActionBarPlacement } from './action-bar.variants'

/** The other attributes go to the root. */
export interface ActionBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'role'> {
  /** The one primary action: a Button. It is last in the row and first in the column (action-bar/one-primary). */
  primary: ReactElement
  /** The other actions, for example a ghost Button "Cancel". Use a fragment for more than one. */
  secondary?: ReactNode
  /** A status text or a separate action at the start side, for example "Saved" or "Delete" (action-bar/start). */
  start?: ReactNode
  /** With no value, a row, and a column at a width of less than 768 px (action-bar/container). */
  layout?: ActionBarLayout
  /** bottom: the bar stays at the bottom edge while the content scrolls (action-bar/bottom). */
  placement?: ActionBarPlacement
  /**
   * No padding at the sides, for a bar at the bottom edge of a page with the margin of the app shell: the actions align with
   * the content, and the fill goes over the margin (action-bar/flush).
   */
  flush?: boolean
  /** The name of the group for assistive technology. With no name, the bar is not a group (action-bar/role). */
  label?: string
  ref?: Ref<HTMLDivElement>
}

export function ActionBar({
  primary,
  secondary,
  start,
  layout = 'auto',
  placement = 'inline',
  flush = false,
  label,
  className,
  style,
  ref,
  ...native
}: ActionBarProps) {
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  const isBottom = placement === 'bottom'
  const inset = useKeyboardInset(isBottom)
  useFocusAboveBar(root, isBottom, inset > 0)
  return (
    <div
      {...native}
      ref={root}
      data-mono="action-bar"
      data-layout={layout}
      data-placement={placement}
      role={label ? 'group' : undefined}
      aria-label={label}
      // The keyboard covers the safe area: with an open keyboard, the bar has no safe area below it.
      style={inset ? ({ ...style, '--ab-keyboard': `${inset}px`, '--ab-safe': '0px' } as CSSProperties) : style}
      className={cx(actionBar(layout, placement, flush), className)}
    >
      {start ? (
        <div data-part="start" className={actionBarStart}>
          {start}
        </div>
      ) : null}
      {secondary}
      {primary}
    </div>
  )
}
