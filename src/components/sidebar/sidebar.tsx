// The Sidebar of the language (contract: ir/contracts/sidebar.json): the primary navigation of the web shell. It is a
// navigation landmark with a list of links for each group.
import { type ReactNode, type Ref, useId } from 'react'
import { BadgeCount } from '../badge'
import type { TabBarDestination } from '../tab-bar'
import { cx } from '@monorithm/react/lib/cx'
import { countOf, DestinationLink, type NavigationProps } from './sidebar.link'
import { bar, destination, destinations, dot, groupLabel, icon, label as labelClass, labelCurrent, list, mirrored } from './sidebar.variants'

/** A destination: the same data as a destination of the Tab bar. */
export type SidebarDestination = TabBarDestination

export interface SidebarGroup {
  /** The name of the group, in one word, for example "Sell" (sidebar/groups). */
  label?: string
  destinations: readonly SidebarDestination[]
}

export interface SidebarProps extends NavigationProps {
  /** The name of the landmark, for example "Main" (sidebar/role). */
  label: string
  groups: readonly SidebarGroup[]
  /** The largest count that shows. A larger count shows the maximum and a plus sign. The default is 99. */
  maxCount?: number
  /** Content below the groups, for example a link to the help. */
  footer?: ReactNode
  id?: string
  className?: string
  ref?: Ref<HTMLElement>
}

export function Sidebar({ label, groups, maxCount = 99, footer, id, className, ref, ...navigation }: SidebarProps) {
  const base = useId()
  return (
    <nav ref={ref} id={id} data-mono="sidebar" aria-label={label} className={cx(bar, className)}>
      {groups.map((group, index) => {
        const labelId = `${base}-group-${index}`
        return (
          <div key={group.label ?? index} data-part="group">
            {group.label ? (
              <div id={labelId} data-part="group-label" className={groupLabel}>
                {group.label}
              </div>
            ) : null}
            {/* sidebar/role: the label of the group is the name of the list. Safari needs the list role with no bullets. */}
            <ul role="list" aria-labelledby={group.label ? labelId : undefined} className={list}>
              {group.destinations.map((d) => (
                <li key={d.value}>
                  <SidebarItem destination={d} maxCount={maxCount} navigation={navigation} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      {footer ? (
        <div data-part="footer" className="mt-auto">
          {footer}
        </div>
      ) : null}
    </nav>
  )
}

function SidebarItem({ destination: d, maxCount, navigation }: { destination: SidebarDestination; maxCount: number; navigation: NavigationProps }) {
  const current = d.value === navigation.current
  const count = countOf(d)
  return (
    <DestinationLink {...navigation} source="sidebar" destination={d} className={cx(destination, destinations[d.disabled ? 'disabled' : current ? 'current' : 'default'])}>
      <span aria-hidden="true" data-part="icon" className={cx(icon, d.mirror && mirrored)}>
        {d.icon}
      </span>
      <span data-part="label" className={cx(labelClass, current && labelCurrent)}>
        {d.label}
      </span>
      {/* sidebar/count: the name of the link tells the count. Thus the count itself is decorative. */}
      {count !== undefined ? <BadgeCount decorative value={count} max={maxCount} /> : d.dot ? <span aria-hidden="true" data-part="dot" className={dot} /> : null}
    </DestinationLink>
  )
}
