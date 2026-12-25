// The link of a destination, for the Sidebar and for the Navigation rail (contracts: ir/contracts/sidebar.json and
// ir/contracts/navigation-rail.json). A destination has the same data as a destination of the Tab bar. Thus one list
// feeds the three containers. It is not a part of the public API.
import { useRender } from '@base-ui/react/use-render'
import { type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref, type RefObject, useEffect, useId, useImperativeHandle, useRef } from 'react'
import { BadgeCount, type BadgeCountProps } from '../badge'
import type { TabBarDestination, TabBarLinkState, TabBarRender } from '../tab-bar'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { opensElsewhere } from '@monorithm/react/lib/opens-elsewhere'
import { FOCUS } from '@monorithm/react/lib/row'
import { countCurrent } from './sidebar.variants'

/** The props that the Sidebar and the Navigation rail share. They are the same as the props of the Tab bar. */
export interface NavigationProps {
  /** The value of the current destination. */
  current: string
  /** Called when the user selects a different destination. The moment select comes first. */
  onSelect?: (value: string, event: MouseEvent<HTMLAnchorElement>) => void
  /**
   * Called at a press on the current destination, for example to go to the top of its content. It emits no moment. With this
   * prop, the press does not open the link. Without it, the press opens the link, for example to go back from a detail screen.
   */
  onReselect?: (value: string, event: MouseEvent<HTMLAnchorElement>) => void
  /** The text of a count in the name of a destination. The default gives "12 new", thus the name "Orders, 12 new". */
  countLabel?: (count: number) => string
  /** The largest count that shows. A larger count shows the maximum and a plus sign. The default is 99. */
  maxCount?: number
  /** The locale of the digits of a count, for example "ar-EG". The default is "en-US", the same as the text of countLabel. */
  locale?: Intl.LocalesArgument
  /**
   * The link of the router: a function that gets the props and the state of the destination, for example
   * `(props, d) => <NextLink {...props} href={d.href ?? ''} />`. It can also be an element. The props of that element then
   * replace the props of each destination, also the href.
   */
  render?: TabBarRender
}

/** The other attributes of a landmark, for example data-testid. */
export type NavigationNative = Omit<HTMLAttributes<HTMLElement>, 'children' | 'onSelect'>

const newItems = (count: number) => `${count} new`

/** The count of a destination that shows. A count of zero does not show. */
export const countOf = (d: TabBarDestination) => (d.count !== undefined && d.count > 0 ? d.count : undefined)

/** The hidden text of the link is its name when new items wait. Then assistive technology does not read the label again. */
export const hidesLabel = (d: TabBarDestination): true | undefined => countOf(d) !== undefined || Boolean(d.dot) || undefined

/** The look of a destination: a disabled destination can also be the current page. */
export const lookOf = (d: TabBarDestination, current: string): 'default' | 'current' | 'disabled' | 'disabledCurrent' =>
  d.value === current ? (d.disabled ? 'disabledCurrent' : 'current') : d.disabled ? 'disabled' : 'default'

/** The number of the new items. The name of the link tells it, thus the count itself is decorative. */
export function DestinationCount({ max = 99, locale = 'en-US', current, className, ...badge }: BadgeCountProps & { current: boolean }) {
  return <BadgeCount {...badge} decorative max={max} locale={locale} className={cx(className, current && countCurrent)} />
}

/** False for an element that the layout hides. An environment with no layout shows each element. */
export const shows = (element: HTMLElement): boolean => typeof element.checkVisibility !== 'function' || element.checkVisibility()

/** The destination that takes the focus: the one with this value, the current one, or the first one of the area. */
export function destinationFor(area: HTMLElement | null, value: string | undefined, current: string): HTMLElement | undefined {
  const links = [...(area?.querySelectorAll<HTMLElement>('[data-part="destination"]') ?? [])].filter(shows)
  return links.find((link) => link.dataset.value === value) ?? links.find((link) => link.dataset.value === current) ?? links[0]
}

/** The root of the Sidebar and of the Navigation rail. */
export function useNavigationRoot(ref: Ref<HTMLElement> | undefined, current: string): RefObject<HTMLElement | null> {
  const root = useRef<HTMLElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLElement, [])
  // sidebar/focus-stays and navigation-rail/focus-stays: a destination that becomes disabled gets a new element.
  useKeptFocus(root, (lost) => destinationFor(root.current, lost.dataset.value, current))
  // sidebar/scroll: data-fits tells that the bar has nothing to scroll. Then a scroll on it moves the page.
  useEffect(() => {
    const bar = root.current
    if (!bar || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => bar.toggleAttribute('data-fits', bar.scrollHeight <= bar.clientHeight))
    for (const element of [bar, ...bar.children]) observer.observe(element)
    return () => observer.disconnect()
  })
  return root
}

interface DestinationLinkProps extends Omit<NavigationProps, 'maxCount' | 'locale'> {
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
  const news = count !== undefined ? countLabel(count) : d.dot
  // A disabled destination has no href, thus it opens no screen. It stays a link in the focus order.
  const href = disabled ? undefined : d.href
  const roleLink = href === undefined && (render === undefined || disabled)
  const state: TabBarLinkState = { value: d.value, href, current, disabled, primary }
  return useRender<TabBarLinkState, HTMLAnchorElement>({
    defaultTagName: 'a',
    render: disabled ? undefined : (render as useRender.RenderProp<TabBarLinkState> | undefined),
    state,
    // The state gives data-value, data-current, data-disabled, and data-primary. The href is not a data attribute.
    stateAttributesMapping: { href: () => null },
    props: {
      href,
      role: roleLink ? 'link' : undefined,
      tabIndex: roleLink ? 0 : undefined,
      'data-part': 'destination',
      'aria-current': current ? 'page' : undefined,
      'aria-disabled': disabled || undefined,
      'aria-describedby': describedBy(reason),
      className: cx(className, FOCUS),
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        if (disabled) {
          event.preventDefault()
          return
        }
        if (opensElsewhere(event)) return
        if (current) {
          if (!onReselect) return
          event.preventDefault()
          onReselect(d.value, event)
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
          {/* The name starts with the label, then it tells that new items wait. An aria-label must have the same text as
              the content that shows, and "12" is not "12 new". Thus the name is a hidden text. */}
          {news ? <span className="sr-only">{`${d.label}, ${news}`}</span> : null}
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
