// The model of the Data table: the search, the filter, the sort, the pages, and the selection, with no React. The
// contract is ir/contracts/data-table.json.
import { fold } from '@monorithm/react/lib/match'
import type { DataTableColumn, DataTableStatus, DataTableStatusColumn, DataTableTabletPlace, DataTableView } from './data-table.types'

/** The number of rows on a page (data-table/pages). */
export const PAGE_SIZES: readonly number[] = [25, 50, 100]

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The time of a date value. A day with no time has no time zone: its format must use UTC. */
export function dateValue(value: Date | number | string | null | undefined): { time: number; day: boolean } | null {
  if (value === null || value === undefined || value === '') return null
  const time = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value)
  return Number.isNaN(time) ? null : { time, day: typeof value === 'string' && DAY.test(value) }
}

/** The status column that gives the chips of the filter: the first one. */
export const statusColumn = <Row>(columns: readonly DataTableColumn<Row>[]): DataTableStatusColumn<Row> | undefined =>
  columns.find((c): c is DataTableStatusColumn<Row> => c.type === 'status')

/** The statuses that have a chip. */
export const chipsOf = (column: DataTableStatusColumn<never> | { statuses: readonly DataTableStatus[] } | undefined): readonly DataTableStatus[] =>
  column?.statuses.filter((s) => s.filter !== false) ?? []

export const canSort = <Row>(column: DataTableColumn<Row>): boolean => column.sortable === true

/** The columns that the user can hide. The first column identifies the row, thus it always shows (data-table/columns). */
export const optionalColumns = <Row>(columns: readonly DataTableColumn<Row>[]): readonly DataTableColumn<Row>[] =>
  columns.filter((c, i) => i > 0 && c.optional === true)

export const visibleColumns = <Row>(columns: readonly DataTableColumn<Row>[], hidden: readonly string[]): readonly DataTableColumn<Row>[] => {
  const optional = optionalColumns(columns)
  return columns.filter((c) => !(optional.includes(c) && hidden.includes(c.id)))
}

/** The visible columns with this place in the tablet layout. The first column identifies the row (data-table/tablet). */
export const tabletColumns = <Row>(columns: readonly DataTableColumn<Row>[], place: DataTableTabletPlace): readonly DataTableColumn<Row>[] =>
  columns.filter(({ place: given }, i) => ((i > 0 && typeof given === 'object' && given.tablet) || 'column') === place)

/**
 * A view with only correct values. The view can come from the address of the page, and an address can have an unknown
 * column or a very large page.
 */
export function cleanView<Row>(view: DataTableView, columns: readonly DataTableColumn<Row>[], pageSizes: readonly number[]): DataTableView {
  const sorted = columns.find((c) => c.id === view.sort?.column)
  return {
    search: view.search,
    status: statusColumn(columns)?.statuses.some((s) => s.value === view.status) ? view.status : null,
    sort: sorted && canSort(sorted) ? view.sort : null,
    page: Number.isInteger(view.page) && view.page > 0 ? view.page : 1,
    pageSize: pageSizes.includes(view.pageSize) ? view.pageSize : (pageSizes[0] ?? 25),
    hidden: view.hidden,
  }
}

/** The rows that contain the text of the search in one of their texts (data-table/search). The query comes from `fold`. */
export function searchRows<Row>(rows: readonly Row[], columns: readonly DataTableColumn<Row>[], query: string): readonly Row[] {
  if (!query) return rows
  const texts = columns.flatMap((c) => (c.type === 'text' && c.searchable !== false ? [c.value] : []))
  return rows.filter((row) => texts.some((text) => fold(text(row) ?? '').includes(query)))
}

/** The count of the rows of each status, and of all the rows. */
export function countRows<Row>(rows: readonly Row[], column: DataTableStatusColumn<Row> | undefined): Record<string, number> {
  const counts: Record<string, number> = { all: rows.length }
  if (!column) return counts
  for (const row of rows) {
    const status = column.value(row)
    if (status !== null && status !== undefined && status !== 'all') counts[status] = (counts[status] ?? 0) + 1
  }
  return counts
}

const byNumber = (a: number, b: number): number => (a < b ? -1 : a > b ? 1 : 0)

/** The comparison of two rows by the values of a column, or null when a row has no value. */
function compareBy<Row>(column: DataTableColumn<Row>, collator: Intl.Collator, sign: 1 | -1): (a: Row, b: Row) => number {
  // A row with no value comes last in the two directions (data-table/sort-value).
  const order =
    <T>(value: (row: Row) => T | null | undefined, compare: (a: T, b: T) => number) =>
    (a: Row, b: Row): number => {
      const x = value(a) ?? null
      const y = value(b) ?? null
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
      return compare(x, y)
    }
  switch (column.type) {
    case 'text':
      return order(column.value, (a, b) => collator.compare(a, b) * sign)
    case 'number':
      return order(column.value, (a, b) => byNumber(a, b) * sign)
    case 'date':
      return order(
        (row) => dateValue(column.value(row))?.time,
        (a, b) => byNumber(a, b) * sign,
      )
    case 'amount':
      // Two currencies have no common size: each currency is a group, and the amounts sort in it.
      return order(column.value, (a, b) => (a.currency === b.currency ? byNumber(a.minor, b.minor) * sign : a.currency < b.currency ? -1 : 1))
    case 'status': {
      // A status sorts in the sequence of its list, for example the sequence of the steps.
      const place = new Map(column.statuses.map((s, i) => [s.value, i]))
      return order(
        (row) => place.get(column.value(row) ?? ''),
        (a, b) => byNumber(a, b) * sign,
      )
    }
    case 'custom':
      return () => 0
  }
}

/** The rows in the sequence of the sort. Rows with the same value keep their sequence. */
export function sortRows<Row>(rows: readonly Row[], columns: readonly DataTableColumn<Row>[], sort: DataTableView['sort'], locale?: Intl.LocalesArgument): readonly Row[] {
  const column = columns.find((c) => c.id === sort?.column)
  if (!sort || !column) return rows
  const collator = new Intl.Collator(locale, { numeric: true })
  return [...rows].sort(compareBy(column, collator, sort.direction === 'ascending' ? 1 : -1))
}

export const pageCount = (total: number, pageSize: number): number => Math.max(1, Math.ceil(total / pageSize))

/** The sort after a press on the header of a column: down first, then up (data-table/sort). */
export const nextSort = (sort: DataTableView['sort'], column: string): NonNullable<DataTableView['sort']> => ({
  column,
  direction: sort?.column === column && sort.direction === 'descending' ? 'ascending' : 'descending',
})

/** The ids from the last changed row to this row, in the sequence of the page (data-table/range). */
export function rangeOf(ids: readonly string[], anchor: string | null, id: string): readonly string[] {
  const from = anchor === null ? -1 : ids.indexOf(anchor)
  const to = ids.indexOf(id)
  return from < 0 || to < 0 ? [id] : ids.slice(Math.min(from, to), Math.max(from, to) + 1)
}

/** The selection after a change of some rows. The sequence of the selection stays. */
export function changeSelection(selected: readonly string[], ids: readonly string[], on: boolean): readonly string[] {
  if (on) return [...selected, ...ids.filter((id) => !selected.includes(id))]
  const off = new Set(ids)
  return selected.filter((id) => !off.has(id))
}
