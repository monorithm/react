// The Action bar of the language (contract: action-bar): the order and the place of the actions. The actions are
// buttons of the language, and they keep their behavior.
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { useKeyboardInset } from './action-bar.keyboard'
import { actionBar, type ActionBarLayout, type ActionBarPlacement, actionBarStart } from './action-bar.variants'

export type { ActionBarLayout, ActionBarPlacement } from './action-bar.variants'

export interface ActionBarProps {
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
  /** The name of the group for assistive technology. With no name, the bar is not a group (action-bar/role). */
  label?: string
  id?: string
  className?: string
}

export function ActionBar({ primary, secondary, start, layout = 'auto', placement = 'inline', label, id, className }: ActionBarProps) {
  const inset = useKeyboardInset(placement === 'bottom')
  return (
    <div
      id={id}
      data-mono="action-bar"
      data-layout={layout}
      data-placement={placement}
      role={label ? 'group' : undefined}
      aria-label={label}
      // The keyboard covers the safe area: with an open keyboard, the bar has no safe area below it.
      style={inset ? ({ '--ab-keyboard': `${inset}px`, '--ab-safe': '0px' } as CSSProperties) : undefined}
      className={cx(actionBar(layout, placement), className)}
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
