// The Navigation rail of the language (contract: ir/contracts/navigation-rail.json): the primary navigation in a window of
// 768 to 1023 px. It has the same destinations as the Tab bar, and the same link as the Sidebar (sidebar.link.tsx).
import type { Ref } from 'react'
import { BadgeCount } from '../badge'
import { countOf, DestinationLink, type NavigationProps } from '../sidebar/sidebar.link'
import type { TabBarDestination } from '../tab-bar'
import { cx } from '@monorithm/react/lib/cx'
import { bar, count as countClass, destination, destinations, dot, glyph, label as labelClass, labelLayer, list, mark, marks, mirrored } from './navigation-rail.variants'

/** A destination: the same data as a destination of the Tab bar (navigation-rail/sequence). */
export type NavigationRailDestination = TabBarDestination

export interface NavigationRailProps extends NavigationProps {
  /** The name of the landmark, for example "Main" (navigation-rail/role). */
  label: string
  destinations: readonly NavigationRailDestination[]
  /** The value of the one destination with more weight, for example "create" (navigation-rail/primary). */
  primary?: string
  /** The largest count that shows. A larger count shows the maximum and a plus sign. The default is 99. */
  maxCount?: number
  id?: string
  className?: string
  ref?: Ref<HTMLElement>
}

export function NavigationRail({ label, destinations: items, primary, maxCount = 99, id, className, ref, ...navigation }: NavigationRailProps) {
  return (
    <nav ref={ref} id={id} data-mono="navigation-rail" aria-label={label} className={cx(bar, className)}>
      <ul role="list" className={list}>
        {items.map((d) => {
          const state = d.disabled ? 'disabled' : d.value === navigation.current ? 'current' : 'default'
          const count = countOf(d)
          const weight = d.value === primary
          return (
            <li key={d.value}>
              <DestinationLink {...navigation} source="navigation-rail" destination={d} primary={weight} className={cx(destination, destinations[state])}>
                <span aria-hidden="true" data-part="mark" className={cx(mark, marks[weight ? 'primary' : state])}>
                  <span data-part="icon" className={cx(glyph, d.mirror && mirrored)}>
                    {d.icon}
                  </span>
                  {/* navigation-rail/count: the name of the link tells the count. Thus the count itself is decorative. */}
                  {count !== undefined ? (
                    <span data-part="count" className={countClass}>
                      <BadgeCount decorative value={count} max={maxCount} />
                    </span>
                  ) : d.dot ? (
                    <span data-part="dot" className={dot} />
                  ) : null}
                </span>
                <span data-part="label" className={labelClass}>
                  <span className={cx(labelLayer, state === 'current' && 'font-mono-strong')}>{d.label}</span>
                  <span aria-hidden="true" className={cx(labelLayer, 'invisible font-mono-strong')}>
                    {d.label}
                  </span>
                </span>
              </DestinationLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
