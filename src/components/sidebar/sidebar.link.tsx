// The link of a destination, for the Sidebar and for the Navigation rail (contracts: ir/contracts/sidebar.json and
// ir/contracts/navigation-rail.json). A destination has the same data as a destination of the Tab bar. Thus one list
// feeds the three containers. It is not a part of the public API.
import { useRender } from '@base-ui/react/use-render'
import { type KeyboardEvent, type MouseEvent, type ReactNode, useId } from 'react'
import type { TabBarDestination, TabBarLinkState, TabBarRender } from '../tab-bar'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'

/** The props that the Sidebar and the Navigation rail share. They are the same as the props of the Tab bar. */
export interface NavigationProps {
  /** The value of the current destination. */
  current: string
  /** Called when the user selects a different destination. The moment select comes first. */
  onSelect?: (value: string, event: MouseEvent<HTMLAnchorElement>) => void
  /** Called at a press on the current destination, for example to go to the top of its content. It emits no moment. */
  onReselect?: (value: string, event: MouseEvent<HTMLAnchorElement>) => void
  /** The text of a count in the name of a destination. The default gives "12 new", thus the name "Orders, 12 new". */
  countLabel?: (count: number) => string
  /** The link of the router: an element, or a function that gets the props and the state of the destination. */
  render?: TabBarRender
}

export const newItems = (count: number) => `${count} new`

/** The count of a destination that shows. A count of zero does not show. */
export const countOf = (d: TabBarDestination) => (d.count !== undefined && d.count > 0 ? d.count : undefined)

/** A click that opens the link in a different window or tab. It does not change the current destination. */
const opensElsewhere = (event: MouseEvent<HTMLAnchorElement>) =>
  event.currentTarget.hasAttribute('href') && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

interface DestinationLinkProps extends NavigationProps {
  destination: TabBarDestination
  /** The id of the contract: the source of the moment select. */
  source: 'sidebar' | 'navigation-rail'
  primary?: boolean
  className: string
  children: ReactNode
}

export function DestinationLink({ destination: d, source, current: value, onSelect, onReselect, countLabel = newItems, render, primary = false, className, children }: DestinationLinkProps) {
  const emit = useMoment(source)
  const reasonId = useId()
  const current = d.value === value
  const disabled = d.disabled === true
  const reason = disabled && d.disabledReason ? reasonId : undefined
  const count = countOf(d)
  // The name starts with the label, then it tells that new items wait.
  const badge = count !== undefined ? countLabel(count) : d.dot
  // A disabled destination has no href, thus it opens no screen. It stays a link in the focus order.
  const href = disabled ? undefined : d.href
  const roleLink = href === undefined && (render === undefined || disabled)
  const state: TabBarLinkState = { value: d.value, href, current, disabled, primary }
  return useRender<TabBarLinkState, HTMLAnchorElement>({
    defaultTagName: 'a',
    render: disabled ? undefined : (render as useRender.RenderProp<TabBarLinkState> | undefined),
    state,
    stateAttributesMapping: { value: () => null, href: () => null },
    props: {
      href,
      role: roleLink ? 'link' : undefined,
      tabIndex: roleLink ? 0 : undefined,
      'data-part': 'destination',
      'aria-current': current ? 'page' : undefined,
      'aria-disabled': disabled || undefined,
      'aria-label': badge ? `${d.label}, ${badge}` : undefined,
      'aria-describedby': describedBy(reason),
      className: cx(className, FOCUS),
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        if (disabled) {
          event.preventDefault()
          return
        }
        if (opensElsewhere(event)) return
        if (current) {
          event.preventDefault()
          onReselect?.(d.value, event)
          return
        }
        // The moment comes at the start of the change.
        emit('select')
        onSelect?.(d.value, event)
      },
      onKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
        // Enter opens the focused destination. A link with an href does this itself.
        if (event.key === 'Enter' && !event.currentTarget.hasAttribute('href')) {
          event.preventDefault()
          event.currentTarget.click()
        }
      },
      children: (
        <>
          {children}
          {reason ? (
            <span id={reason} hidden>
              {d.disabledReason}
            </span>
          ) : null}
        </>
      ),
    },
  })
}
