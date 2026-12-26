// The texts of the Data table that do not come from the columns: the English default. An app gives its own texts with the
// prop messages. A text with a number is a function: each language has its own plural forms.
import type { DataTableDirection } from './data-table.types'

export interface DataTableMessages {
  /** The name of the search field: "Search orders". */
  search: string
  /** The chip of all the rows. */
  all: string
  /** The Columns menu. */
  columns: string
  /** The Sort menu of the list layout. The tablet layout has it when a column that can sort has no header. */
  sort: string
  /** An action of the Sort menu, and the caption of the table. */
  sortOption: (column: string, direction: DataTableDirection) => string
  sortedBy: (column: string, direction: DataTableDirection) => string
  /** The button of the list layout that starts the selection. */
  select: string
  /**
   * The same button when the selection is on: it ends the selection. An app that gives `select` also gives this text. If it does not,
   * the button keeps the text `select`, and shows its pressed state.
   */
  done?: string
  selectPage: string
  /** The name of the checkbox of a row: "Select order 1048". */
  selectRow: (row: string) => string
  selected: (count: number) => string
  clearSelection: string
  bulkActions: string
  /** The name of the menu with the bulk actions that have no space in the bar. */
  moreActions: string
  /** The header of the column of the actions. */
  actions: string
  /** The name of the menu of a row: "Actions for order 1048". */
  rowActions: (row: string) => string
  range: (from: number, to: number, total: number) => string
  rowsPerPage: (count: number) => string
  page: (page: number, pages: number) => string
  previousPage: string
  nextPage: string
  firstPageReason: string
  lastPageReason: string
  loadMore: string
  loading: string
  /** The text of a cell with no value, for assistive technology. */
  noValue: string
  /** The text between the name and the value of a detail in the list layout. */
  separator: string
  noResultTitle: string
  noResultText: string
  removeFilters: string
  errorTitle: string
  errorText: string
  retry: string
}

/** The English texts. The numbers have the format of the locale. */
export function englishMessages(number: (value: number) => string): DataTableMessages {
  return {
    search: 'Search',
    all: 'All',
    columns: 'Columns',
    sort: 'Sort',
    sortOption: (column, direction) => `${column}, ${direction}`,
    sortedBy: (column, direction) => `Sorted by ${column}, ${direction}`,
    select: 'Select',
    done: 'Done',
    selectPage: 'Select all rows on this page',
    selectRow: (row) => `Select ${row}`,
    selected: (count) => `${number(count)} selected`,
    clearSelection: 'Clear selection',
    bulkActions: 'Bulk actions',
    moreActions: 'More actions',
    actions: 'Actions',
    rowActions: (row) => `Actions for ${row}`,
    range: (from, to, total) => (total === 0 ? 'No results' : `${number(from)}\u2013${number(to)} of ${number(total)}`),
    rowsPerPage: (count) => `Rows per page: ${number(count)}`,
    page: (page, pages) => `Page ${number(page)} of ${number(pages)}`,
    previousPage: 'Previous page',
    nextPage: 'Next page',
    firstPageReason: 'This is the first page',
    lastPageReason: 'This is the last page',
    loadMore: 'Load more',
    loading: 'Loading',
    noValue: 'No value',
    separator: ': ',
    noResultTitle: 'No rows match the filters',
    noResultText: 'Change the search or the status.',
    removeFilters: 'Remove the filters',
    errorTitle: 'Cannot load the rows',
    errorText: 'Examine the connection, and try again.',
    retry: 'Try again',
  }
}
