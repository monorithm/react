// The Pagination of the language (contract: ir/contracts/pagination.json): pages from a width of 768 px, and a count with
// Load more below it (pagination/layouts). The app gives the two parts: the pages replace the items of the list, and
// Load more adds items to it.
import type { Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { PaginationMore, type PaginationMoreProps } from './pagination.more'
import { PaginationPages, type PaginationPagesProps } from './pagination.pages'

/** auto: the width of the window sets the part that shows. pages or load-more: only this part. */
export type PaginationLayout = 'auto' | 'pages' | 'load-more'

interface CommonProps {
  id?: string
  className?: string
  ref?: Ref<HTMLDivElement>
}

export type PaginationProps = CommonProps &
  (
    | ({ layout?: 'auto' } & PaginationPagesProps & PaginationMoreProps)
    | ({ layout: 'pages' } & PaginationPagesProps)
    | ({ layout: 'load-more' } & PaginationMoreProps)
  )

export function Pagination(props: PaginationProps) {
  const { id, className, ref } = props
  return (
    <div ref={ref} id={id} data-mono="pagination" className={cx('w-full', className)}>
      {props.layout === 'load-more' ? null : <PaginationPages {...pagesProps(props)} layout={props.layout === 'pages' ? 'always' : 'auto'} />}
      {props.layout === 'pages' ? null : <PaginationMore {...moreProps(props)} layout={props.layout === 'load-more' ? 'always' : 'auto'} />}
    </div>
  )
}

/** The props of each part, without the props of the other part. */
const pagesProps = ({ page, pageCount, onPageChange, href, renderLink, label, pageLabel, previousLabel, nextLabel, locale }: PaginationPagesProps): PaginationPagesProps => ({
  page,
  pageCount,
  onPageChange,
  href,
  renderLink,
  label,
  pageLabel,
  previousLabel,
  nextLabel,
  locale,
})
const moreProps = ({ shown, total, onLoadMore, loading, countText, loadMoreLabel, loadingLabel }: PaginationMoreProps): PaginationMoreProps => ({
  shown,
  total,
  onLoadMore,
  loading,
  countText,
  loadMoreLabel,
  loadingLabel,
})
