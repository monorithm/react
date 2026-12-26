// The shell of the playground: the pages in groups, the switches of the axes, and the last moments of the components.
// A page of the group Screens is a full screen of a product: it shows alone in the window, with no part of the shell.
import { Component, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { SegmentedControl, type SegmentedControlSegments } from '@monorithm/react/components/segmented-control'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { cx } from '@monorithm/react/lib/cx'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { groups, loadPages, type Page } from './pages'
import { axes, type Settings, useSettings } from './settings'

const names: Record<keyof Settings, string> = { theme: 'Theme', density: 'Density', dir: 'Direction', motion: 'Motion' }
const labels: Record<string, string> = { system: 'System', dark: 'Dark', light: 'Light', pointer: 'Pointer', touch: 'Touch', ltr: 'LTR', rtl: 'RTL', reduced: 'Reduced' }

/** Shows the error of a page in its place. The other pages continue to operate. */
class PageBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  override render() {
    return this.state.error ? <PageError text={this.state.error.message} /> : this.props.children
  }
}

function PageError({ text }: { text: string }) {
  return (
    <p role="alert" className="text-mono-danger-text">
      This page has an error: {text}
    </p>
  )
}

function useHash(): string {
  const [hash, setHash] = useState(() => location.hash.slice(1))
  useEffect(() => {
    const update = () => setHash(location.hash.slice(1))
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  return hash
}

/**
 * The bar at the top gives its height as --playground-top. A part that stays at the top of the window goes below it, for example
 * the bulk bar of a table. On a phone, the bar scrolls with the page.
 */
function measureBar(bar: HTMLElement | null) {
  if (!bar || typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--playground-top', getComputedStyle(bar).position === 'sticky' ? `${bar.offsetHeight}px` : '0px')
  })
  observer.observe(bar)
  return () => observer.disconnect()
}

export function App() {
  const [pages, setPages] = useState<Page[]>([])
  const [settings, set] = useSettings()
  const [moments, setMoments] = useState<(MomentEvent & { id: number })[]>([])
  const hash = useHash()
  // On a phone, the page shows first, and the list of the pages is closed.
  const [open, setOpen] = useState(false)
  const list = useId()
  useEffect(() => {
    void loadPages().then(setPages)
  }, [])
  const onMoment = useCallback((event: MomentEvent) => setMoments((list) => [{ ...event, id: (list[0]?.id ?? 0) + 1 }, ...list].slice(0, 5)), [])

  const sorted = groups
    .map((group) => ({ group, items: pages.filter((p) => p.module?.group === group).sort((a, b) => a.id.localeCompare(b.id)) }))
    .filter((g) => g.items.length > 0)
  const broken = pages.filter((p) => p.error !== undefined)
  // A link in a page can have a hash that is not the id of a page. Then the page stays.
  const last = useRef<string>(undefined)
  const current = pages.find((p) => p.id === hash) ?? pages.find((p) => p.id === last.current) ?? sorted[0]?.items[0]
  useEffect(() => {
    last.current = current?.id
  }, [current])

  const link = (page: Page) => (
    <li key={page.id}>
      <a
        href={`#${page.id}`}
        onClick={() => setOpen(false)}
        aria-current={page === current ? 'page' : undefined}
        className="block rounded-mono-md px-(--mono-space-3) py-(--mono-space-1-5) text-mono-fg-2 hover:bg-mono-hover aria-[current]:bg-mono-selected aria-[current]:text-mono-fg-strong"
      >
        {page.module?.title ?? page.id}
      </a>
    </li>
  )

  // Before the pages load, the group of the page is not known. The shell must not show for a moment around a screen.
  if (!current) return null

  const content = (
    <MomentProvider onMoment={onMoment}>
      {current.module ? (
        <PageBoundary key={current.id}>
          <current.module.default />
        </PageBoundary>
      ) : (
        <PageError text={current.error ?? ''} />
      )}
    </MomentProvider>
  )
  // The screen brings its own landmarks and its own margins. The settings are on the root of the document, thus they apply.
  if (current.module?.group === 'Screens') return content

  return (
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[var(--mono-size-sidebar)_minmax(0,1fr)]">
      <nav aria-label="Components" className="border-e border-mono-line-subtle p-(--mono-space-4) max-md:border-b md:sticky md:top-0 md:h-dvh md:overflow-y-auto">
        <Button aria-expanded={open} aria-controls={list} onClick={() => setOpen(!open)} className="md:hidden">
          All components
        </Button>
        <div id={list} className={cx('max-md:pt-(--mono-space-4)', !open && 'max-md:hidden')}>
          {[...sorted, ...(broken.length ? [{ group: 'Not loaded', items: broken }] : [])].map(({ group, items }) => (
            <section key={group} className="mb-(--mono-space-4)">
              <h2 className="px-(--mono-space-3) pb-(--mono-space-1) text-mono-caption text-mono-fg-muted">{group}</h2>
              <ul>{items.map(link)}</ul>
            </section>
          ))}
        </div>
      </nav>
      <div className="flex min-w-0 flex-col">
        <header ref={measureBar} className="z-10 flex flex-wrap items-center gap-(--mono-space-4) border-b border-mono-line-subtle bg-mono-bg p-(--mono-space-4) md:sticky md:top-0">
          {(Object.keys(axes) as (keyof Settings)[]).map((axis) => (
            <SegmentedControl
              key={axis}
              block={false}
              label={names[axis]}
              value={settings[axis]}
              onValueChange={(value) => set(axis, value as never)}
              segments={axes[axis].map((value) => ({ value, label: labels[value] ?? value })) as unknown as SegmentedControlSegments}
            />
          ))}
        </header>
        <main className="min-w-0 flex-1 p-(--mono-space-6)">
          <h1 className="mb-(--mono-space-6) text-mono-title-1 font-mono-strong text-mono-fg-strong">{current.module?.title ?? current.id}</h1>
          {content}
        </main>
        <footer className="sticky bottom-0 border-t border-mono-line-subtle bg-mono-bg px-(--mono-space-6) py-(--mono-space-2) text-mono-caption text-mono-fg-muted">
          <ol aria-label="The last moments" className="flex gap-(--mono-space-4) overflow-hidden whitespace-nowrap">
            {moments.length === 0 ? <li>No moment</li> : null}
            {moments.map((m) => (
              <li key={m.id}>{[m.source, m.moment, m.variant].filter(Boolean).join(' / ')}</li>
            ))}
          </ol>
        </footer>
      </div>
    </div>
  )
}
