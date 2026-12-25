// The Empty state of the language (contract: ir/contracts/empty-state.json): why there is no content, and the next step.
// The Button gives the one primary action: it brings its behavior, its accessibility, and its moment press.
import { type HTMLAttributes, type MouseEvent, type ReactNode, type Ref, useImperativeHandle, useRef } from 'react'
import { Button } from '../button/button'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { cx } from '@monorithm/react/lib/cx'
import { emptyMark, emptyState, emptyText, emptyTexts, emptyTitle } from './empty-state.variants'

/** The one action of an empty state: a primary button (empty-state/action). */
export interface EmptyStateAction {
  /** The next step, as a verb, for example "Add a product" (empty-state/action-label). */
  label: ReactNode
  /** Called at the press. The moment press of the button comes first (empty-state/moment). */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** An icon at the start side of the label. */
  startIcon?: ReactNode
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology. Also tell it in the text. */
  disabledReason?: string
}

/** The other attributes, for example data-testid, go to the root. */
export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What is not there, for example "No orders at this time" (empty-state/content). */
  title: ReactNode
  /** One line of text: why there is no content, or when it comes (empty-state/content). */
  text: ReactNode
  /** An icon of the content. Assistive technology does not read it (empty-state/icon). */
  icon?: ReactNode
  /** One primary action or no action (empty-state/action). */
  action?: EmptyStateAction
  /** The level of the title in the page (empty-state/heading). The default is 2. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function EmptyState({ title, text, icon, action, headingLevel = 2, className, ref, ...native }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // empty-state/focus-stays: the action can remove the empty state, for example "Clear the search".
  useFocusAfter(root)
  return (
    <div {...native} ref={root} data-mono="empty-state" className={cx(emptyState, className)}>
      {icon ? (
        <span aria-hidden="true" data-part="icon" className={emptyMark}>
          {icon}
        </span>
      ) : null}
      <div className={emptyTexts}>
        <Heading data-part="title" className={emptyTitle}>
          {title}
        </Heading>
        <p data-part="text" className={emptyText}>
          {text}
        </p>
      </div>
      {action ? (
        <Button variant="primary" startIcon={action.startIcon} onClick={action.onClick} disabled={action.disabled} disabledReason={action.disabledReason}>
          {action.label}
        </Button>
      ) : null}
    </div>
  )
}
