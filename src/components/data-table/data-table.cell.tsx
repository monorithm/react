// The value of a cell, in the format of its type (data-table/values). The table and the list show the same value.
import { useRender } from '@base-ui/react/use-render'
import { Fragment, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import { Badge } from '../badge/badge'
import { cx } from '@monorithm/react/lib/cx'
import { matchParts } from '@monorithm/react/lib/match'
import { ONE_PIECE } from '@monorithm/react/lib/true-minus'
import { type DateContext, formatAmount, formatDate, formatNumber } from './data-table.format'
import type { DataTableColumn } from './data-table.types'
import { codeLook, identifier, link, matchLook, onPaper, valueLook, wrap } from './data-table.variants'

/** What each cell of the table needs to write its value. */
export interface CellContext extends DateContext {
  locale?: Intl.LocalesArgument
  /** The folded texts that the search finds. Each text cell marks them (data-table/match-sign). */
  marks: readonly string[]
}

interface Props<Row> {
  column: DataTableColumn<Row>
  row: Row
  context: CellContext
  /** The text for a cell with no value. */
  noValue: string
  /** The first column: the look of the identifier. */
  first?: boolean
  onOpen?: (row: Row, event: MouseEvent<HTMLAnchorElement>) => void
  /**
   * The value is a text with no link: outside its column, where the identifier is the link of the row, and in the list layout
   * while the user selects, where the checkbox is the only target.
   */
  asText?: boolean
  linkClass?: string
  /** A long text wraps: the identifier of the table layout (data-table/header). */
  wraps?: boolean
}

const isNumber = <Row,>({ type }: DataTableColumn<Row>): boolean => type === 'number' || type === 'amount'

/** The alignment of the values of a column. */
export const alignOf = <Row,>(column: DataTableColumn<Row>): 'start' | 'end' =>
  isNumber(column) ? 'end' : ((column.type === 'custom' && column.align) || 'start')

export function CellValue<Row>({ column, row, context, noValue, first, onOpen, asText, linkClass, wraps }: Props<Row>) {
  const content = contentOf(column, row, context)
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
  // data-table/minus: outside its column, a value is in a line that wraps.
  const look = cx(first && !isCode ? identifier : valueLook[column.type], wraps && wrap[place], asText && isNumber(column) && ONE_PIECE)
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

interface NamedProps<Row> {
  column: DataTableColumn<Row>
  /** The text between the name and the value. */
  separator: string
  /** The CellValue. */
  children: ReactNode
}

/**
 * A value with its name, for a place with no header. Only a number shows the name, because the number alone has no meaning on
 * the screen. The element bdi gives each value its own text direction (data-table/direction).
 */
export const NamedValue = <Row,>({ column, separator, children }: NamedProps<Row>) => (
  <bdi>
    <span className={column.type === 'number' ? undefined : 'sr-only'}>
      {column.header}
      {separator}
    </span>
    {children}
  </bdi>
)

/** The values of some columns in one line, with a dot between them. */
export const inLine = <Row,>(columns: readonly DataTableColumn<Row>[], show: (column: DataTableColumn<Row>) => ReactNode): ReactNode =>
  columns.map((column, i) => (
    <Fragment key={column.id}>
      {i > 0 ? <span aria-hidden="true">{' \u00b7 '}</span> : null}
      {show(column)}
    </Fragment>
  ))

/** data-table/states: a line with a status is higher than its text. This space gives the line of a skeleton the same height. */
export const SkeletonBadge = () => (
  <span className="invisible shrink-0">
    <Badge dot>{'\u00a0'}</Badge>
  </span>
)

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

/** data-table/match-sign: the text of the app, with a mark on the part that the search finds. */
const marked = (text: string, marks: readonly string[]): ReactNode =>
  marks.length === 0
    ? text
    : matchParts(text, marks).map((part, i) =>
        part.hit ? (
          <mark key={i} data-part="match" className={matchLook}>
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )

/** The value as text, or null for no value. The element bdi keeps the sequence of an amount in a right-to-left layout. */
function contentOf<Row>(column: DataTableColumn<Row>, row: Row, context: CellContext): ReactNode {
  const { locale } = context
  switch (column.type) {
    case 'text': {
      const value = column.value(row)
      if (column.cell) return column.cell(row)
      if (!value) return null
      const text = column.searchable === false ? value : marked(value, context.marks)
      // The code has its own element. Thus its smaller text is on the same baseline as the other texts of the row.
      const shown = column.code ? (
        <span data-part="code" className={codeLook}>
          {text}
        </span>
      ) : (
        text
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
      const date = value === null || value === undefined ? null : formatDate(value, locale, column.format, context)
      return date ? (
        <time dateTime={date.machine}>
          {date.full ? (
            // data-table/current-year: a sheet of paper stays after the end of the year. Thus it has the full date.
            <bdi data-full={date.full} className={onPaper.full}>
              <span className={onPaper.short}>{date.text}</span>
            </bdi>
          ) : (
            <bdi>{date.text}</bdi>
          )}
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
