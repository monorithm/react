// The footer of the Data table: the pages of the table layout, and Load more of the list layout (data-table/pages).
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { Menu } from '../menu/menu'
import { IconCheck, IconChevronRight } from '@monorithm/react/icons'
import type { DataTableMessages } from './data-table.messages'
import { footer, listFooter, pager, pagerPage } from './data-table.variants'

interface PagerProps {
  text: DataTableMessages
  range: string
  page: number
  pages: number
  pageSize: number
  pageSizes: readonly number[]
  /** All the rows fit on the smallest page. Then the footer shows only the range. */
  single: boolean
  format: (value: number) => string
  onPage: (page: number) => void
  onPageSize: (size: number) => void
}

export function Pager({ text, range, page, pages, pageSize, pageSizes, single, format, onPage, onPageSize }: PagerProps) {
  return (
    <div data-part="footer" className={footer}>
      <bdi data-part="range">{range}</bdi>
      {single ? null : (
        <div data-part="pager" className={pager}>
          {pageSizes.length > 1 ? (
            <Menu
              label={text.rowsPerPage(pageSize)}
              variant="ghost"
              size="sm"
              items={pageSizes.map((size) => ({
                label: format(size),
                // The check shows the number that applies. The name of the trigger tells it.
                icon: size === pageSize ? <IconCheck /> : <span />,
                onSelect: () => onPageSize(size),
              }))}
            />
          ) : null}
          <IconButton
            label={text.previousPage}
            // data-table/direction: the icon mirrors in a right-to-left layout.
            icon={<IconChevronRight className="rotate-180" />}
            disabled={page <= 1}
            disabledReason={text.firstPageReason}
            onClick={() => onPage(page - 1)}
          />
          <span className={pagerPage}>{text.page(page, pages)}</span>
          <IconButton
            label={text.nextPage}
            icon={<IconChevronRight />}
            disabled={page >= pages}
            disabledReason={text.lastPageReason}
            onClick={() => onPage(page + 1)}
          />
        </div>
      )}
    </div>
  )
}

interface LoadMoreProps {
  text: DataTableMessages
  range: string
  /** There are more rows. */
  more: boolean
  loading: boolean
  onLoad: () => void
}

export function LoadMore({ text, range, more, loading, onLoad }: LoadMoreProps) {
  return (
    <div data-part="footer" className={listFooter}>
      <bdi data-part="range">{range}</bdi>
      {more ? (
        <Button data-part="load-more" loading={loading} loadingLabel={text.loading} onClick={onLoad}>
          {text.loadMore}
        </Button>
      ) : null}
    </div>
  )
}
