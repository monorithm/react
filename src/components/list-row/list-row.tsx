// The List row of the language (contract: ir/contracts/list-row.json): one item that opens something. With a URL or the
// link of a router, the row is a link. If not, it is a button, and it can be the trigger of a popover or a sheet. Base UI gives the disabled button and the render prop. The list of the rows is in list-row.list.tsx.
import { Button as Base } from '@base-ui/react/button'
import { useRender } from '@base-ui/react/use-render'
import { type AnchorHTMLAttributes, type HTMLAttributes, type MouseEvent, type ReactElement, type ReactNode, type Ref, useId, useRef } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevronRight } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { useRowFocus } from './list-row.focus'
import { chevron as chevronClass, content, end, type ListRowVariant, row, rows, rowStates, start as startClass, text as textClass, textCode, texts, title as titleClass, value as valueClass } from './list-row.variants'

/**
 * The other attributes and handlers go to the row. Thus the row can be the trigger of an overlay. A row with a URL can have
 * the attributes of a link, for example `download` or `target`.
 */
export interface ListRowProps extends Omit<AnchorHTMLAttributes<HTMLElement>, 'children' | 'title' | 'type' | 'onClick'> {
  /** An avatar, an image, or an icon at the start side. Assistive technology does not read it (list-row/name). */
  start?: ReactNode
  /** The name of the item, for example "Sam Rivera". */
  title: ReactNode
  /** The second line, for example "2 items". */
  text?: ReactNode
  /** The second line is an identifier, for example "#1048": it has the code font (list-row/code). */
  code?: boolean
  /** The most important value at the end side, for example the total. It stays on one line (list-row/long). */
  value?: ReactNode
  /** The status below the value: a Badge (list-row/layout). */
  badge?: ReactNode
  /** The sign that the row opens something. The default is true for the outline variant (list-row/outline). */
  chevron?: boolean
  /** plain: a row of a list (the default). outline: one row that stands alone. */
  variant?: ListRowVariant
  /** The URL of the page. With it, the row is a link (list-row/role). */
  href?: string
  /** The link of the router, for example `<NextLink href="/orders/1048" />`. The row is then a link. */
  render?: ReactElement
  /** Called at the press. The moment press comes first (list-row/moment). */
  onClick?: (event: MouseEvent<HTMLElement>) => void
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology (list-row/disabled). Also show it on the screen. */
  disabledReason?: string
  className?: string
  ref?: Ref<HTMLElement>
}

export function ListRow({
  start,
  title,
  text,
  code = false,
  value,
  badge,
  variant = 'plain',
  chevron = variant === 'outline',
  href,
  render,
  onClick,
  disabled = false,
  disabledReason,
  className,
  ref,
  'aria-describedby': describedByProp,
  ...native
}: ListRowProps) {
  const emit = useMoment('list-row')
  const reasonId = useId()
  const own = useRef<HTMLElement>(null)
  // list-row/disabled: a disabled link does not use the link of the router. The new element keeps the focus.
  const control = useControlRef(own, ref)
  const keepFocus = useRowFocus(own)
  const reason = disabled && disabledReason ? reasonId : undefined
  const props = {
    ...native,
    ref: control,
    'data-mono': 'list-row',
    'data-part': 'row',
    'data-variant': variant,
    'aria-describedby': describedBy(describedByProp, reason),
    className: cx(row, rows[variant], rowStates[disabled ? 'disabled' : 'default'], className),
    onClick(event: MouseEvent<HTMLElement>) {
      keepFocus(event)
      // list-row/moment: the click comes at the release, or at Enter.
      emit('press')
      onClick?.(event)
    },
    // list-row/name: assistive technology reads the parts with a space between two of them.
    children: (
      <>
        {isEmpty(start) ? null : (
          <span aria-hidden="true" data-part="start" className={startClass}>
            {start}
          </span>
        )}
        <span className={content}>
          <span className={texts}>
            {/* list-row/direction: bdi keeps the direction of the script. */}
            <bdi data-part="title" className={titleClass}>
              {title}
            </bdi>{' '}
            {isEmpty(text) ? null : (
              <bdi data-part="text" className={cx(textClass, code && textCode)}>
                {text}
              </bdi>
            )}
          </span>{' '}
          {isEmpty(value) && isEmpty(badge) ? null : (
            <span data-part="end" className={end}>
              {isEmpty(value) ? null : (
                <bdi data-part="value" className={valueClass}>
                  {value}
                </bdi>
              )}{' '}
              {badge}
            </span>
          )}
        </span>
        {chevron ? <IconChevronRight data-part="chevron" className={chevronClass} /> : null}
        {reason ? (
          <span id={reason} hidden>
            {disabledReason}
          </span>
        ) : null}
      </>
    ),
  }
  if (href !== undefined || render !== undefined) return <RowLink {...{ props, href, render, disabled }} />
  // Base UI stops the press of a disabled button, and the button keeps the focus.
  return <Base {...props} type="button" disabled={disabled} focusableWhenDisabled />
}

/** The handlers of a press. A disabled row does not call them, thus it opens no overlay. */
const PRESS = ['onClick', 'onPointerDown', 'onMouseDown', 'onKeyDown', 'onKeyUp'] as const

interface RowLinkProps extends Pick<ListRowProps, 'href' | 'render' | 'disabled'> {
  props: HTMLAttributes<HTMLElement> & { ref: Ref<HTMLElement> }
}

function RowLink({ props, href, render, disabled }: RowLinkProps) {
  return useRender({
    defaultTagName: 'a',
    render: disabled ? undefined : render,
    // list-row/disabled: a disabled link has no URL. It keeps the link role and its focus stop.
    props: disabled
      ? { ...props, ...Object.fromEntries(PRESS.map((name) => [name, undefined])), role: 'link', tabIndex: 0, 'aria-disabled': true }
      : { ...props, ...(href === undefined ? {} : { href }) },
  })
}
