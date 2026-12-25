// The Sidebar of the language (contract: ir/contracts/sidebar.json): the primary navigation of the web shell. It is a
// navigation landmark with a list of links for each group.
import { type ReactNode, type Ref, useId } from 'react'
import type { TabBarDestination } from '../tab-bar'
import { cx } from '@monorithm/react/lib/cx'
import { countOf, DestinationCount, DestinationLink, hidesLabel, lookOf, type NavigationNative, type NavigationProps, useNavigationRoot } from './sidebar.link'
import { bar, destination, destinations, dots, groupLabel, icon, label as labelClass, labelCurrent, list, mirrored } from './sidebar.variants'

/** A destination: the same data as a destination of the Tab bar. */
export type SidebarDestination = TabBarDestination

export interface SidebarGroup {
  /** The name of the group, in one word, for example "Sell" (sidebar/groups). */
  label?: string
  destinations: readonly SidebarDestination[]
}

/** The other attributes, for example data-testid, go to the landmark. */
export interface SidebarProps extends NavigationProps, NavigationNative {
  /** The name of the landmark, for example "Main" (sidebar/role). */
  label: string
  groups: readonly SidebarGroup[]
  /** Content below the groups, for example a link to the help. */
  footer?: ReactNode
  className?: string
  ref?: Ref<HTMLElement>
}

export function Sidebar({ label, groups, footer, className, ref, current, onSelect, onReselect, countLabel, maxCount, locale, render, ...native }: SidebarProps) {
  const navigation = { current, onSelect, onReselect, countLabel, render }
  const base = useId()
  const root = useNavigationRoot(ref, current)
  return (
    <nav {...native} ref={root} data-mono="sidebar" aria-label={label} className={cx(bar, className)}>
      {groups.map((group, index) => {
        const labelId = `${base}-group-${index}`
        return (
          // Two groups can have the same label. A destination is in one group only.
          <div key={group.destinations[0]?.value ?? labelId} data-part="group">
            {group.label ? (
              <div id={labelId} data-part="group-label" className={groupLabel}>
                {group.label}
              </div>
            ) : null}
            {/* sidebar/role: the label of the group is the name of the list. Safari needs the list role with no bullets. */}
            <ul role="list" aria-labelledby={group.label ? labelId : undefined} className={list}>
              {group.destinations.map((d) => {
                const isCurrent = d.value === current
                const count = countOf(d)
                return (
                  <li key={d.value}>
                    <DestinationLink {...navigation} source="sidebar" destination={d} className={cx(destination, destinations[lookOf(d, current)])}>
                      <span aria-hidden="true" data-part="icon" className={cx(icon, d.mirror && mirrored)}>
                        {d.icon}
                      </span>
                      <span aria-hidden={hidesLabel(d)} data-part="label" className={cx(labelClass, isCurrent && labelCurrent)}>
                        {d.label}
                      </span>
                      {count !== undefined ? <DestinationCount current={isCurrent} value={count} max={maxCount} locale={locale} /> : d.dot ? <span aria-hidden="true" data-part="dot" className={dots[isCurrent ? 'current' : 'default']} /> : null}
                    </DestinationLink>
                  </li>
                )
              })}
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
