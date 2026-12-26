// The stat of the Card (contract: ir/contracts/card.json): the label above the value, a small trend next to the value, and a
// change with its period (card/stat, card/stat-value, card/stat-trend, card/stat-change). The label is the title of a stat card.
import { type HTMLAttributes, type ReactNode, type Ref, useContext, useRef } from 'react'
import { usePlainCopy } from '@monorithm/react/hooks/use-plain-copy'
import { cx } from '@monorithm/react/lib/cx'
import { ONE_PIECE, textWithTrueMinus } from '@monorithm/react/lib/true-minus'
import { CardContext } from './card.context'
import { CardTitle } from './card.title'
import {
  type CardHeadingLevel,
  cardShape,
  cardShapeRadius,
  cardStat,
  cardStatChange,
  cardStatLabel,
  cardStatPeriod,
  cardStatRow,
  cardStatTrend,
  cardStatValue,
} from './card.variants'

/** card/stat-change: a change shows only with its period. A period can show with no change. */
type ChangeProps = { change?: undefined; period?: ReactNode } | { change: ReactNode; period: ReactNode }

/**
 * Each negative number of a text, to the next space, sign, range dash, or slash: "\u2212$12,345.00". The marks and the brackets
 * before a sign go with that sign. The other spaces of Intl do not divide words.
 */
const NEGATIVE = /([^ \t\n\r\u2013/\u2212]*\u2212(?:(?![\p{Cf}([]*\u2212)[^ \t\n\r\u2013/])*[\u2013/]?)/u
/** An Arabic or Hebrew word before a negative number. A piece has no direction: between two such words, it changes their order. */
const RIGHT_TO_LEFT = /(?=\p{L})[\p{Script=Arabic}\p{Script=Hebrew}].*\u2212/su

/** The text of the app. Each negative number is one piece. */
const piecesOf = (text: string): ReactNode =>
  RIGHT_TO_LEFT.test(text) ? text : text.split(NEGATIVE).map((piece, i) => (i % 2 ? <span key={i} className={ONE_PIECE}>{piece}</span> : piece))

/**
 * card/minus: the app writes the value and its change, for example with Intl, and Intl gives a hyphen in most locales. A node
 * of the app stays as it is. The element bdi gives a value such as "+12%" its own direction in a right-to-left page, because it
 * has no letter (card/direction).
 */
function Amount({ part, children }: { part?: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null)
  usePlainCopy(box)
  return (
    <bdi ref={box} data-part={part}>
      {typeof children === 'string' || typeof children === 'number' ? piecesOf(textWithTrueMinus(String(children))) : children}
    </bdi>
  )
}

/** The other attributes, for example data-testid, go to the root of the part. */
export type CardStatProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The label, for example "Total sales". It is the title, thus the name of an interactive card (card/name). */
  label: ReactNode
  /** The heading level of the label. The screen sets it (card/heading-level). */
  level: CardHeadingLevel
  /**
   * The value, for example an amount from Intl. It gets the true minus sign (card/minus). For a code of a currency directly
   * before the hyphen, only CHF, EUR, USD, and GBP do: for "SEK-5.00", write the sign U+2212 yourself.
   */
  value: ReactNode
  /** A small trend next to the value: a ChartSparkline of @monorithm/react/charts (card/stat-trend). */
  trend?: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
} & ChangeProps

export function CardStat({ label, level, value, trend, change, period, className, ref, ...native }: CardStatProps) {
  const { loading } = useContext(CardContext)
  const shape = loading && cx(cardShape, cardShapeRadius)
  const amount = (
    <p data-part="value" className={cx(cardStatValue, shape)}>
      <Amount>{value}</Amount>
    </p>
  )
  return (
    <div {...native} ref={ref} data-part="stat" className={cx(cardStat, className)}>
      <CardTitle level={level} className={cardStatLabel}>
        {label}
      </CardTitle>
      {trend ? (
        <div className={cardStatRow}>
          {amount}
          <div data-part="trend" className={cx(cardStatTrend, shape)}>
            {trend}
          </div>
        </div>
      ) : (
        amount
      )}
      {change !== undefined || period !== undefined ? (
        <p data-part="change" className={cx(cardStatChange, shape)}>
          {change !== undefined ? <Amount part="delta">{change}</Amount> : null}
          {change !== undefined && period !== undefined ? ' ' : null}
          {period !== undefined ? (
            <span data-part="period" className={cardStatPeriod}>
              {period}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
