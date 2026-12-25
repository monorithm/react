// The Breadcrumb of the language (contract: ir/contracts/breadcrumb.json): the area and the page in the header of the
// web shell. Base UI (useRender) gives the render prop for the link of the router.
import { useRender } from '@base-ui/react/use-render'
import type { MouseEvent, ReactElement, ReactNode, Ref } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import { icon as iconClass, label as labelClass, level, levelItem, list, page, pageItem, separator } from './breadcrumb.variants'

export interface BreadcrumbItem {
  /** The name of the level or of the page, for example "Orders". */
  label: string
  /** An icon before the label. Assistive technology does not read it (breadcrumb/icon). */
  icon?: ReactNode
  /** The URL of the level. The last item is the current page: it is not a link (breadcrumb/current). */
  href?: string
  /** The link of the router, for example `<NextLink href="/orders" />`. */
  render?: ReactElement
  /** Called at the press on the level. The moment press comes first (breadcrumb/moment). */
  onClick?: (event: MouseEvent<HTMLElement>) => void
}

export interface BreadcrumbProps {
  /** The levels from the area to the page. The last item is the current page (breadcrumb/current). */
  items: readonly BreadcrumbItem[]
  /** The name of the landmark (breadcrumb/role). The default is "Breadcrumb". */
  label?: string
  id?: string
  className?: string
  ref?: Ref<HTMLElement>
}

export function Breadcrumb({ items, label = 'Breadcrumb', id, className, ref }: BreadcrumbProps) {
  return (
    <nav ref={ref} id={id} data-mono="breadcrumb" aria-label={label} className={cx('min-w-0', className)}>
      <ol className={list} role="list">
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <li key={`${index}-${item.label}`} data-part={last ? 'page' : 'level'} className={last ? pageItem : levelItem}>
              {last ? (
                <span aria-current="page" className={page}>
                  <CrumbText item={item} />
                </span>
              ) : (
                <>
                  <LevelLink item={item} />
                  <span aria-hidden="true" data-part="separator" className={separator}>
                    /
                  </span>
                </>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function CrumbText({ item }: { item: BreadcrumbItem }) {
  return (
    <>
      {item.icon ? (
        <span aria-hidden="true" data-part="icon" className={iconClass}>
          {item.icon}
        </span>
      ) : null}
      <span data-part="label" className={labelClass}>
        {item.label}
      </span>
    </>
  )
}

function LevelLink({ item }: { item: BreadcrumbItem }) {
  const emit = useMoment('breadcrumb')
  return useRender({
    defaultTagName: 'a',
    render: item.render,
    props: {
      ...(item.href === undefined ? {} : { href: item.href }),
      className: cx(level, FOCUS),
      onClick(event: MouseEvent<HTMLElement>) {
        // breadcrumb/moment: the click comes at the release, or at Enter.
        emit('press')
        item.onClick?.(event)
      },
      children: <CrumbText item={item} />,
    },
  })
}
