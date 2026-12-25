// The Key-value list of the language (contract: ir/contracts/key-value-list.json): the details of one record. A
// description list connects each name with its value (key-value-list/role).
import type { ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { key as keyClass, keyShrink, list, row, value as valueClass, valueNumber, valueText, valueTones } from './key-value-list.variants'

export interface KeyValueItem {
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

export interface KeyValueListProps {
  /** The rows, in the same sequence for each record of the same type (key-value-list/sequence). */
  items: readonly KeyValueItem[]
  /** The text of a row with no value (key-value-list/empty-value). The default is "Not set". */
  emptyText?: string
  id?: string
  className?: string
  ref?: Ref<HTMLDListElement>
}

/** A value that shows nothing on the screen. The number 0 is a value. */
const isEmpty = (v: ReactNode) => v === undefined || v === null || v === '' || typeof v === 'boolean'

export function KeyValueList({ items, emptyText = 'Not set', id, className, ref }: KeyValueListProps) {
  return (
    <dl ref={ref} id={id} data-mono="key-value-list" className={cx(list, className)}>
      {items.map((item, index) => {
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
              <bdi>{empty ? emptyText : item.value}</bdi>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
