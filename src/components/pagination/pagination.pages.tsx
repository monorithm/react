// The pages of the Pagination (contract: ir/contracts/pagination.json). Each page is a link when the app gives its URL,
// or a button. Base UI (useRender) gives the render prop for the link of the router.
import { useRender } from '@base-ui/react/use-render'
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevronRight } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import { arrow, arrowBack, control, controls, gap, pages, pagesLayouts, row } from './pagination.variants'
import { pageWindow } from './pagination.window'

export interface PaginationPagesProps {
  /** The current page. The first page is 1. */
  page: number
  pageCount: number
  /** Called when the user selects a different page. The moment select comes first (pagination/moment). */
  onPageChange?: (page: number, event: MouseEvent<HTMLElement>) => void
  /** The URL of a page. With it, the pages are links (pagination/url). */
  href?: (page: number) => string
  /** The link of the router for a page, for example `(page) => <NextLink href={...} />`. */
  renderLink?: (page: number) => ReactElement
  /** The name of the landmark (pagination/role). The default is "Pagination". */
  label?: string
  /** The name of a page for assistive technology. The default gives "Page 3". */
  pageLabel?: (page: number) => string
  previousLabel?: string
  nextLabel?: string
  /** The locale of the numbers. The default is the locale of the runtime. */
  locale?: string
}

const englishPage = (page: number) => `Page ${page}`

export function PaginationPages({
  page,
  pageCount,
  onPageChange,
  href,
  renderLink,
  label = 'Pagination',
  pageLabel = englishPage,
  previousLabel = 'Previous page',
  nextLabel = 'Next page',
  locale,
  layout,
}: PaginationPagesProps & { layout: keyof typeof pagesLayouts }) {
  const emit = useMoment('pagination')
  const numbers = new Intl.NumberFormat(locale)
  // pagination/one-page
  if (pageCount <= 1) return null
  const select = (target: number, event: MouseEvent<HTMLElement>) => {
    // pagination/moment: a link that opens in a different tab does not change this page.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    emit('select')
    onPageChange?.(target, event)
  }
  const link = { href, renderLink, onSelect: select }
  return (
    <nav aria-label={label} data-part="pages" className={cx(pages, pagesLayouts[layout])}>
      <ul role="list" className={row}>
        <li>
          <PageControl {...link} part="previous" target={page - 1} name={previousLabel} state={page <= 1 ? 'disabled' : 'default'}>
            <span className={cx(arrow, arrowBack)}>
              <IconChevronRight />
            </span>
          </PageControl>
        </li>
        {pageWindow(page, pageCount).map((slot, index) =>
          slot === 'gap' ? (
            <li key={`gap-${index}`} aria-hidden="true" data-part="gap" className={gap}>
              {'\u2026'}
            </li>
          ) : (
            <li key={slot}>
              <PageControl {...link} part="page" target={slot} name={pageLabel(slot)} state={slot === page ? 'current' : 'default'}>
                {numbers.format(slot)}
              </PageControl>
            </li>
          ),
        )}
        <li>
          <PageControl {...link} part="next" target={page + 1} name={nextLabel} state={page >= pageCount ? 'disabled' : 'default'}>
            <span className={arrow}>
              <IconChevronRight />
            </span>
          </PageControl>
        </li>
      </ul>
    </nav>
  )
}

interface PageControlProps extends Pick<PaginationPagesProps, 'href' | 'renderLink'> {
  part: 'previous' | 'page' | 'next'
  target: number
  name: string
  state: keyof typeof controls
  onSelect: (page: number, event: MouseEvent<HTMLElement>) => void
  children: ReactNode
}

function PageControl({ part, target, name, state, href, renderLink, onSelect, children }: PageControlProps) {
  const isLink = href !== undefined || renderLink !== undefined
  // pagination/ends: a disabled link has no URL. It keeps the link role and its focus stop.
  const disabled = state === 'disabled'
  const bare = isLink && disabled
  return useRender({
    defaultTagName: isLink ? 'a' : 'button',
    render: disabled ? undefined : renderLink?.(target),
    props: {
      ...(isLink ? {} : { type: 'button' }),
      ...(href && !disabled ? { href: href(target) } : {}),
      ...(bare ? { role: 'link', tabIndex: 0 } : {}),
      'data-part': part,
      'aria-label': name,
      'aria-current': state === 'current' ? 'page' : undefined,
      'aria-disabled': disabled || undefined,
      className: cx(control, controls[state], FOCUS),
      onClick(event: MouseEvent<HTMLElement>) {
        // pagination/moment: the current page and a disabled control do not change the page.
        if (state !== 'default') {
          event.preventDefault()
          return
        }
        onSelect(target, event)
      },
      children,
    },
  })
}
