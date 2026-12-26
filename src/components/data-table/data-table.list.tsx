// The list layout of the Data table, at a width of less than 768 px: one item for each row, with the same content
// (data-table/list, data-table/long-press).
import { Fragment, type ReactNode } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { SkeletonShape } from '../progress/progress.skeleton'
import { CellValue, inLine, NamedValue, SkeletonBadge } from './data-table.cell'
import { useLongPress } from './data-table.hooks'
import type { RowsProps } from './data-table.rows'
import { RangeSelect, RowMenu } from './data-table.table'
import type { DataTableColumn, DataTablePlace } from './data-table.types'
import { item, itemActions, itemDetails, itemLine, itemLink, itemPress, itemSelect, itemText, list, skeleton, skeletonActions, skeletonDetails } from './data-table.variants'

/** The place of each column in an item. The app can set it. The default comes from the type of the column. */
export function placesOf<Row>(columns: readonly DataTableColumn<Row>[]): (readonly [DataTableColumn<Row>, DataTablePlace])[] {
  const value = columns.find((c, i) => i > 0 && c.type === 'amount')
  return columns.map((column, i) => [
    column,
    (typeof column.place === 'object' ? column.place.list : column.place) ??
      (i === 0 ? 'title' : column.type === 'status' ? 'status' : column === value ? 'value' : 'detail'),
  ])
}

interface ListProps<Row> extends RowsProps<Row> {
  /** The user selects rows: each item shows its checkbox, and the checkbox is the target of the item. */
  choosing: boolean
  onLongPress: (id: string) => void
}

export function ListRows<Row>(props: ListProps<Row>) {
  const { label, columns, rows, rowId, rowName, context, text, skeletons, selectable, isSelected, onSelect, rowActions, onRowOpen, choosing } = props
  const press = useLongPress(props.onLongPress, selectable, choosing)
  const places = placesOf(columns)
  const at = (place: DataTablePlace) => places.filter(([, p]) => p === place).map(([column]) => column)
  // An item with only an identifier and a status has one line, and its skeleton too (data-table/states).
  const hasDetails = at('detail').length + at('value').length > 0
  const value = (column: DataTableColumn<Row>, record: Row, asText = false) => (
    <CellValue
      column={column}
      row={record}
      context={context}
      noValue={text.noValue}
      first={column === columns[0]}
      onOpen={onRowOpen}
      asText={asText}
      linkClass={column === columns[0] ? itemLink : undefined}
    />
  )
  const named = (column: DataTableColumn<Row>, record: Row): ReactNode => (
    <NamedValue column={column} separator={text.separator}>
      {value(column, record, column !== columns[0])}
    </NamedValue>
  )
  return (
    <ul aria-label={label} className={list} {...press}>
      {rows.map((record) => {
        const id = rowId(record)
        const on = isSelected(id)
        return (
          <li key={id} data-part="item" data-row={id} data-selected={on ? '' : undefined} tabIndex={-1} className={cx(item, selectable && itemPress)}>
            {choosing ? (
              <RangeSelect name={text.selectRow(rowName(record))} on={on} onSelect={(next, range) => onSelect(id, next, range)} place={itemSelect.place} className={itemSelect.box} />
            ) : null}
            <div className={itemText}>
              <div className={itemLine}>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {at('title').map((column) => (
                    <Fragment key={column.id}>{value(column, record, choosing)}</Fragment>
                  ))}
                </span>
                {at('status').map((column) => (
                  <span key={column.id} className="shrink-0">
                    {named(column, record)}
                  </span>
                ))}
              </div>
              {hasDetails ? (
                <div className={itemLine}>
                  <span className={itemDetails}>{inLine(at('detail'), (column) => named(column, record))}</span>
                  {at('value').map((column) => (
                    <span key={column.id} className="shrink-0">
                      {named(column, record)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
            {rowActions && !choosing ? (
              <span data-part="actions" className={itemActions}>
                <RowMenu name={text.rowActions(rowName(record))} actions={rowActions(record)} />
              </span>
            ) : null}
          </li>
        )
      })}
      {Array.from({ length: skeletons }, (_, r) => (
        <li key={r} aria-hidden="true" data-part="skeleton" className={item}>
          <div className={itemText}>
            <div className={itemLine}>
              <SkeletonShape className={skeleton.start} />
              {at('status').some((column) => column.type === 'status') ? <SkeletonBadge /> : null}
            </div>
            {hasDetails ? <SkeletonShape className={cx(skeleton.end, at('value').length === 0 && skeletonDetails)} /> : null}
          </div>
          {rowActions && !choosing ? <span className={skeletonActions} /> : null}
        </li>
      ))}
    </ul>
  )
}
