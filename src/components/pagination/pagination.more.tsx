// Load more of the Pagination (contract: ir/contracts/pagination.json): the count and a button at the end of the list.
import { useEffect, useRef } from 'react'
import { Button } from '../button/button'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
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
  /** The text of the count. The default gives "20 of 86". Add the name of the items, for example "20 of 86 orders". */
  countText?: (shown: number, total: number) => string
  loadMoreLabel?: string
  loadingLabel?: string
}

const englishCount = (shown: number, total: number) => `${shown} of ${total}`

export function PaginationMore({
  shown,
  total,
  onLoadMore,
  loading = false,
  countText = englishCount,
  loadMoreLabel = 'Load more',
  loadingLabel = 'Loading',
  layout,
}: PaginationMoreProps & { layout: keyof typeof moreLayouts }) {
  const complete = shown >= total
  const text = useRef<HTMLSpanElement>(null)
  const focused = useRef(false)
  // pagination/end-of-list: the button goes away. If it had the focus, the focus moves to the count.
  useEffect(() => {
    if (complete && focused.current) text.current?.focus()
    focused.current = false
  }, [complete])
  return (
    <div data-part="more" className={cx(more, moreLayouts[layout])}>
      {/* pagination/count: a polite live region. The count can get the focus only from the code. */}
      <span ref={text} data-part="count" role="status" tabIndex={-1} className={cx(count, FOCUS)}>
        <bdi>{countText(shown, total)}</bdi>
      </span>
      {complete ? null : (
        <Button
          variant="outline"
          loading={loading}
          loadingLabel={loadingLabel}
          onFocus={() => {
            focused.current = true
          }}
          onBlur={() => {
            focused.current = false
          }}
          onClick={() => onLoadMore?.()}
        >
          {loadMoreLabel}
        </Button>
      )}
    </div>
  )
}
