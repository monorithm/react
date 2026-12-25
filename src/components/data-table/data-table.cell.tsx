// The value of a cell, in the format of its type (data-table/values). The table and the list show the same value.
import { useRender } from '@base-ui/react/use-render'
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { Badge } from '../badge/badge'
import { cx } from '@monorithm/react/lib/cx'
import { formatAmount, formatDate, formatNumber } from './data-table.format'
import type { DataTableColumn } from './data-table.types'
import { codeLook, identifier, link, valueLook, wrap } from './data-table.variants'

interface Props<Row> {
  column: DataTableColumn<Row>
  row: Row
  locale?: Intl.LocalesArgument
  /** The text for a cell with no value. */
  noValue: string
  /** The first column: the look of the identifier. */
  first?: boolean
  onOpen?: (row: Row, event: MouseEvent<HTMLAnchorElement>) => void
  /** The list layout shows the identifier as text while the user selects: the checkbox is the only target. */
  asText?: boolean
  linkClass?: string
  /** A long text wraps: the identifier of the table layout (data-table/header). */
  wraps?: boolean
}

/** The alignment of the values of a column. */
export const alignOf = <Row,>(column: DataTableColumn<Row>): 'start' | 'end' =>
  column.type === 'number' || column.type === 'amount' ? 'end' : ((column.type === 'custom' && column.align) || 'start')

export function CellValue<Row>({ column, row, locale, noValue, first, onOpen, asText, linkClass, wraps }: Props<Row>) {
  const content = contentOf(column, row, locale)
  if (content === null) {
    return (
      <span className="text-mono-fg-muted">
        <span aria-hidden="true">{'\u2013'}</span>
        <span className="sr-only">{noValue}</span>
      </span>
    )
  }
  const isCode = column.type === 'text' && column.code
  // The text of the table itself. The width of the column comes from it (data-table/header).
  const own = wraps && column.type === 'text' && !column.cell ? column.value(row) : undefined
  const place = own ? (isCode ? 'code' : 'text') : column.type === 'custom' || column.type === 'text' ? 'cell' : 'value'
  const look = cx(first && !isCode ? identifier : valueLook[column.type], wraps && wrap[place])
  if (column.type === 'text' && (column.href || column.render) && !asText) {
    return (
      <RowLink
        href={column.href?.(row)}
        render={column.render?.(row)}
        onClick={(event) => onOpen?.(row, event)}
        data-text={own}
        className={cx(look, link, linkClass)}
      >
        {content}
      </RowLink>
    )
  }
  if (column.type === 'status') return content
  return (
    <span data-text={own} className={look}>
      {content}
    </span>
  )
}

interface LinkProps {
  href?: string
  render?: ReactElement
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void
  'data-text'?: string | null
  className: string
  children: ReactNode
}

/** The link of the record: an element of the page, or the link of the router. */
function RowLink({ href, render, ...props }: LinkProps) {
  return useRender({ defaultTagName: 'a', render, props: { ...(href === undefined ? {} : { href }), ...props } })
}

/** The value as text, or null for no value. The element bdi keeps the sequence of an amount in a right-to-left layout. */
function contentOf<Row>(column: DataTableColumn<Row>, row: Row, locale: Intl.LocalesArgument): ReactNode {
  switch (column.type) {
    case 'text': {
      const value = column.value(row)
      if (column.cell) return column.cell(row)
      if (!value) return null
      // The code has its own element. Thus its smaller text is on the same baseline as the other texts of the row.
      const shown = column.code ? (
        <span data-part="code" className={codeLook}>
          {value}
        </span>
      ) : (
        value
      )
      return <bdi>{shown}</bdi>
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
      if (!status) return null
      const { value: _value, filter: _filter, label, ...look } = status
      return (
        <Badge {...look} dot>
          {label}
        </Badge>
      )
    }
    case 'custom':
      return column.cell(row)
  }
}
