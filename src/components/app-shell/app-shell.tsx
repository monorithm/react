// The App shell of the language (contract: ir/contracts/app-shell.json): the app bar, the primary navigation, and the
// content. One list of destinations feeds the Sidebar, the Navigation rail, and the Tab bar. The three are in the HTML,
// and CSS shows one of them. A container with display: none is not in the accessibility tree (app-shell/role).
import { createContext, type HTMLAttributes, type MouseEvent, type ReactNode, type Ref, use, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { IconButton, type IconButtonProps } from '../icon-button'
import { NavigationRail } from '../navigation-rail'
import { Sidebar } from '../sidebar'
import type { NavigationProps } from '../sidebar/sidebar.link'
import { TabBar, type TabBarDestination, type TabBarDestinations } from '../tab-bar'
import { IconSidebar } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import { focusContent, useBarHeights, useShellFocus } from './app-shell.hooks'
import { PAGE_MOTION, usePageMotion } from './app-shell.page-motion'
import { body, contents, headers, main, mainBottoms, rails, SCROLL, shell, sidebars, skip, tabBar, toggle, tops } from './app-shell.variants'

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

/** The other attributes, for example data-testid, go to the root. */
export interface AppShellProps extends NavigationProps, Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> {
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
  /** `contained` gives the content a maximum width and the margin of the layout. `full` gives it the full space (app-shell/content). */
  width?: 'contained' | 'full'
  /** The text of the link that goes to the content (app-shell/skip). The default is "Skip to content". */
  skipLabel?: string
  /** Content below the groups of the sidebar. */
  sidebarFooter?: ReactNode
  /**
   * The content of the screen. To scroll to a place of it, use a heading, a section, a component, or an element with an id.
   * A different element can go below the app bar while the focus is in a bar. If a list of the app scrolls by itself and stops
   * at its items, give the items the inline style `scrollMarginBlock: 0`.
   */
  children: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

interface ShellState {
  collapsed: boolean
  setCollapsed: (collapsed: boolean) => void
  navigationId: string
}

const ShellContext = createContext<ShellState | null>(null)

/**
 * The frame of an app. Use one shell for all the screens, for example in the layout of the router. The state of the toggle and
 * the scroll position of the bars then stay. When a different screen opens, the content gets the focus of the old screen
 * (app-shell/new-screen). The app can then move it to a better place.
 *
 * To show the motion of a change of the page, make the change with changePage, or with a router or React and the type `mono-page`
 * (app-shell/page-motion).
 */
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
  className,
  ref,
  current,
  onSelect,
  onReselect,
  countLabel,
  maxCount,
  locale,
  render,
  ...native
}: AppShellProps) {
  const navigation = { current, onSelect, onReselect, countLabel, maxCount, locale, render }
  const base = useId()
  const contentId = `${base}-content`
  const navigationId = `${base}-navigation`
  const root = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  const [own, setOwn] = useState(defaultCollapsed)
  const collapsed = collapsedProp ?? own
  const layout = collapsed ? 'collapsed' : 'expanded'

  const destinations = groups.flatMap((group) => group.destinations)
  const inTabBar = destinations.filter((d) => d.tabBar !== false).slice(0, 5)
  const hasTabBar = !detail && inTabBar.length > 0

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

  useShellFocus(root, content, current, detail)
  useBarHeights(root, `${Boolean(header)} ${Boolean(phoneHeader)} ${hasTabBar}`)
  usePageMotion(content, current, hasTabBar)

  return (
    <ShellContext value={state}>
      {/* The document scrolls, thus this rule is for the document. React keeps one copy of it in the head. */}
      <style href="mono-app-shell-scroll" precedence="mono">
        {SCROLL}
      </style>
      <style href="mono-app-shell-page" precedence="mono">
        {PAGE_MOTION}
      </style>
      <div {...native} ref={root} data-mono="app-shell" className={cx(shell, tops[header ? 'header' : phoneHeader ? 'phone' : 'none'], className)}>
        <a
          href={`#${contentId}`}
          data-part="skip"
          className={cx(skip, FOCUS)}
          onClick={(event: MouseEvent) => {
            // The address does not change. Thus a router that uses the hash does not open a different screen.
            event.preventDefault()
            focusContent(content.current)
          }}
        >
          {skipLabel}
        </a>
        {header ? (
          <div data-part="header" data-phone={phoneHeader ? undefined : ''} className={headers[phoneHeader ? 'wide' : 'all']}>
            {header}
          </div>
        ) : null}
        {phoneHeader ? (
          <div data-part="phone-header" data-phone="" className={headers.phone}>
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
          <main ref={content} id={contentId} data-part="content" className={cx(main, mainBottoms[hasTabBar ? 'primary' : 'detail'])}>
            <div className={contents[width === 'contained' && phoneHeader ? 'phone' : width]}>{children}</div>
          </main>
        </div>
        {hasTabBar ? (
          <div data-part="tab-bar" className={tabBar}>
            {/* app-shell/tab-bar-list: the types cannot count the destinations of the groups. */}
            <TabBar {...navigation} label={label} destinations={inTabBar as unknown as TabBarDestinations} primary={primary} />
          </div>
        ) : null}
      </div>
    </ShellContext>
  )
}

/** The other props go to the button, for example the attributes and the handlers of a Tooltip. */
export interface AppShellToggleProps extends Omit<IconButtonProps, 'label' | 'icon' | 'aria-expanded' | 'aria-controls'> {
  /** The name of the button. It does not change with the state (app-shell/collapse). The default is "Sidebar". */
  label?: string
}

/** The button that changes the sidebar to the rail, and back. Put it in the start of the header (app-shell/collapse). */
export function AppShellToggle({ label = 'Sidebar', onClick, ...button }: AppShellToggleProps) {
  const state = use(ShellContext)
  if (!state) throw new Error('Put the AppShellToggle in an AppShell.')
  return (
    <span data-part="toggle" data-wide-only="" className={toggle}>
      <IconButton
        {...button}
        label={label}
        icon={<IconSidebar />}
        aria-expanded={!state.collapsed}
        aria-controls={state.navigationId}
        onClick={(event) => {
          onClick?.(event)
          state.setCollapsed(!state.collapsed)
        }}
      />
    </span>
  )
}
