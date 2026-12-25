// The table layout of the Data table: a table with a caption, a header that stays at the top, and rows of 44 px
// (data-table/role, data-table/sort, data-table/header, data-table/row).
import { type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, useRef } from 'react'
import { IconChevron, IconMore } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Checkbox } from '../checkbox/checkbox'
import { Menu } from '../menu/menu'
import { SkeletonShape } from '../progress/progress.skeleton'
import { alignOf, CellValue } from './data-table.cell'
import { canSort } from './data-table.model'
import type { RowsProps } from './data-table.rows'
import type { DataTableColumn } from './data-table.types'
import {
  actionsCell,
  align,
  cell,
  cellLink,
  cellPadding,
  headerCell,
  headerLayer,
  row as rowLook,
  selectBox,
  selectBoxHeader,
  selectCell,
  skeleton,
  sortArrow,
  sortButton,
  sortSide,
  stay,
  table,
  wrapHeader,
} from './data-table.variants'

interface TableProps<Row> extends RowsProps<Row> {
  /** The sorted column. The user can hide it, and the caption still tells the sort (data-table/role). */
  sorted: DataTableColumn<Row> | undefined
  onSort: (column: string) => void
  onSelectPage: (on: boolean) => void
  captionId: string
}

export function TableRows<Row>(props: TableProps<Row>) {
  const { label, columns, rows, rowId, rowName, locale, text, sort, sorted, skeletons, selectable, isSelected, onSelect, rowActions, onRowOpen } = props
  const chosen = rows.filter((r) => isSelected(rowId(r))).length
  // The identifier stays at the start side, after the checkbox (data-table/header).
  const stays = (i: number) => (i === 0 ? cx(selectable ? stay.after : stay.select, stay.edge) : undefined)
  return (
    <table className={table}>
      <caption id={props.captionId} className="sr-only">
        {label}
        {sort && sorted ? `. ${text.sortedBy(sorted.header, sort.direction)}` : null}
      </caption>
      <thead>
        <tr>
          {selectable ? (
            <td className={cx(headerCell, headerLayer.stay, stay.select, selectCell)}>
              <Checkbox
                label={<span className="sr-only">{text.selectPage}</span>}
                checked={rows.length > 0 && chosen === rows.length}
                mixed={chosen > 0 && chosen < rows.length}
                disabled={rows.length === 0}
                onCheckedChange={props.onSelectPage}
                className={selectBoxHeader}
              />
            </td>
          ) : null}
          {columns.map((column, i) => (
            <th
              key={column.id}
              scope="col"
              // data-table/sort: only the sorted column tells its direction.
              aria-sort={sort?.column === column.id ? sort.direction : undefined}
              style={column.width ? ({ width: column.width, minWidth: column.width } as CSSProperties) : undefined}
              className={cx(headerCell, cellPadding, align[alignOf(column)], i === 0 ? headerLayer.stay : headerLayer.default, stays(i))}
            >
              {column.hideHeader && !canSort(column) ? (
                <span className="sr-only">{column.header}</span>
              ) : canSort(column) ? (
                <button
                  type="button"
                  tabIndex={0}
                  data-part="sort"
                  data-sorted={sort?.column === column.id ? sort.direction : undefined}
                  onClick={() => props.onSort(column.id)}
                  className={cx(sortButton, sortSide[alignOf(column)])}
                >
                  {i === 0 ? <IdentifierHeader text={column.header} /> : column.header}
                  <IconChevron data-part="arrow" className={sortArrow} />
                </button>
              ) : i === 0 ? (
                <IdentifierHeader text={column.header} />
              ) : (
                column.header
              )}
            </th>
          ))}
          {rowActions ? (
            <th scope="col" className={cx(headerCell, headerLayer.default, actionsCell)}>
              <span className="sr-only">{text.actions}</span>
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((record) => {
          const id = rowId(record)
          const on = isSelected(id)
          return (
            <tr key={id} data-part="row" data-row={id} data-selected={on ? '' : undefined} className={rowLook}>
              {selectable ? (
                <td className={cx(cell, stay.cell, stay.select, selectCell)}>
                  <RangeSelect name={text.selectRow(rowName(record))} on={on} onSelect={(next, range) => onSelect(id, next, range)} className={selectBox} />
                </td>
              ) : null}
              {columns.map((column, i) => {
                const value = (
                  <CellValue column={column} row={record} locale={locale} noValue={text.noValue} first={i === 0} onOpen={onRowOpen} linkClass={cellLink} wraps={i === 0} />
                )
                const look = cx(cell, cellPadding, align[alignOf(column)], i === 0 && cx(stay.cell, stays(i), 'font-mono-regular'))
                // data-table/role: the identifier is the header of its row.
                return i === 0 ? (
                  <th key={column.id} scope="row" data-part="identifier" className={look}>
                    {value}
                  </th>
                ) : (
                  <td key={column.id} className={look}>
                    {value}
                  </td>
                )
              })}
              {rowActions ? (
                <td data-part="actions" className={cx(cell, actionsCell)}>
                  <RowMenu name={text.rowActions(rowName(record))} actions={rowActions(record)} />
                </td>
              ) : null}
            </tr>
          )
        })}
        {/* data-table/states: skeleton rows with the height of the real rows. Assistive technology does not read them. */}
        {Array.from({ length: skeletons }, (_, r) => (
          <tr key={r} aria-hidden="true" data-part="skeleton">
            {selectable ? <td className={cx(cell, selectCell)} /> : null}
            {columns.map((column) => (
              <td key={column.id} className={cx(cell, cellPadding)}>
                <SkeletonShape className={skeleton[alignOf(column)]} />
              </td>
            ))}
            {rowActions ? <td className={cx(cell, actionsCell)} /> : null}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The header of the identifier. It wraps, as the identifier does (data-table/header). */
function IdentifierHeader({ text }: { text: string }) {
  return (
    <span data-text={text} className={wrapHeader}>
      {text}
    </span>
  )
}

interface RangeSelectProps {
  name: ReactNode
  on: boolean
  onSelect: (on: boolean, range: boolean) => void
  /** The classes of the place of the checkbox. The default is no box. */
  place?: string
  className: string
}

/**
 * The checkbox of a row. The Checkbox gives only its new state, thus this part reads the Shift key before the change
 * (data-table/range). A click with a pointer has a count of 1 or more. The click that Space makes has no count: for
 * that, the key press gives the Shift key.
 */
export function RangeSelect({ name, on, onSelect, place = 'contents', className }: RangeSelectProps) {
  const shift = useRef(false)
  return (
    <span
      className={place}
      onClickCapture={(event: MouseEvent) => {
        if (event.detail > 0) shift.current = event.shiftKey
      }}
      onKeyDownCapture={(event: KeyboardEvent) => {
        if (event.key === ' ') shift.current = event.shiftKey
      }}
      // Shift with a click also selects the text between two clicks. The range of rows replaces it.
      onMouseDown={(event: MouseEvent) => {
        if (event.shiftKey) event.preventDefault()
      }}
    >
      <Checkbox
        label={<span className="sr-only">{name}</span>}
        checked={on}
        onCheckedChange={(next) => {
          const range = shift.current
          shift.current = false
          onSelect(next, range)
        }}
        className={className}
      />
    </span>
  )
}

/** The menu of a row, at its end side (data-table/row). */
export function RowMenu({ name, actions }: { name: string; actions: ReturnType<NonNullable<RowsProps<never>['rowActions']>> }) {
  if (!actions) return null
  const shared = { label: name, icon: <IconMore />, destructive: actions.destructive }
  return actions.groups ? <Menu {...shared} groups={actions.groups} /> : <Menu {...shared} items={actions.items} />
}
