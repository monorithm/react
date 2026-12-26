// What the table and the list need to show the rows: the props that the two layouts share.
import type { MouseEvent } from 'react'
import type { MenuGroup, MenuItem } from '../menu/menu.item'
import type { CellContext } from './data-table.cell'
import type { DataTableMessages } from './data-table.messages'
import type { DataTableColumn, DataTableSort } from './data-table.types'

/** The actions of a row: the items of its menu, and the item that removes data (data-table/row). */
export type DataTableRowActions = { destructive?: MenuItem } & (
  | { items: readonly MenuItem[]; groups?: undefined }
  | { groups: readonly MenuGroup[]; items?: undefined }
)

export interface RowsProps<Row> {
  label: string
  /** The columns that show. The first one is the identifier. */
  columns: readonly DataTableColumn<Row>[]
  /** The rows that show, or none while the data loads. */
  rows: readonly Row[]
  rowId: (row: Row) => string
  rowName: (row: Row) => string
  context: CellContext
  text: DataTableMessages
  sort: DataTableSort | null
  /** The number of skeleton rows, while the data loads. */
  skeletons: number
  /** The user can select rows. */
  selectable: boolean
  isSelected: (id: string) => boolean
  /** A change of the checkbox of a row. With range, the rows from the last changed row also change (data-table/range). */
  onSelect: (id: string, on: boolean, range: boolean) => void
  rowActions?: (row: Row) => DataTableRowActions | null
  onRowOpen?: (row: Row, event: MouseEvent<HTMLAnchorElement>) => void
}
