// The footer of the Card (contract: ir/contracts/card.json): the last part, with actions or a summary, for example a
// total. Each action is a separate target (card/nested-control), 8 px from the next action.
import { type HTMLAttributes, type ReactNode, type Ref, useContext } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { CardContext } from './card.context'
import { cardActions, cardShape, cardShapeRadius } from './card.variants'

/** The other attributes, for example data-testid, go to the root of the part. */
export interface CardFooterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  children: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function CardFooter({ children, className, ref, ...native }: CardFooterProps) {
  const { loading } = useContext(CardContext)
  return (
    <div {...native} ref={ref} data-part="footer" className={cx(cardActions, 'min-w-0 flex-wrap', loading && cardShape, loading && cardShapeRadius, className)}>
      {children}
    </div>
  )
}
