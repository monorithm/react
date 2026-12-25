// Load more of the Pagination (contract: ir/contracts/pagination.json): the count and a button at the end of the list.
import { Button } from '../button/button'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import type { PaginationMessages } from './pagination.messages'
import { count, more, moreLayouts } from './pagination.variants'

export interface PaginationMoreProps {
  /** The number of the items that show. */
  shown: number
  /** The number of all the items. */
  total: number
  /** Called at the press on Load more. Add the items at the end of the list (pagination/load-more). */
  onLoadMore?: () => void
  /** The items load. The button shows its activity and does not start again (pagination/load-more). */
  loading?: boolean
}

interface MoreProps extends PaginationMoreProps {
  text: PaginationMessages
  layout: keyof typeof moreLayouts
}

export function PaginationMore({ shown, total, onLoadMore, loading = false, text, layout }: MoreProps) {
  return (
    <div data-part="more" className={cx(more, moreLayouts[layout])}>
      {/* pagination/count: a polite live region. The count can get the focus only from the code (pagination/end-of-list). */}
      <span data-part="count" role="status" tabIndex={-1} className={cx(count, FOCUS)}>
        <bdi>{text.count(shown, total)}</bdi>
      </span>
      {shown >= total ? null : (
        <Button variant="outline" loading={loading} loadingLabel={text.loading} onClick={() => onLoadMore?.()}>
          {text.loadMore}
        </Button>
      )}
    </div>
  )
}
