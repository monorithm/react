// The types of the Data table (contract: ir/contracts/data-table.json): the columns, the view, and the messages.
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import type { BadgeLook } from '../badge'

/** An amount: an integer of the minor unit, with the ISO 4217 code of its currency. 24000 and "EUR" is 240.00 euros. */
export interface DataTableAmount {
  minor: number
  currency: string
}

/** The place of a value in an item of the list layout (data-table/list). */
export type DataTablePlace = 'title' | 'status' | 'detail' | 'value' | 'none'

/**
 * The place of a column in the tablet layout (data-table/tablet): its own column, the line below the identifier, or no place.
 */
export type DataTableTabletPlace = 'column' | 'below' | 'none'

interface ColumnBase {
  /** The key of the column, for the sort and for the hidden columns. */
  id: string
  /** The text of the header. */
  header: string
  /** The user can sort by this column. Only for a column that users compare, for example a date (data-table/sort). */
  sortable?: boolean
  /** The user can hide this column. Never for a column that identifies a row or its state (data-table/columns). */
  optional?: boolean
  /** Only assistive technology reads the header, for example of a column with one button in each row (data-table/role). */
  hideHeader?: boolean
  /** The width of the column, for example "180px". With no value, the content sets it. */
  width?: string
  /**
   * The place in the two layouts with less space, for example `{ list: 'detail', tablet: 'below' }`. A name alone is the place
   * in the list layout. The defaults:
   * - list: the first column is the title, a status is the status, the first amount is the value, and the others are details.
   * - tablet: each column has its own column. The first column always has it, because it identifies the row.
   *
   * Outside its own column, a value is a text: a link of the column does not show, because the identifier is the link of the
   * row. The line below the identifier is for values: a status makes each row higher, and a control needs its own column.
   */
  place?: DataTablePlace | { list?: DataTablePlace; tablet?: DataTableTabletPlace }
}

/** A text. The first column of a table is a text with a link: the identifier (data-table/row). */
export interface DataTableTextColumn<Row> extends ColumnBase {
  type: 'text'
  value: (row: Row) => string | null | undefined
  /** The address of the record. The text is then a link. */
  href?: (row: Row) => string
  /** The link of the router, for example `(row) => <NextLink href={`/orders/${row.id}`} />`. */
  render?: (row: Row) => ReactElement
  /**
   * The content of the cell, for example an avatar and the name. The search and the sort use `value`. In the first column,
   * cut a long content here: it stays at the start side, over the other columns (data-table/header).
   */
  cell?: (row: Row) => ReactNode
  /** false: the search does not read this column, and its text gets no mark (data-table/match-sign). */
  searchable?: boolean
  /** The text is a code, for example the number of an order: it has the font of the code (data-table/values). */
  code?: boolean
}

/** A number, for example a count of items. It aligns to the end side with tabular figures (data-table/values). */
export interface DataTableNumberColumn<Row> extends ColumnBase {
  type: 'number'
  value: (row: Row) => number | null | undefined
  format?: Intl.NumberFormatOptions
}

/** An amount of money, with the decimals of its currency (data-table/values). */
export interface DataTableAmountColumn<Row> extends ColumnBase {
  type: 'amount'
  value: (row: Row) => DataTableAmount | null | undefined
}

/**
 * A date. A text with no time, for example "2026-10-28", is a day with no time zone. The time zone of a date with a time is
 * that of the table, or that of the format.
 */
export interface DataTableDateColumn<Row> extends ColumnBase {
  type: 'date'
  value: (row: Row) => Date | number | string | null | undefined
  /**
   * The format of each date of the column. With no value, a date of the current year has no year: "28 Oct"
   * (data-table/current-year). To show each year, give a format: `{ dateStyle: 'medium' }`.
   */
  format?: Intl.DateTimeFormatOptions
}

/**
 * One status of the records: its badge, and its chip in the filter (data-table/filter). `tone` is the signal of the badge.
 * With `variant: 'outline'`, the badge has a border and no signal, for example for a draft.
 */
export type DataTableStatus = BadgeLook & {
  value: string
  label: string
  /** The label of the chip, when it is shorter than the badge. With false, the filter has no chip for this status. */
  filter?: string | false
}

/** The state of a record. The first status column gives the chips of the filter. */
export interface DataTableStatusColumn<Row> extends ColumnBase {
  type: 'status'
  value: (row: Row) => string | null | undefined
  statuses: readonly DataTableStatus[]
}

/** A cell with other content. The user cannot sort by it, and the search does not read it. */
export interface DataTableCustomColumn<Row> extends ColumnBase {
  type: 'custom'
  cell: (row: Row) => ReactNode
  /** The side of the content and of the header. The default is start. A button is at the end side in the last column. */
  align?: 'start' | 'end'
  sortable?: false
}

export type DataTableColumn<Row> =
  | DataTableTextColumn<Row>
  | DataTableNumberColumn<Row>
  | DataTableAmountColumn<Row>
  | DataTableDateColumn<Row>
  | DataTableStatusColumn<Row>
  | DataTableCustomColumn<Row>

export type DataTableDirection = 'ascending' | 'descending'

export interface DataTableSort {
  /** The id of the column. */
  column: string
  direction: DataTableDirection
}

/** The view of the user. The app can keep it, for example in the address of the page (data-table/same-view). */
export interface DataTableView {
  search: string
  /** The status that applies, or null for all the rows. */
  status: string | null
  sort: DataTableSort | null
  /** The first page is 1. In the list layout, it is the number of pages that show. */
  page: number
  pageSize: number
  /** The ids of the optional columns that do not show. */
  hidden: readonly string[]
}

/** An action on the selected rows (data-table/bulk). */
export interface DataTableBulkAction {
  /** The action, as a verb: "Export selected". */
  label: string
  icon?: ReactNode
  /** An action that removes data. */
  destructive?: boolean
  onSelect: (ids: readonly string[]) => void
}

/** The message that replaces the rows: a title, one line of text, and an action (data-table/states). */
export interface DataTableEmpty {
  title: string
  text?: string
  icon?: ReactNode
  /** The next step. The label is a verb: "Add an order". */
  action?: { label: string; onClick: (event: MouseEvent<HTMLButtonElement>) => void }
}

/** The data of the server, when the server does the search, the filter, the sort, and the pages. */
export interface DataTableRemote {
  /** The count of all the rows that match the view. */
  total: number
  /** The count of the rows of each status in the result of the search. The key "all" is the count of all of them. */
  counts?: Readonly<Record<string, number>>
}
