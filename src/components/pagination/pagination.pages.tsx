// The pages of the Pagination (contract: ir/contracts/pagination.json). Each page is a link when the app gives its URL,
// or a button. Base UI (useRender) gives the render prop for the link of the router.
import { useRender } from '@base-ui/react/use-render'
import { type MouseEvent, type ReactElement, type ReactNode, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevronRight } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { opensElsewhere } from '@monorithm/react/lib/opens-elsewhere'
import { FOCUS } from '@monorithm/react/lib/row'
import { Tooltip } from '../tooltip/tooltip'
import type { PaginationMessages } from './pagination.messages'
import { arrow, arrowBack, colors, control, controls, gap, pages, pagesLayouts, row } from './pagination.variants'
import { pageWindow } from './pagination.window'

export interface PaginationPagesProps {
  /** The current page. The first page is 1. When a list becomes shorter, the last page replaces a page that is not there. */
  page: number
  /** The number of the pages. While the app does not know it, give NaN: the last number then stays (pagination/one-page). */
  pageCount: number
  /** Called when the user selects a different page. The moment select comes first (pagination/moment). */
  onPageChange?: (page: number, event: MouseEvent<HTMLElement>) => void
  /** The URL of a page. With it, the pages are links (pagination/url). */
  href?: (page: number) => string
  /** The link of the router for a page, for example `(page) => <NextLink href={...} />`. */
  render?: (page: number) => ReactElement
  /** The name of the landmark (pagination/role). The default is "Pagination". */
  label?: string
}

interface PagesProps extends PaginationPagesProps {
  text: PaginationMessages
  /** A number in the format of the locale. */
  number: (value: number) => string
  layout: keyof typeof pagesLayouts
}

export function PaginationPages({ page: pageProp, pageCount: countProp, onPageChange, href, render, label = 'Pagination', text, number, layout }: PagesProps) {
  const emit = useMoment('pagination')
  // pagination/one-page: the number of the pages can be NaN while a list loads. The last number stays, and thus also the focus.
  const [known, setKnown] = useState(countProp)
  const pageCount = Number.isNaN(countProp) ? known : countProp
  if (!Object.is(pageCount, known)) setKnown(pageCount)
  if (!(pageCount > 1)) return null
  // pagination/current: a filter can make the list shorter than the page of the app. Then the last page is the current page.
  // A page from an address can have a value that is not a number. Then the first page is the current page.
  const page = Math.min(Math.max(Math.trunc(pageProp) || 1, 1), pageCount)
  const select = (target: number, event: MouseEvent<HTMLElement>) => {
    emit('select')
    onPageChange?.(target, event)
  }
  const link = { href, render, onSelect: select }
  return (
    <nav aria-label={label} data-part="pages" className={cx(pages, pagesLayouts[layout])}>
      <ul role="list" className={row}>
        <li>
          <PageControl {...link} part="previous" target={page - 1} name={text.previousPage} state={page <= 1 ? 'disabled' : 'default'}>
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
              <PageControl {...link} part="page" target={slot} name={text.page(slot)} state={slot === page ? 'current' : 'default'}>
                {number(slot)}
              </PageControl>
            </li>
          ),
        )}
        <li>
          <PageControl {...link} part="next" target={page + 1} name={text.nextPage} state={page >= pageCount ? 'disabled' : 'default'}>
            <span className={arrow}>
              <IconChevronRight />
            </span>
          </PageControl>
        </li>
      </ul>
    </nav>
  )
}

interface PageControlProps extends Pick<PaginationPagesProps, 'href' | 'render'> {
  part: 'previous' | 'page' | 'next'
  target: number
  name: string
  state: keyof typeof controls
  onSelect: (page: number, event: MouseEvent<HTMLElement>) => void
  children: ReactNode
}

function PageControl({ part, target, name, state, href, render, onSelect, children }: PageControlProps) {
  const isLink = href !== undefined || render !== undefined
  // pagination/ends: a disabled link has no URL. It keeps the link role and its focus stop.
  const disabled = state === 'disabled'
  const bare = isLink && disabled
  const element = useRender({
    defaultTagName: isLink ? 'a' : 'button',
    render: disabled ? undefined : render?.(target),
    props: {
      // Safari goes past a native button that has no tabindex.
      ...(isLink ? {} : { type: 'button', tabIndex: 0 }),
      ...(href && !disabled ? { href: href(target) } : {}),
      ...(bare ? { role: 'link', tabIndex: 0 } : {}),
      'data-part': part,
      'aria-label': name,
      'aria-current': state === 'current' ? 'page' : undefined,
      'aria-disabled': disabled || undefined,
      className: cx(control, controls[state], colors[part !== 'page' ? 'arrow' : state === 'current' ? 'current' : 'page'], FOCUS),
      onClick(event: MouseEvent<HTMLElement>) {
        if (opensElsewhere(event)) return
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
  // An arrow has only an icon, thus a tip shows its name.
  return part === 'page' ? element : <Tooltip label={name}>{element}</Tooltip>
}
