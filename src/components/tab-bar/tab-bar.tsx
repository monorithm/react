// The Tab bar of the language (contract: ir/contracts/tab-bar.json): the primary navigation of a phone. It is a navigation
// landmark with a link for each destination, and the current destination has aria-current="page". It is not the tabs
// role. Base UI has no part for a bar of links (its Navigation menu is a menu with popups). Base UI (useRender) gives
// the render prop for the link of the router.
// The tokens and the geometry of the contract give the look (tab-bar.variants.ts, components.css).
//
// The app puts the bar at the bottom edge of the screen, for example with className="fixed inset-x-0 bottom-0", only on
// the primary screens and only in the phone layout (tab-bar/primary-screens, tab-bar/layouts).
import { type HTMLAttributes, type MouseEvent, type Ref, useImperativeHandle, useRef } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { TabBarItem, type TabBarDestinations, type TabBarRender } from './tab-bar.destination'
import { bar, row } from './tab-bar.variants'

/** The other attributes, for example data-testid, go to the landmark. */
export interface TabBarProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'onSelect'> {
  /** The name of the landmark, for example "Main" (tab-bar/name). */
  label: string
  /** Three to five destinations, in the same sequence on each screen (tab-bar/count, tab-bar/sequence). */
  destinations: TabBarDestinations
  /** The value of the current destination. On a primary screen, one destination is the current destination (tab-bar/count). */
  current: string
  /**
   * Called when the user selects a destination that is not the current destination. The moment select comes first
   * (tab-bar/moment). With an href, the link then opens the destination. To stop this, call event.preventDefault().
   */
  onSelect?: (value: string, event: MouseEvent<HTMLAnchorElement>) => void
  /**
   * Called at a press on the current destination. The destination does not change: show its first level again, at the
   * top of its content (tab-bar/reselect). This press emits no moment. With this prop, the press does not open the link.
   * Without it, the press opens the link, for example to go back from a detail screen.
   */
  onReselect?: (value: string, event: MouseEvent<HTMLAnchorElement>) => void
  /** The value of the one destination with more weight, for example "create" (tab-bar/primary-destination). */
  primary?: string
  /** The text of a count in the accessible name. The default gives "12 new", thus the name "Orders, 12 new" (tab-bar/count-name). */
  countLabel?: (count: number) => string
  /** The largest count that shows. A larger count shows the maximum and a plus sign (tab-bar/count-maximum). The default is 99. */
  maxCount?: number
  /** The locale of the digits of a count, for example "ar-EG". The default is "en-US", the same as the text of countLabel. */
  locale?: Intl.LocalesArgument
  /**
   * The link of the router, for each destination: a function, for example `(props, d) => <NextLink {...props} href={d.href ?? ''} />`.
   * It can also be an element. The props of that element then replace the props of each destination, also the href. The
   * default is an `<a>` with the href of the destination.
   */
  render?: TabBarRender
  className?: string
  ref?: Ref<HTMLElement>
}

const newItems = (count: number) => `${count} new`

export function TabBar({ label, destinations, current, onSelect, onReselect, primary, countLabel = newItems, maxCount = 99, locale = 'en-US', render, className, ref, ...native }: TabBarProps) {
  const emit = useMoment('tab-bar')
  const root = useRef<HTMLElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLElement, [])
  // tab-bar/focus-stays: a destination that becomes disabled gets a new element with the same value. For a destination
  // that is not there, the focus goes to the current destination.
  useKeptFocus(root, (lost) => {
    const links = [...(root.current?.querySelectorAll<HTMLElement>('[data-part="destination"]') ?? [])]
    return links.find((link) => link.dataset.value === lost.dataset.value) ?? links.find((link) => link.dataset.value === current) ?? links[0]
  })
  return (
    // tab-bar/role and tab-bar/name: a navigation landmark with its name.
    <nav {...native} ref={root} data-mono="tab-bar" aria-label={label} className={cx(bar, className)}>
      <ul className={row}>
        {destinations.map((d) => (
          <TabBarItem
            key={d.value}
            destination={d}
            current={d.value === current}
            primary={d.value === primary}
            countLabel={countLabel}
            maxCount={maxCount}
            locale={locale}
            render={render}
            onSelect={(value, event) => {
              // tab-bar/moment: the moment comes at the start of the change, not at the end of the motion.
              emit('select')
              onSelect?.(value, event)
            }}
            onReselect={onReselect}
          />
        ))}
      </ul>
    </nav>
  )
}
