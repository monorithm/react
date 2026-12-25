// The Navigation rail of the language (contract: ir/contracts/navigation-rail.json): the primary navigation in a window of
// 768 to 1023 px. It has the same destinations as the Tab bar, and the same link as the Sidebar (sidebar.link.tsx).
import type { Ref } from 'react'
import { countOf, DestinationCount, DestinationLink, hidesLabel, type NavigationNative, type NavigationProps, useNavigationRoot } from '../sidebar/sidebar.link'
import type { TabBarDestination } from '../tab-bar'
import { cx } from '@monorithm/react/lib/cx'
import { bar, countBadge, countPlace, destination, destinations, dot, glyph, label as labelClass, labelLayer, list, mark, marks, mirrored } from './navigation-rail.variants'

/** A destination: the same data as a destination of the Tab bar (navigation-rail/sequence). */
export type NavigationRailDestination = TabBarDestination

/** The other attributes, for example data-testid, go to the landmark. */
export interface NavigationRailProps extends NavigationProps, NavigationNative {
  /** The name of the landmark, for example "Main" (navigation-rail/role). */
  label: string
  destinations: readonly NavigationRailDestination[]
  /** The value of the one destination with more weight, for example "create" (navigation-rail/primary). */
  primary?: string
  className?: string
  ref?: Ref<HTMLElement>
}

export function NavigationRail({ label, destinations: items, primary, className, ref, current, onSelect, onReselect, countLabel, maxCount, locale, render, ...native }: NavigationRailProps) {
  const navigation = { current, onSelect, onReselect, countLabel, render }
  const root = useNavigationRoot(ref, current)
  return (
    <nav {...native} ref={root} data-mono="navigation-rail" aria-label={label} className={cx(bar, className)}>
      <ul role="list" className={list}>
        {items.map((d) => {
          const state = d.disabled ? 'disabled' : d.value === current ? 'current' : 'default'
          const count = countOf(d)
          const weight = d.value === primary
          return (
            <li key={d.value}>
              <DestinationLink {...navigation} source="navigation-rail" destination={d} primary={weight} className={cx(destination, destinations[state])}>
                <span aria-hidden="true" data-part="mark" className={cx(mark, marks[weight ? 'primary' : state])}>
                  <span data-part="icon" className={cx(glyph, d.mirror && mirrored)}>
                    {d.icon}
                  </span>
                  {count !== undefined ? (
                    <span className={countPlace}>
                      <DestinationCount data-part="count" value={count} max={maxCount} locale={locale} className={countBadge} />
                    </span>
                  ) : d.dot ? (
                    <span data-part="dot" className={dot} />
                  ) : null}
                </span>
                <span aria-hidden={hidesLabel(d)} data-part="label" className={labelClass}>
                  <span className={cx(labelLayer, d.value === current && 'font-mono-strong')}>{d.label}</span>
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
