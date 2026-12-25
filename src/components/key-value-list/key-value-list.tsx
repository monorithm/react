// The Key-value list of the language (contract: ir/contracts/key-value-list.json): the details of one record. A
// description list connects each name with its value (key-value-list/role).
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { key as keyClass, keyShrink, LARGE_TEXT, list, row, value as valueClass, valueNumber, valueText, valueTones } from './key-value-list.variants'

export interface KeyValueListItem {
  /** The name of the value, for example "Delivery". */
  label: ReactNode
  /** The value. With no value, the row shows the empty text (key-value-list/empty-value). */
  value?: ReactNode
  /** The value is an amount or a number: tabular figures, on one line (key-value-list/number). */
  numeric?: boolean
  /** The most important value, for example the total (key-value-list/strong). */
  strong?: boolean
  /** The React key of the row. The default is the index: the keys keep the same sequence (key-value-list/sequence). */
  id?: string
}

/** The other attributes, for example data-testid, go to the root. */
export interface KeyValueListProps extends Omit<HTMLAttributes<HTMLDListElement>, 'children'> {
  /** The rows, in the same sequence for each record of the same type (key-value-list/sequence). */
  items: readonly KeyValueListItem[]
  /** The text of a row with no value (key-value-list/empty-value). The default is "Not set". */
  emptyLabel?: string
  className?: string
  ref?: Ref<HTMLDListElement>
}

export function KeyValueList({ items, emptyLabel = 'Not set', className, ref, ...native }: KeyValueListProps) {
  return (
    <dl {...native} ref={ref} data-mono="key-value-list" className={cx(list, className)}>
      <style href="mono-key-value-list-large" precedence="mono">
        {LARGE_TEXT}
      </style>
      {items.map((item, index) => {
        // key-value-list/empty-value: the number 0 is a value.
        const empty = isEmpty(item.value)
        const numeric = item.numeric === true && !empty
        return (
          <div key={item.id ?? index} data-part="row" className={row}>
            <dt data-part="key" className={cx(keyClass, keyShrink[numeric ? 'number' : 'text'])}>
              <bdi>{item.label}</bdi>
            </dt>
            <dd
              data-part="value"
              data-empty={empty || undefined}
              className={cx(valueClass, valueTones[empty ? 'empty' : item.strong ? 'strong' : 'default'], numeric ? valueNumber : valueText)}
            >
              <bdi>{empty ? emptyLabel : item.value}</bdi>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
