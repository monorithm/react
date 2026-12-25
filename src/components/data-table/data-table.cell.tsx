// The value of a cell, in the format of its type (data-table/values). The table and the list show the same value.
import type { MouseEvent, ReactNode } from 'react'
import { Badge } from '../badge/badge'
import { cx } from '@monorithm/react/lib/cx'
import { formatAmount, formatDate, formatNumber } from './data-table.format'
import type { DataTableColumn } from './data-table.types'
import { identifier, link, valueLook } from './data-table.variants'

interface Props<Row> {
  column: DataTableColumn<Row>
  row: Row
  locale?: string
  /** The text for a cell with no value. */
  noValue: string
  /** The first column: the look of the identifier. */
  first?: boolean
  onOpen?: (row: Row, event: MouseEvent<HTMLAnchorElement>) => void
  /** The list layout shows the identifier as text while the user selects: the checkbox is the only target. */
  asText?: boolean
  linkClass?: string
}

/** The alignment of the values of a column. */
export const alignOf = <Row,>(column: DataTableColumn<Row>): 'start' | 'end' => (column.type === 'number' || column.type === 'amount' ? 'end' : 'start')

export function CellValue<Row>({ column, row, locale, noValue, first, onOpen, asText, linkClass }: Props<Row>) {
  const content = contentOf(column, row, locale)
  if (content === null) {
    return (
      <span className="text-mono-fg-muted">
        <span aria-hidden="true">{'\u2013'}</span>
        <span className="sr-only">{noValue}</span>
      </span>
    )
  }
  const look = first ? identifier : valueLook[column.type]
  if (column.type === 'text' && column.href && !asText) {
    return (
      <a href={column.href(row)} onClick={(event) => onOpen?.(row, event)} className={cx(look, link, linkClass)}>
        {content}
      </a>
    )
  }
  return column.type === 'status' ? content : <span className={look}>{content}</span>
}

/** The value as text, or null for no value. The element bdi keeps the sequence of an amount in a right-to-left layout. */
function contentOf<Row>(column: DataTableColumn<Row>, row: Row, locale: string | undefined): ReactNode {
  switch (column.type) {
    case 'text': {
      const value = column.value(row)
      if (column.render) return column.render(row)
      return value ? <bdi>{value}</bdi> : null
    }
    case 'number': {
      const value = column.value(row)
      return value === null || value === undefined ? null : <bdi>{formatNumber(value, locale, column.format)}</bdi>
    }
    case 'amount': {
      const value = column.value(row)
      return value ? <bdi>{formatAmount(value, locale)}</bdi> : null
    }
    case 'date': {
      const value = column.value(row)
      const date = value === null || value === undefined ? null : formatDate(value, locale, column.format)
      return date ? (
        <time dateTime={date.machine}>
          <bdi>{date.text}</bdi>
        </time>
      ) : null
    }
    case 'status': {
      const status = column.statuses.find((s) => s.value === column.value(row))
      return status ? (
        <Badge variant={status.variant ?? 'neutral'} dot>
          {status.label}
        </Badge>
      ) : null
    }
    case 'custom':
      return column.render(row)
  }
}
