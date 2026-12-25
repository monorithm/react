// The view of the Data table in the address of the page (data-table/same-view): the search, the status, the sort, and the
// page. Thus a link opens the same view. The hidden columns are a choice of the user, not a part of the link.
import type { DataTableView } from './data-table.types'

/** The parameters of a view. A part with its default value has no parameter. A sort down has a minus sign before the column. */
export function dataTableParams(view: DataTableView): URLSearchParams {
  const params = new URLSearchParams()
  if (view.search.trim()) params.set('q', view.search.trim())
  if (view.status !== null) params.set('status', view.status)
  if (view.sort) params.set('sort', `${view.sort.direction === 'descending' ? '-' : ''}${view.sort.column}`)
  if (view.page > 1) params.set('page', String(view.page))
  return params
}

/**
 * The view of an address, for defaultView or for view. An address can have each text: the table ignores an unknown
 * status, an unknown column, and a page that is not a number.
 */
export function dataTableView(params: URLSearchParams): Pick<DataTableView, 'search' | 'status' | 'sort' | 'page'> {
  const sort = params.get('sort')
  const page = Number(params.get('page') ?? 1)
  return {
    search: params.get('q') ?? '',
    status: params.get('status'),
    sort: sort ? (sort.startsWith('-') ? { column: sort.slice(1), direction: 'descending' } : { column: sort, direction: 'ascending' }) : null,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}
