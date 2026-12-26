// The Data table of the language (contract: ir/contracts/data-table.json). It shows the records of the app in a table, and
// in a list at a width of less than 768 px. The app gives the rows and typed columns. The table does the search, the
// status filter, the sort, the pages, and the selection. With the prop remote, the server does them.
import {
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { usePlainCopy } from '@monorithm/react/hooks/use-plain-copy'
import { cx } from '@monorithm/react/lib/cx'
import { fold, words } from '@monorithm/react/lib/match'
import { Button } from '../button/button'
import { Menu } from '../menu/menu'
import { IconCheck } from '@monorithm/react/icons'
import { ColumnsMenu } from './data-table.columns'
import { type DateContext, formatAmount, formatDate, formatNumber } from './data-table.format'
import { keepHidden, readHidden, useControlled, useCurrentYear, useScrolls } from './data-table.hooks'
import { type DataTableMessages, englishMessages } from './data-table.messages'
import { ListRows } from './data-table.list'
import {
  canSort,
  changeSelection,
  chipsOf,
  cleanView,
  countRows,
  nextSort,
  optionalColumns,
  PAGE_SIZES,
  pageCount,
  rangeOf,
  searchRows,
  sortRows,
  statusColumn,
  tabletColumns,
  visibleColumns,
} from './data-table.model'
import { LoadMore, Pager } from './data-table.pager'
import type { DataTableRowActions } from './data-table.rows'
import { TableMessage } from './data-table.state'
import { TableRows } from './data-table.table'
import { BulkBar, type DataTableForm, type DataTableLayout, SearchField, StatusFilter } from './data-table.toolbar'
import type { DataTableBulkAction, DataTableColumn, DataTableDirection, DataTableEmpty, DataTableRemote, DataTableView } from './data-table.types'
import { chipRow, container, endControls, heading, selectWords, toolbar, viewport } from './data-table.variants'

export interface DataTableProps<Row> {
  /** The name of the table: the records, for example "Orders" (data-table/role). */
  label: string
  /** A title that shows at the start of the toolbar. */
  title?: ReactNode
  /** The records. With remote, the rows of the page that shows. */
  rows: readonly Row[]
  /** The key of a row. It stays the same when the rows change. */
  rowId: (row: Row) => string
  /** The name of a row in the names of its controls, for example "order 1048". The default is the text of the first column. */
  rowName?: (row: Row) => string
  /** The columns. The first one identifies the row, and it always shows. */
  columns: readonly DataTableColumn<Row>[]
  /** ready: the rows are current. loading: skeleton rows. error: the message of the error (data-table/states). */
  state?: 'ready' | 'loading' | 'error'
  /** The message of a table with no records: why there are none, and the next step (data-table/states). */
  empty: DataTableEmpty
  /** Called by the action of the error. With no value, the error has no action. */
  onRetry?: () => void
  /**
   * The locale of the formats and of the sort, for example "en-GB". The default is the locale of the platform. Always give
   * it when a server renders the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  /**
   * The time zone of the dates with a time, for example "Africa/Accra". The default is that of the platform. Always give it when
   * a server renders the page: the time zone of the server can be different.
   */
  timeZone?: string
  /**
   * The time of the server render, for the current year (data-table/current-year). The first render in the browser uses it too,
   * thus the two write the same text. After that, the table uses the clock of the device. With no value, each date of the
   * server render has its year.
   */
  now?: Date | number
  /** The search field. The default is true when a text column exists. */
  searchable?: boolean
  searchPlaceholder?: string
  /** The chips of the statuses. The default is true when a status column exists. */
  filterable?: boolean
  /**
   * The footer with the range and the pages. A table with all its rows on one page has none, for example the last three
   * orders on a dashboard: true shows it there too. With more rows, the footer always shows (data-table/pages). During the
   * first load, the number of the rows is not known: false then shows no footer.
   */
  footer?: boolean
  /** The view, when the app keeps it (data-table/same-view). See dataTableParams. */
  view?: DataTableView
  /** The view at the start, when the table keeps it. */
  defaultView?: Partial<DataTableView>
  onViewChange?: (view: DataTableView) => void
  /**
   * The server does the search, the filter, the sort, and the pages. The table puts a mark on each word of the search in the text
   * columns (data-table/match-sign). Give `searchable: false` to a column that the server does not search.
   */
  remote?: DataTableRemote
  /** With remote, in the list layout: called to add the next rows to `rows`. */
  onLoadMore?: () => void
  /** The next rows load. */
  loadingMore?: boolean
  /** The app has a filter of its own that applies. With no rows, the table then shows the no-result message. */
  filtered?: boolean
  /** Called by "Remove the filters". Remove the filters of the app here. */
  onRemoveFilters?: () => void
  /** The user can select rows. The default is true when there are bulk actions. */
  selectable?: boolean
  /** The keys of the selected rows, when the app keeps them. */
  selected?: readonly string[]
  defaultSelected?: readonly string[]
  onSelectedChange?: (ids: readonly string[]) => void
  /** The actions on the selected rows (data-table/bulk). */
  bulkActions?: readonly DataTableBulkAction[]
  /** The actions of a row, in a menu at its end side. null: no menu for this row. */
  rowActions?: (row: Row) => DataTableRowActions | null
  /** Called when the user opens the link of a row. A router can prevent the default action of the event. */
  onRowOpen?: (row: Row, event: MouseEvent<HTMLAnchorElement>) => void
  /** Other controls at the end of the toolbar, for example a range of dates and Export. */
  toolbar?: ReactNode
  /** The numbers of rows on a page. The first one is the default (data-table/pages). */
  pageSizes?: readonly number[]
  /** The layout. With no value, the width of the window sets it (data-table/list, data-table/tablet). */
  layout?: DataTableLayout
  /** The largest height of the box of the rows. The default is 520 px. "none" shows all the rows of the page. */
  maxHeight?: string
  /**
   * The height of a fixed bar of the app at the top of the window. In the list layout, the bulk bar stays below it. In the content
   * of an AppShell, the default is the height of its app bar. In a box that scrolls, the default is 0.
   */
  topInset?: string
  /** The browser keeps the choice of the columns under this key for the next visit (data-table/columns). */
  storageKey?: string
  /** The texts, in the language of the app. The default is English. */
  messages?: Partial<DataTableMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  ref?: Ref<HTMLDivElement>
}

/** On paper, the tablet layout is the full table (data-table/tablet). */
const BELOW_DESKTOP = `screen and ${media.belowDesktop}`
const START: DataTableView = { search: '', status: null, sort: null, page: 1, pageSize: 0, hidden: [] }
const DIRECTIONS: readonly DataTableDirection[] = ['descending', 'ascending']
/** The attributes data-* and aria-* of the app: they go to the root. */
const attributesOf = (props: object) => Object.fromEntries(Object.entries(props).filter(([name]) => /^(data|aria)-/.test(name)))
/** The skeleton rows of the first load: they fill the box. */
const SKELETONS = 11

export function DataTable<Row>(props: DataTableProps<Row>) {
  const { label, rows, rowId, columns, locale, timeZone, remote, bulkActions = [], rowActions, pageSizes = PAGE_SIZES, storageKey } = props
  // With remote, the server can tell that there are rows, and the rows of this page are not there: they load.
  const isWaiting = props.state !== 'loading' && props.state !== 'error' && rows.length === 0 && remote !== undefined && remote.total > 0
  const state = isWaiting ? 'loading' : (props.state ?? 'ready')
  const emit = useMoment('data-table')
  const captionId = useId()
  const box = useRef<HTMLDivElement>(null)
  // After Load more, the focus goes to the first new row, when the row is there.
  const newRow = useRef<number | null>(null)
  const narrow = useMediaQuery(media.belowTablet)
  const belowDesktop = useMediaQuery(BELOW_DESKTOP)
  const isPaper = useMediaQuery('print')
  const place = props.layout === 'tablet' && isPaper ? 'table' : (props.layout ?? (narrow ? 'list' : belowDesktop ? 'tablet' : 'table'))
  const compact = place === 'tablet'
  const layout: DataTableForm = place === 'list' ? 'list' : 'table'
  const year = useCurrentYear(locale, timeZone, props.now)
  const format = (value: number) => formatNumber(value, locale)
  const text = useMemo(() => ({ ...englishMessages((value) => formatNumber(value, locale)), ...props.messages }), [locale, props.messages])
  // An app can give `select` in its own language, and no `done`. Then no English word shows.
  const done = props.messages?.select && !props.messages.done ? null : text.done

  // The view: the search, the status, the sort, the page, and the hidden columns.
  const [given, setView] = useControlled(props.view, { ...START, ...props.defaultView }, props.onViewChange)
  const view = cleanView(given, columns, pageSizes)
  const change = (next: Partial<DataTableView>) => setView({ ...view, ...next })
  /** data-table/first-page: a change of what the rows are gives the first page. */
  const changeRows = (next: Partial<DataTableView>) => {
    if (box.current) box.current.scrollTop = 0
    newRow.current = null
    change({ page: 1, ...next })
  }
  const restore = useEffectEvent((key: string) => {
    const hidden = readHidden(key)
    if (hidden) change({ hidden })
  })
  useLayoutEffect(() => {
    if (storageKey) restore(storageKey)
  }, [storageKey])

  // The rows. The server did the work, or the table does it here.
  const status = statusColumn(columns)
  const query = fold(view.search.trim())
  const found = useMemo(() => (remote ? rows : searchRows(rows, columns, query)), [remote, rows, columns, query])
  const matched = useMemo(() => {
    if (remote) return rows
    const some = view.status === null || !status ? found : found.filter((row) => status.value(row) === view.status)
    return sortRows(some, columns, view.sort, locale)
    // The sort is a new object at each render of a controlled view: its two parts are the dependencies.
  }, [remote, rows, found, status, view.status, columns, view.sort?.column, view.sort?.direction, locale])
  const total = remote ? remote.total : matched.length
  const pages = pageCount(total, view.pageSize)
  const page = Math.min(view.page, pages)
  const from = (page - 1) * view.pageSize
  // The page of the view does not exist, for example after the removal of the only row of the last page. With remote, the
  // table then asks for the last page. With a total of 0, the app can have no answer yet, and the page of the address stays.
  const isAfterLast = remote !== undefined && remote.total > 0 && (state === 'ready' || isWaiting) && view.page > pages
  const showLast = useEffectEvent(() => change({ page: pages }))
  useEffect(() => {
    if (isAfterLast) showLast()
    // The answer can have a smaller total, and its page is then also after the last one. The page of the view is not in the
    // list: an app that always answers with a wrong page gets one call only.
  }, [isAfterLast, pages])
  // With remote, the rows are the current page. In the list layout, they are all the pages that the app added.
  const shown =
    state !== 'ready'
      ? []
      : layout === 'list'
        ? remote
          ? matched
          : matched.slice(0, page * view.pageSize)
        : remote && matched.length <= view.pageSize
          ? matched
          : matched.slice(from, from + view.pageSize)
  // data-table/states: a load shows as many skeleton rows as there were rows. Thus the footer does not move. In the list
  // layout, the rows can be more than one page. After a change of what the rows are, the first page loads.
  const what = JSON.stringify([view.search, view.status, view.sort?.column, view.sort?.direction, view.pageSize])
  const [last, setLast] = useState({ count: Math.min(view.pageSize, SKELETONS), what })
  if (shown.length > 0 && (shown.length !== last.count || what !== last.what)) setLast({ count: shown.length, what })
  // data-table/stale: after an error, the counts are not current. While the first rows load, there are no counts.
  const counts = state === 'error' || (state === 'loading' && rows.length === 0 && !remote?.counts) ? undefined : remote ? remote.counts : countRows(found, status)
  const filtered = view.search.trim() !== '' || view.status !== null || props.filtered === true

  // The selection. The keys of rows that do not exist now have no effect.
  const selectable = props.selectable ?? bulkActions.length > 0
  const [chosen, setChosen] = useControlled(props.selected, props.defaultSelected ?? [], props.onSelectedChange)
  const [selecting, setSelecting] = useState(false)
  const selected = useMemo(() => {
    if (remote || state !== 'ready') return chosen
    const known = new Set(rows.map(rowId))
    return chosen.filter((id) => known.has(id))
  }, [remote, state, chosen, rows, rowId])
  const isSelected = useMemo(() => {
    const set = new Set(selected)
    return (id: string) => set.has(id)
  }, [selected])
  const anchor = useRef<string | null>(null)
  const ids = shown.map(rowId)
  const select = (id: string, on: boolean, range: boolean) => {
    setChosen(changeSelection(selected, range ? rangeOf(ids, anchor.current, id) : [id], on))
    anchor.current = id
  }
  const bulk = selectable && selected.length > 0
  const choosing = selectable && (selecting || selected.length > 0)

  // data-table/focus-stays: a control can go away while it has the focus, for example Clear selection, Try again, or the
  // pager after an error. The focus then goes to the rows.
  const focused = useRef<Element | null>(null)
  // The last control of the table that had the focus: the trigger of a popup of the app.
  const control = useRef<Element | null>(null)
  useEffect(() => {
    const rowsBox = box.current
    if (!rowsBox) return
    const element = newRow.current === null ? undefined : rowsBox.querySelectorAll<HTMLElement>('[data-row]')[newRow.current]
    if (element) {
      newRow.current = null
      // The user can go to a different control while the rows load. The focus then stays there.
      const active = document.activeElement
      const isAtButton = active?.matches('[data-part="load-more"]') && rowsBox.parentElement?.contains(active)
      if (!active || active === document.body || isAtButton) (element.querySelector<HTMLElement>('a[href], [role="checkbox"]') ?? element).focus({ preventScroll: true })
    } else if (focused.current && !focused.current.isConnected) {
      focused.current = null
      if (document.activeElement === null || document.activeElement === document.body) rowsBox.focus({ preventScroll: true })
    }
  })

  // The bulk bar covers the toolbar. A control of the toolbar can select rows: it goes away with its own action too. When a
  // popup of the toolbar selects them, for example a menu, its button gets the focus after the popup, and gives it to the rows.
  const toolbarBox = useRef<HTMLDivElement>(null)
  const [popup, setPopup] = useState(false)
  const leaveToolbar = () => {
    if (toolbarBox.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true })
  }
  useLayoutEffect(() => {
    if (bulk) leaveToolbar()
  }, [bulk])
  // A press out of the popup can move the focus to a different part of the page. The popup is then closed too. React gives the
  // table each event of its popups before the document gets it.
  const seen = useRef<Event | null>(null)
  useEffect(() => {
    if (!popup) return
    const leave = (event: Event) => {
      if (event !== seen.current) setPopup(false)
    }
    document.addEventListener('focusin', leave)
    return () => document.removeEventListener('focusin', leave)
  }, [popup])

  const clear = () => {
    anchor.current = null
    setSelecting(false)
    setChosen([])
  }
  const sortBy = (sort: NonNullable<DataTableView['sort']>) => {
    if (sort.column === view.sort?.column && sort.direction === view.sort.direction) return
    changeRows({ sort })
  }

  const message = ((): { kind: 'empty' | 'no-result' | 'error'; message: DataTableEmpty } | null => {
    if (state === 'loading') return null
    if (state === 'error') {
      const { onRetry } = props
      const action = onRetry && { label: text.retry, onClick: () => onRetry() }
      return { kind: 'error', message: { title: text.errorTitle, text: text.errorText, action } }
    }
    if (total > 0) return null
    if (!filtered) return { kind: 'empty', message: props.empty }
    const remove = () => {
      changeRows({ search: '', status: null })
      props.onRemoveFilters?.()
    }
    return { kind: 'no-result', message: { title: text.noResultTitle, text: text.noResultText, action: { label: text.removeFilters, onClick: remove } } }
  })()

  const start = layout === 'list' ? 0 : from
  // The user can select each of the numbers of rows. Thus only the smallest one tells that there is one page.
  const single = total <= Math.min(view.pageSize, ...pageSizes)
  const more = state === 'ready' && shown.length < total
  const range = state === 'loading' ? text.loading : text.range(total === 0 ? 0 : start + 1, start + shown.length, total)
  // data-table/announce: one region tells all of it. Thus a new text replaces the old one.
  const announced = [message ? message.message.title : range, bulk ? text.selected(selected.length) : ''].filter(Boolean).join('. ')

  // The controls of the toolbar.
  const visible = visibleColumns(columns, view.hidden)
  const columnsShown = compact ? tabletColumns(visible, 'column') : visible
  // data-table/tablet: a column with no place there is not in the Columns menu, because a change of it shows nothing.
  const away = compact ? tabletColumns(columns, 'none') : []
  const optional = optionalColumns(columns).filter((column) => !away.includes(column))
  const sortable = columns.filter(canSort)
  const statuses = chipsOf(status)
  const searchable = props.searchable ?? columns.some((c) => c.type === 'text' && c.searchable !== false)
  const chips =
    status && statuses.length > 0 && props.filterable !== false ? (
      <StatusFilter
        label={status.header}
        all={text.all}
        statuses={statuses}
        value={view.status}
        onChange={(value) => changeRows({ status: value })}
        counts={counts}
        format={format}
        layout={layout}
      />
    ) : null
  const title = props.title ?? (searchable || chips || props.toolbar || optional.length > 0 || !selectable ? null : label)
  const toggleColumn = (id: string, on: boolean) => {
    const hidden = on ? view.hidden.filter((h) => h !== id) : [...view.hidden, id]
    if (storageKey) keepHidden(storageKey, hidden)
    change({ hidden })
  }

  // data-table/tablet-sort: the list layout has no headers. The tablet layout has this menu only when a column that can sort
  // has no header there.
  const headers = compact ? tabletColumns(columns, 'column') : layout === 'table' ? columns : []
  const sortMenu = sortable.some((column) => !headers.includes(column)) ? (
    <Menu
      label={text.sort}
      aria-describedby={view.sort ? captionId : undefined}
      items={sortable.flatMap((column) =>
        DIRECTIONS.map((direction) => ({
          label: text.sortOption(column.header, direction),
          icon: view.sort?.column === column.id && view.sort.direction === direction ? <IconCheck /> : <span />,
          onSelect: () => sortBy({ column: column.id, direction }),
        })),
      )}
    />
  ) : null

  const controls = (
    <>
      {title ? <span className={heading}>{title}</span> : null}
      {searchable ? (
        <SearchField label={text.search} placeholder={props.searchPlaceholder} value={view.search} onChange={(value) => changeRows({ search: value })} layout={layout} />
      ) : null}
      {layout === 'table' ? (
        <>
          {chips}
          {sortMenu || props.toolbar || optional.length > 0 ? (
            <span className={endControls}>
              {sortMenu}
              {props.toolbar}
              {optional.length > 0 ? <ColumnsMenu label={text.columns} columns={optional} hidden={view.hidden} onToggle={toggleColumn} emit={emit} /> : null}
            </span>
          ) : null}
        </>
      ) : (
        <>
          {sortMenu}
          {selectable ? (
            // data-table/long-press: the button also ends the selection, and its label tells that.
            <Button aria-pressed={done ? undefined : choosing} onClick={() => setSelecting(!selecting)}>
              {done ? (
                <span className={selectWords}>
                  <span aria-hidden={selecting || undefined} className={cx(selecting && 'invisible')}>
                    {text.select}
                  </span>
                  <span aria-hidden={!selecting || undefined} className={cx(!selecting && 'invisible')}>
                    {done}
                  </span>
                </span>
              ) : (
                text.select
              )}
            </Button>
          ) : null}
          {props.toolbar}
        </>
      )}
    </>
  )
  const empty = !title && !searchable && !props.toolbar && !sortMenu && (layout === 'table' ? !chips && optional.length === 0 : !selectable)
  const sortedColumn = columns.find((c) => c.id === view.sort?.column)

  const shared = {
    label,
    columns: columnsShown,
    rows: shown,
    rowId,
    rowName: props.rowName ?? ((row: Row) => nameOf(columns[0], row, locale, { timeZone, year })),
    // data-table/match-sign: the server can search for each word of the query. The table itself searches for the full query.
    context: { locale, timeZone, year, marks: remote ? words(view.search) : query ? [query] : [] },
    text,
    sort: view.sort,
    skeletons: state !== 'loading' ? 0 : what === last.what ? last.count : Math.min(view.pageSize, last.count),
    selectable,
    isSelected,
    onSelect: select,
    rowActions,
    onRowOpen: props.onRowOpen,
  }

  // The footer stays while the data loads: the user can press Next two times, and the button keeps the focus.
  const unknown = state === 'loading' && total === 0
  const hasFooter = !message && (!single || more || (props.footer ?? unknown))

  return (
    <div
      {...attributesOf(props)}
      ref={props.ref}
      id={props.id}
      data-mono="data-table"
      data-layout={layout}
      data-footer={hasFooter ? undefined : 'none'}
      data-state={state}
      // A menu is in a portal, but its events come here too. While it has the focus, its trigger counts: the menu of a row
      // goes away with the row that it removes (data-table/focus-stays).
      onFocus={(event: FocusEvent) => {
        seen.current = event.nativeEvent
        const inside = event.currentTarget.contains(event.target)
        if (inside) control.current = event.target
        focused.current = inside ? event.target : (triggerOf(event.target) ?? control.current)
        const ofToolbar = toolbarBox.current?.contains(focused.current) === true
        setPopup(!inside && ofToolbar)
        // The popup can examine the focus after it gives it to its button. Thus the focus moves after that.
        if (bulk && inside && ofToolbar) queueMicrotask(leaveToolbar)
      }}
      // Safari does not move the focus to a button at a press.
      onPointerDown={(event: PointerEvent) => {
        if (event.currentTarget.contains(event.target as Element)) control.current = event.target as Element
      }}
      onBlur={() => {
        focused.current = null
      }}
      className={cx(container, props.className)}
      style={props.topInset ? ({ '--dt-top': props.topInset } as CSSProperties) : undefined}
    >
      {empty ? null : (
        // data-table/bulk: the toolbar keeps its place under the bulk bar. Thus the rows do not move.
        <div ref={toolbarBox} data-part="toolbar" data-covered={bulk ? (popup ? 'popup' : '') : undefined} className={toolbar}>
          {controls}
        </div>
      )}
      {layout === 'list' && chips ? (
        // data-table/keyboard: Firefox makes a box that scrolls a stop of the Tab key. Each chip is a stop.
        <div data-part="chips" tabIndex={-1} className={chipRow}>
          {chips}
        </div>
      ) : null}
      {bulk ? <BulkBar text={text} selected={selected} actions={bulkActions} onClear={clear} layout={layout} /> : null}
      <Box box={box} label={label} layout={layout} busy={state === 'loading'} maxHeight={props.maxHeight}>
        {layout === 'table' ? (
          <TableRows
            {...shared}
            below={compact ? tabletColumns(visible, 'below') : []}
            captionId={captionId}
            sorted={sortedColumn}
            onSort={(column) => {
              // data-table/moment: only a header has no moment of its own. An item of the Sort menu emits select itself.
              emit('select')
              sortBy(nextSort(view.sort, column))
            }}
            onSelectPage={(on) => {
              anchor.current = null
              setChosen(changeSelection(selected, ids, on))
            }}
          />
        ) : (
          <>
            {view.sort && sortedColumn ? (
              <span id={captionId} hidden>
                {text.sortedBy(sortedColumn.header, view.sort.direction)}
              </span>
            ) : null}
            {shown.length > 0 || state === 'loading' ? (
              <ListRows
                {...shared}
                choosing={choosing}
                onLongPress={(id) => {
                  // data-table/moment: the long press has no checkbox, thus the table emits the change.
                  emit('toggle', 'on')
                  select(id, true, false)
                }}
              />
            ) : null}
          </>
        )}
        {message ? <TableMessage message={message.message} kind={message.kind} /> : null}
      </Box>
      {!hasFooter ? null : layout === 'table' ? (
        <Pager
          text={text}
          range={range}
          page={page}
          pages={pages}
          pageSize={view.pageSize}
          pageSizes={pageSizes}
          single={single}
          format={format}
          onPage={(to) => {
            if (box.current) box.current.scrollTop = 0
            change({ page: to })
          }}
          onPageSize={(pageSize) => changeRows({ pageSize })}
        />
      ) : (
        <LoadMore
          text={text}
          range={range}
          more={more}
          loading={props.loadingMore === true}
          onLoad={() => {
            newRow.current = shown.length
            if (remote) props.onLoadMore?.()
            else change({ page: page + 1 })
          }}
        />
      )}
      <span role="status" data-part="announcer" className="sr-only">
        {announced}
      </span>
    </div>
  )
}

/** The trigger of the menu that contains the element. A click with a mouse does not focus the trigger in each browser. */
function triggerOf(element: Element): Element | null {
  const id = element.closest('[data-trigger]')?.getAttribute('data-trigger')
  return id ? element.ownerDocument.getElementById(id) : null
}

/** The text of the first column: the name of a row. */
function nameOf<Row>(column: DataTableColumn<Row> | undefined, row: Row, locale: Intl.LocalesArgument, dates: DateContext): string {
  if (!column || column.type === 'custom') return ''
  if (column.type === 'text') return column.value(row) ?? ''
  if (column.type === 'status') return column.statuses.find(({ value }) => value === column.value(row))?.label ?? ''
  if (column.type === 'amount') {
    const amount = column.value(row)
    return amount ? formatAmount(amount, locale) : ''
  }
  const value = column.value(row)
  if (value === null || value === undefined) return ''
  return column.type === 'number' ? formatNumber(value as number, locale, column.format) : (formatDate(value, locale, column.format, dates)?.text ?? '')
}

interface BoxProps {
  box: RefObject<HTMLDivElement | null>
  label: string
  layout: DataTableForm
  busy: boolean
  maxHeight?: string
  children: ReactNode
}

/**
 * The box of the rows (data-table/header, data-table/focus). It scrolls in the table layout. It is a stop of Tab only when
 * it scrolls. The table can always move the focus to it (data-table/focus-stays).
 */
function Box({ box, label, layout, busy, maxHeight, children }: BoxProps) {
  const scrolls = useScrolls(box, layout === 'table')
  const afterPress = useAfterPress()
  // data-table/minus: a program that gets a copy of the rows reads each negative number.
  usePlainCopy(box)
  return (
    <div
      ref={box}
      role="region"
      aria-label={label}
      aria-busy={busy}
      tabIndex={scrolls ? 0 : -1}
      data-part="viewport"
      style={maxHeight ? ({ '--dt-max': maxHeight } as CSSProperties) : undefined}
      // data-table/header: a line at the end of the identifier shows that the other columns are under it.
      onScroll={(event) => event.currentTarget.toggleAttribute('data-scrolled', Math.abs(event.currentTarget.scrollLeft) > 0)}
      // data-table/focus: when a small part of a control is in view, the browser does not scroll to it. A press of a pointer on
      // a text field ends first, thus the field does not move away from the pointer.
      onFocus={({ target, currentTarget }) => {
        if (target === currentTarget || !currentTarget.contains(target) || !target.matches(':focus-visible')) return
        afterPress(() => target.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' }))
      }}
      className={viewport[layout]}
    >
      {children}
    </div>
  )
}
