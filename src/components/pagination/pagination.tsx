// The Pagination of the language (contract: ir/contracts/pagination.json): pages from a width of 768 px, and a count with
// Load more below it (pagination/layouts). The app gives the two parts: the pages replace the items of the list, and
// Load more adds items to it.
import { type HTMLAttributes, type Ref, useImperativeHandle, useRef } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { cx } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { englishMessages, type PaginationMessages } from './pagination.messages'
import { PaginationMore, type PaginationMoreProps } from './pagination.more'
import { PaginationPages, type PaginationPagesProps } from './pagination.pages'

/** auto: the width of the window sets the part that shows. pages or load-more: only this part. */
export type PaginationLayout = 'auto' | 'pages' | 'load-more'

/** The other attributes, for example data-testid, go to the root. */
interface CommonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The texts, in the language of the app. A text that you do not give is English. */
  messages?: Partial<PaginationMessages>
  /** The locale of the numbers. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  className?: string
  ref?: Ref<HTMLDivElement>
}

export type PaginationProps = CommonProps &
  (
    | ({ layout?: 'auto' } & PaginationPagesProps & PaginationMoreProps)
    | ({ layout: 'pages' } & PaginationPagesProps)
    | ({ layout: 'load-more' } & PaginationMoreProps)
  )

/** The props of the two parts. A prop of the part that does not show has no value. */
type AllProps = CommonProps & { layout?: PaginationLayout } & PaginationPagesProps & PaginationMoreProps

export function Pagination(props: PaginationProps) {
  const {
    layout = 'auto',
    page,
    pageCount,
    onPageChange,
    href,
    render,
    label,
    shown,
    total,
    onLoadMore,
    loading,
    messages,
    locale,
    className,
    ref,
    ...native
  } = props as AllProps
  const number = new Intl.NumberFormat(locale).format
  const text = withMessages(englishMessages(number), messages)
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // pagination/focus: a disabled control of a router gets a new element. A page that is not in the window goes away.
  // pagination/end-of-list: Load more goes away. The focus then moves to the count.
  useKeptFocus(root, ({ dataset: { part = 'count' } }) => root.current?.querySelector<HTMLElement>(part === 'page' ? '[aria-current="page"]' : `[data-part="${part}"]`))
  return (
    <div {...native} ref={root} data-mono="pagination" className={cx('w-full', className)}>
      {layout === 'load-more' ? null : (
        <PaginationPages {...{ page, pageCount, onPageChange, href, render, label, text, number }} layout={layout === 'pages' ? 'always' : 'auto'} />
      )}
      {layout === 'pages' ? null : (
        <PaginationMore {...{ shown, total, onLoadMore, loading, text }} layout={layout === 'load-more' ? 'always' : 'auto'} />
      )}
    </div>
  )
}
