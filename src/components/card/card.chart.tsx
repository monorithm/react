// The chart of the Card (contract: ir/contracts/card.json): only the frame. The app gives the chart as the children, and
// the text alternative with the same values (card/chart). Put the chart title, the info icon, and the legend in the
// CardHeader, above the chart.
import { type HTMLAttributes, type ReactNode, type Ref, useContext } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { CardContext } from './card.context'
import { cardChart, cardShape } from './card.variants'

/** The other attributes, for example data-testid, go to the root of the part. */
export interface CardChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The chart. */
  children: ReactNode
  /** The text alternative of the chart, with the same values, for example a table. Assistive technology reads it. */
  alternative: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function CardChart({ children, alternative, className, ref, ...native }: CardChartProps) {
  const { loading } = useContext(CardContext)
  return (
    <div {...native} ref={ref} data-part="chart" className={cx(cardChart, loading && cardShape, className)}>
      {children}
      <div data-part="alternative" className="sr-only">
        {alternative}
      </div>
    </div>
  )
}
