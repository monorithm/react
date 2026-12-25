// The tests of the Pagination. Each name starts with the id of a clause of ir/contracts/pagination.json.
import fs from 'node:fs'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, createRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Pagination } from '.'
import { pageWindow } from './pagination.window'

const contract = loadContract('pagination')
const sources = ['src/components/pagination/pagination.test.tsx', 'test/browser/pagination.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const button = (name: string) => screen.getByRole('button', { name })

function Pages({ start = 1, onPage }: { start?: number; onPage?: (page: number) => void }) {
  const [page, setPage] = useState(start)
  return (
    <Pagination
      layout="pages"
      page={page}
      pageCount={10}
      onPageChange={(next) => {
        setPage(next)
        onPage?.(next)
      }}
    />
  )
}

function More({ start = 20, onLoad }: { start?: number; onLoad?: () => void }) {
  const [shown, setShown] = useState(start)
  return (
    <Pagination
      layout="load-more"
      shown={shown}
      total={50}
      messages={{ count: (n, total) => `${n} of ${total} orders` }}
      onLoadMore={() => {
        setShown(Math.min(shown + 20, 50))
        onLoad?.()
      }}
    />
  )
}

describe('Pagination', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('pagination/role: a landmark with its name and a button for each page, and axe finds no violation', async () => {
    const { container } = render(<Pages />)
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(within(nav).getAllByRole('button').map((el) => el.getAttribute('aria-label'))).toEqual([
      'Previous page',
      'Page 1',
      'Page 2',
      'Page 3',
      'Page 10',
      'Next page',
    ])
    expect(await violations(container)).toEqual([])
  })

  it('pagination/role: the app gives the texts in its language, and the locale gives the digits of the default texts', () => {
    const load = { shown: 1200, total: 5000, locale: 'de-DE' }
    const { rerender } = render(<Pagination page={1200} pageCount={5000} {...load} />)
    expect(screen.getByRole('button', { name: 'Page 1.200' }).textContent).toBe('1.200')
    expect(screen.getByRole('status').textContent).toBe('1.200 of 5.000')
    const messages = { page: (page: number) => `Seite ${page}`, previousPage: 'Zurueck', loadMore: 'Mehr laden' }
    rerender(<Pagination page={1} pageCount={3} {...load} messages={messages} />)
    // A text that the app does not give stays in English.
    expect(within(screen.getByRole('navigation')).getAllByRole('button').map((el) => el.getAttribute('aria-label'))).toEqual(['Zurueck', 'Seite 1', 'Seite 2', 'Seite 3', 'Next page'])
    expect(screen.getByRole('button', { name: 'Mehr laden' })).toBeTruthy()
    // A translation that is missing gives the English text.
    rerender(<Pagination page={1} pageCount={3} {...load} messages={{ nextPage: undefined, count: undefined }} />)
    expect([screen.getByRole('button', { name: 'Next page' }).tagName, screen.getByRole('status').textContent]).toEqual(['BUTTON', '1.200 of 5.000'])
  })

  it('pagination/current: one page is the current page', async () => {
    const { container } = render(<Pages />)
    await userEvent.click(button('Page 2'))
    expect([...container.querySelectorAll('[aria-current="page"]')].map((el) => el.textContent)).toEqual(['2'])
  })

  it('pagination/current: after a list becomes shorter, the last page is the current page', async () => {
    const onPageChange = vi.fn()
    const { container, rerender } = render(<Pagination layout="pages" page={12} pageCount={5} onPageChange={onPageChange} />)
    const current = () => [...container.querySelectorAll('[aria-current="page"]')].map((el) => el.textContent)
    expect(current()).toEqual(['5'])
    expect(button('Next page').getAttribute('aria-disabled')).toBe('true')
    // The component does not change the page of the app with no action of the user.
    expect(onPageChange).not.toHaveBeenCalled()
    await userEvent.click(button('Previous page'))
    expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([4])
    rerender(<Pagination layout="pages" page={0} pageCount={5} />)
    expect(current()).toEqual(['1'])
  })

  it('pagination/current: a page that is not a number is the first page', async () => {
    const onPageChange = vi.fn()
    const { container, rerender } = render(<Pagination layout="pages" page={Number('abc')} pageCount={5} onPageChange={onPageChange} />)
    const current = () => [...container.querySelectorAll('[aria-current="page"]')].map((el) => el.textContent)
    expect(current()).toEqual(['1'])
    await userEvent.click(button('Next page'))
    expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([2])
    rerender(<Pagination layout="pages" page={2.5} pageCount={5} />)
    expect(current()).toEqual(['2'])
  })

  it('pagination/role: the name of a page has the number that shows', () => {
    const { container } = render(<Pagination layout="pages" page={1200} pageCount={5000} locale="en" />)
    const pages = [...container.querySelectorAll('[data-part="page"]')]
    expect(pages.map((el) => [el.textContent, el.getAttribute('aria-label')])).toContainEqual(['5,000', 'Page 5,000'])
    expect(pages.every((el) => el.getAttribute('aria-label')?.includes(el.textContent ?? '?'))).toBe(true)
  })

  it('pagination/window: the ends, the current page, and the pages next to it show', () => {
    expect(pageWindow(1, 10)).toEqual([1, 2, 3, 'gap', 10])
    expect(pageWindow(2, 10)).toEqual([1, 2, 3, 'gap', 10])
    expect(pageWindow(4, 10)).toEqual([1, 2, 3, 4, 5, 'gap', 10])
    expect(pageWindow(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10])
    expect(pageWindow(10, 10)).toEqual([1, 'gap', 8, 9, 10])
    expect(pageWindow(1, 2)).toEqual([1, 2])
    expect(pageWindow(2, 4)).toEqual([1, 2, 3, 4])
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('pagination/ends: Previous and Next are disabled at the ends, and they keep the focus', async () => {
    const onPage = vi.fn()
    render(<Pages start={9} onPage={onPage} />)
    expect(button('Previous page').getAttribute('aria-disabled')).toBeNull()
    await userEvent.click(button('Next page'))
    expect(onPage).toHaveBeenLastCalledWith(10)
    expect(button('Next page').getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(button('Next page'))
    await userEvent.click(button('Next page'))
    expect(onPage).toHaveBeenCalledTimes(1)
  })

  it('pagination/focus: each button is a stop of the Tab key, also in Safari and also when it is disabled', () => {
    render(<Pagination layout="pages" page={1} pageCount={3} />)
    // Safari goes past a native button that does not have this value.
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('tabindex'))).toEqual(['0', '0', '0', '0', '0'])
  })

  it('pagination/one-page: one page shows no pages', () => {
    render(<Pagination layout="pages" page={1} pageCount={1} />)
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('pagination/url: with the URL of a page, the pages are links; a disabled link has no URL', async () => {
    const onPageChange = vi.fn()
    const { container } = render(<Pagination layout="pages" page={1} pageCount={3} href={(n) => `#page=${n}`} onPageChange={onPageChange} />)
    expect(screen.getByRole('link', { name: 'Page 2' }).getAttribute('href')).toBe('#page=2')
    const previous = screen.getByRole('link', { name: 'Previous page' })
    expect([previous.getAttribute('href'), previous.getAttribute('aria-disabled'), previous.tabIndex]).toEqual([null, 'true', 0])
    await userEvent.click(screen.getByRole('link', { name: 'Next page' }))
    expect(onPageChange.mock.calls[0]?.[0]).toBe(2)
    expect(await violations(container)).toEqual([])
  })

  it('pagination/url: a click with a modifier key opens a link in a different tab, also the current page; a button has only one click', () => {
    const onPageChange = vi.fn()
    const pages = { layout: 'pages', page: 1, pageCount: 3, onPageChange } as const
    const { rerender } = render(<Pagination {...pages} href={(n) => `#page=${n}`} />)
    // fireEvent gives false when the component stops the default action of the browser.
    const open = (name: string, init?: MouseEventInit) => fireEvent.click(screen.getByLabelText(name), init)
    expect([open('Page 2', { ctrlKey: true }), open('Page 2', { metaKey: true }), open('Page 1', { ctrlKey: true }), open('Page 1')]).toEqual([true, true, true, false])
    expect(onPageChange).not.toHaveBeenCalled()
    rerender(<Pagination {...pages} />)
    open('Page 2', { ctrlKey: true })
    expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([2])
  })

  it('pagination/url: the link of a router keeps its URL and gets the props of the page', () => {
    render(<Pagination layout="pages" page={1} pageCount={3} render={(n) => <a href={`#route=${n}`} data-route={n} />} />)
    const link = screen.getByRole('link', { name: 'Page 2' })
    expect([link.getAttribute('href'), link.dataset.route, link.textContent]).toEqual(['#route=2', '2', '2'])
    expect(screen.getByRole('link', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page')
  })

  it('pagination/count: the count is a polite status', () => {
    render(<More />)
    expect(screen.getByRole('status').textContent).toBe('20 of 50 orders')
  })

  it('pagination/load-more: the focus stays on the button, and a button that loads does not start again', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(<Pagination layout="load-more" shown={20} total={86} onLoadMore={onLoadMore} />)
    await userEvent.click(button('Load more'))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    rerender(<Pagination layout="load-more" shown={20} total={86} onLoadMore={onLoadMore} loading />)
    await userEvent.click(button('Loading'))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    rerender(<Pagination layout="load-more" shown={40} total={86} onLoadMore={onLoadMore} />)
    expect(document.activeElement).toBe(button('Load more'))
    expect(screen.getByRole('status').textContent).toBe('40 of 86')
  })

  it('pagination/end-of-list: the button goes away, the count stays, and the focus moves to the count', async () => {
    const { unmount } = render(<More start={40} />)
    await userEvent.click(button('Load more'))
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('50 of 50 orders')
    expect(document.activeElement).toBe(screen.getByRole('status'))
    unmount()
    render(<More start={50} />)
    expect(document.activeElement).toBe(document.body)
  })

  it('pagination/automatic: a scroll loads no items', () => {
    const onLoad = vi.fn()
    render(<More onLoad={onLoad} />)
    window.dispatchEvent(new Event('scroll'))
    expect(onLoad).not.toHaveBeenCalled()
  })

  it('pagination/moment: a change emits select; the current page and a disabled control emit none', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Pages />
        <More />
      </MomentProvider>,
    )
    await userEvent.click(button('Page 1'))
    await userEvent.click(button('Previous page'))
    expect(events).toEqual([])
    await userEvent.click(button('Page 3'))
    expect(events).toEqual([{ moment: 'select', variant: undefined, source: 'pagination' }])
    await userEvent.click(button('Load more'))
    expect(events.at(-1)).toEqual({ moment: 'press', variant: undefined, source: 'button' })
  })

  it('pagination/no-direct-feedback: a change starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Pages />)
    await userEvent.click(button('Page 2'))
    feedback.expectNone()
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Pagination layout="pages" page={1} pageCount={3} ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'pagination'])
  })

  it('pagination/ends: the link of a router keeps the focus when it becomes disabled', async () => {
    const RouterLink = (props: ComponentProps<'a'>) => <a {...props} data-router="yes" />
    const route = (n: number) => <RouterLink href={`#route=${n}`} />
    const { rerender } = render(<Pagination layout="pages" page={2} pageCount={3} render={route} />)
    screen.getByRole('link', { name: 'Next page' }).focus()
    rerender(<Pagination layout="pages" page={3} pageCount={3} render={route} />)
    const next = screen.getByRole('link', { name: 'Next page' })
    expect([next.getAttribute('aria-disabled'), next.dataset.router]).toEqual(['true', undefined])
    expect(document.activeElement).toBe(next)
  })

  it('pagination/focus-stays: when the page with the focus goes away, the current page gets the focus', () => {
    const { rerender } = render(<Pagination layout="pages" page={5} pageCount={10} />)
    button('Page 5').focus()
    rerender(<Pagination layout="pages" page={10} pageCount={10} />)
    expect(document.activeElement).toBe(button('Page 10'))
  })

  it('pagination/one-page: while the number of the pages is not known, the pages and the focus stay', () => {
    const { rerender } = render(<Pagination layout="pages" page={1} pageCount={Number.NaN} />)
    expect(screen.queryByRole('navigation')).toBeNull()
    rerender(<Pagination layout="pages" page={1} pageCount={5} />)
    const next = button('Next page')
    next.focus()
    rerender(<Pagination layout="pages" page={2} pageCount={Number.NaN} />)
    expect([document.activeElement, button('Page 2').getAttribute('aria-current'), button('Page 5').isConnected]).toEqual([next, 'page', true])
    rerender(<Pagination layout="pages" page={2} pageCount={3} />)
    expect([document.activeElement, screen.queryByRole('button', { name: 'Page 5' })]).toEqual([next, null])
  })

  it('pagination/focus-stays: a browser can keep the focus on a control that the layout hides', () => {
    const changes = new Set<() => void>()
    const list = { matches: true, addEventListener: (_: string, change: () => void) => changes.add(change), removeEventListener: () => {} }
    vi.stubGlobal('matchMedia', () => list)
    HTMLElement.prototype.checkVisibility = function () {
      return !this.closest('[style*="none"]')
    }
    const { container } = render(<Pagination page={2} pageCount={5} shown={20} total={100} />)
    button('Next page').focus()
    container.querySelector<HTMLElement>('[data-part="pages"]')!.style.display = 'none'
    list.matches = false
    act(() => changes.forEach((change) => change()))
    expect(document.activeElement).toBe(screen.getByRole('status'))
    vi.unstubAllGlobals()
    Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility')
  })

  it('pagination/focus-stays: when no page shows, the nearest control gets the focus', () => {
    const list = (pageCount: number) => (
      <>
        <button type="button">Filter</button>
        <Pagination layout="pages" page={2} pageCount={pageCount} />
        <a href="#help">Help</a>
      </>
    )
    const { rerender } = render(list(5))
    button('Next page').focus()
    rerender(list(0))
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Help' }))
  })

  it('pagination/focus-stays: when the app removes the pagination, the nearest control gets the focus', async () => {
    const list = (more: boolean) => (
      <main>
        <button type="button">Filter</button>
        {more ? <Pagination layout="load-more" shown={20} total={40} /> : null}
        <a href="#help">Help</a>
      </main>
    )
    const { rerender } = render(list(true))
    // The user comes later than the first moment of the component.
    await act(async () => button('Load more').focus())
    rerender(list(false))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Help' })))
  })
})
