// The body of the Card (contract: ir/contracts/card.json): the content, for example a value, a list, or text. It has the
// body size and the body text color of the card.
import { type HTMLAttributes, type ReactNode, type Ref, useContext } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { CardContext } from './card.context'
import { cardShape, cardShapeRadius } from './card.variants'

/** The other attributes, for example data-testid, go to the root of the part. */
export interface CardBodyProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * The content. In a content card, the price and the stock are on one line, and the stock is a Badge with text, for example
   * "In stock" or "Sold out" (card/content-counter). Do not show an item that is not available as available (card/availability).
   */
  children: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function CardBody({ children, className, ref, ...native }: CardBodyProps) {
  const { loading } = useContext(CardContext)
  return (
    <div {...native} ref={ref} data-part="body" className={cx('min-w-0', loading && cardShape, loading && cardShapeRadius, className)}>
      {children}
    </div>
  )
}
