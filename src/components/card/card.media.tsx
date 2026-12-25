// The media of the Card (contract: ir/contracts/card.json): the photo of a content card, at the top edge, with the photo
// counter (card/content, card/content-counter). Put it first in the card. The stock is a Badge in the CardBody.
import { type HTMLAttributes, type ReactNode, type Ref, useContext } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { CardContext } from './card.context'
import { cardMedia, cardMediaBadge, cardMediaCounter, cardMediaLabel, cardMediaLabels, cardShape } from './card.variants'

/** The other attributes, for example data-testid, go to the root of the part. */
export interface CardMediaProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The photo: an img element with its alt text. */
  children: ReactNode
  /** The photo counter, for example "Photo 1 of 4" (card/content-counter). An item with one photo has no counter. */
  counter?: ReactNode
  /**
   * A badge on the photo, as text, for example "New". It is optional. Do not put the stock here: the stock is a Badge in the
   * CardBody, on the line of the price (card/content-counter). Color is not the only sign of a status.
   */
  badge?: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function CardMedia({ children, counter, badge, className, ref, ...native }: CardMediaProps) {
  const { loading } = useContext(CardContext)
  return (
    // card/loading: the photo is one shape, with the radius of the photo.
    <div {...native} ref={ref} data-part="media" className={cx(cardMedia, loading && cardShape, className)}>
      {children}
      {isEmpty(counter) && isEmpty(badge) ? null : (
        <span data-part="labels" className={cardMediaLabels}>
          {isEmpty(counter) ? null : (
            <span data-part="counter" className={cx(cardMediaLabel, cardMediaCounter)}>
              {counter}
            </span>
          )}
          {isEmpty(badge) ? null : (
            <span data-part="badge" className={cx(cardMediaLabel, cardMediaBadge)}>
              {badge}
            </span>
          )}
        </span>
      )}
    </div>
  )
}
