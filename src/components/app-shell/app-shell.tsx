// The App shell of the language (contract: ir/contracts/app-shell.json): the app bar, the primary navigation, and the
// content. One list of destinations feeds the Sidebar, the Navigation rail, and the Tab bar. The three are in the HTML,
// and CSS shows one of them. A container with display: none is not in the accessibility tree (app-shell/role).
import { createContext, type MouseEvent, type ReactNode, type Ref, use, useEffect, useId, useMemo, useRef, useState } from 'react'
import { IconButton } from '../icon-button'
import { NavigationRail } from '../navigation-rail'
import { Sidebar } from '../sidebar'
import type { NavigationProps } from '../sidebar/sidebar.link'
import { TabBar, type TabBarDestination, type TabBarDestinations } from '../tab-bar'
import { IconSidebar } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { body, contents, headers, main, mainBottoms, rails, scrollPadding, shell, sidebars, skip, tabBar, toggle, tops } from './app-shell.variants'

/** A destination: the same data as a destination of the Tab bar. */
export type AppShellDestination = TabBarDestination & {
  /**
   * With `false`, the destination shows only in the sidebar and in the rail. Then give it a link on one of the screens of
   * the tab bar (app-shell/tab-bar-list).
   */
  tabBar?: boolean
}

export interface AppShellGroup {
  /** The name of the group, in one word, for example "Sell". Only the sidebar shows it. */
  label?: string
  destinations: readonly AppShellDestination[]
}

export interface AppShellProps extends NavigationProps {
  /** The name of the navigation landmark, for example "Main" (app-shell/role). */
  label: string
  /**
   * The destinations of the three containers, in groups (app-shell/destinations). The tab bar shows the destinations that
   * do not have `tabBar: false`, and not more than five.
   */
  groups: readonly AppShellGroup[]
  /** The value of the one destination with more weight in the rail and in the tab bar, for example "create". */
  primary?: string
  /** The app bar. Put an AppShellToggle in its start. */
  header?: ReactNode
  /** The app bar of the phone layout. Below 768 px, it replaces the header. */
  phoneHeader?: ReactNode
  /** The screen is a detail screen: the phone layout shows no tab bar. Give a phoneHeader with Back (app-shell/detail). */
  detail?: boolean
  /** The rail replaces the sidebar, also from 1024 px (app-shell/collapse). */
  collapsed?: boolean
  defaultCollapsed?: boolean
  /** Called when the user presses the toggle, for example to keep the choice. */
  onCollapsedChange?: (collapsed: boolean) => void
  /** `contained` gives the content a maximum width and the page margin. `full` gives it the full space (app-shell/content). */
  width?: 'contained' | 'full'
  /** The text of the link that goes to the content (app-shell/skip). The default is "Skip to content". */
  skipLabel?: string
  /** Content below the groups of the sidebar. */
  sidebarFooter?: ReactNode
  /** The content of the screen. */
  children: ReactNode
  id?: string
  className?: string
  ref?: Ref<HTMLDivElement>
}

interface ShellState {
  collapsed: boolean
  setCollapsed: (collapsed: boolean) => void
  navigationId: string
}

const ShellContext = createContext<ShellState | null>(null)

export function AppShell({
  label,
  groups,
  primary,
  header,
  phoneHeader,
  detail = false,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  width = 'contained',
  skipLabel = 'Skip to content',
  sidebarFooter,
  children,
  id,
  className,
  ref,
  ...navigation
}: AppShellProps) {
  const base = useId()
  const contentId = `${base}-content`
  const navigationId = `${base}-navigation`
  const content = useRef<HTMLElement>(null)
  const [own, setOwn] = useState(defaultCollapsed)
  const collapsed = collapsedProp ?? own
  const layout = collapsed ? 'collapsed' : 'expanded'

  const destinations = groups.flatMap((group) => group.destinations)
  const inTabBar = destinations.filter((d) => d.tabBar !== false).slice(0, 5)

  const state = useMemo<ShellState>(
    () => ({
      collapsed,
      setCollapsed(next) {
        setOwn(next)
        onCollapsedChange?.(next)
      },
      navigationId,
    }),
    [collapsed, onCollapsedChange, navigationId],
  )

  useScrollPadding(content)

  return (
    <ShellContext value={state}>
      <div ref={ref} id={id} data-mono="app-shell" data-collapsed={collapsed || undefined} className={cx(shell, tops[header ? 'header' : 'none'], className)}>
        <a
          href={`#${contentId}`}
          data-part="skip"
          className={skip}
          onClick={(event: MouseEvent) => {
            // The address does not change. Thus a router that uses the hash does not open a different screen.
            event.preventDefault()
            content.current?.focus()
          }}
        >
          {skipLabel}
        </a>
        {header ? (
          <div data-part="header" className={headers[phoneHeader ? 'wide' : 'all']}>
            {header}
          </div>
        ) : null}
        {phoneHeader ? (
          <div data-part="phone-header" className={headers.phone}>
            {phoneHeader}
          </div>
        ) : null}
        <div className={body}>
          {/* The toggle controls this element: it is always there, also when the sidebar does not show. */}
          <div id={navigationId} className="contents">
            <div data-part="sidebar" className={sidebars[layout]}>
              <Sidebar {...navigation} label={label} groups={groups} footer={sidebarFooter} />
            </div>
            <div data-part="rail" className={rails[layout]}>
              <NavigationRail {...navigation} label={label} destinations={destinations} primary={primary} />
            </div>
          </div>
          <main ref={content} id={contentId} tabIndex={-1} data-part="content" className={cx(main, mainBottoms[detail ? 'detail' : 'primary'])}>
            <div className={contents[width]}>{children}</div>
          </main>
        </div>
        {detail ? null : (
          <div data-part="tab-bar" className={tabBar}>
            {/* app-shell/tab-bar-list: the types cannot count the destinations of the groups. */}
            <TabBar {...navigation} label={label} destinations={inTabBar as unknown as TabBarDestinations} primary={primary} />
          </div>
        )}
      </div>
    </ShellContext>
  )
}

/** app-shell/focus-hidden: the browser scrolls the element with the focus out from below the bars. */
function useScrollPadding(content: { current: HTMLElement | null }) {
  useEffect(() => {
    const root = content.current?.ownerDocument.documentElement
    if (!root) return
    const before = [root.style.getPropertyValue('scroll-padding-top'), root.style.getPropertyValue('scroll-padding-bottom')] as const
    root.style.setProperty('scroll-padding-top', scrollPadding.top)
    root.style.setProperty('scroll-padding-bottom', scrollPadding.bottom)
    return () => {
      root.style.setProperty('scroll-padding-top', before[0])
      root.style.setProperty('scroll-padding-bottom', before[1])
    }
  }, [content])
}

export interface AppShellToggleProps {
  /** The name of the button. It does not change with the state (app-shell/collapse). The default is "Sidebar". */
  label?: string
}

/** The button that changes the sidebar to the rail, and back. Put it in the start of the header (app-shell/collapse). */
export function AppShellToggle({ label = 'Sidebar' }: AppShellToggleProps) {
  const state = use(ShellContext)
  if (!state) throw new Error('Put the AppShellToggle in an AppShell.')
  return (
    <span data-part="toggle" data-wide-only="" className={toggle}>
      <IconButton label={label} icon={<IconSidebar />} aria-expanded={!state.collapsed} aria-controls={state.navigationId} onClick={() => state.setCollapsed(!state.collapsed)} />
    </span>
  )
}
