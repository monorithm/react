// The tests of the Pagination. Each name starts with the id of a clause of ir/contracts/pagination.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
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
      countText={(n, total) => `${n} of ${total} orders`}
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

  it('pagination/current: one page is the current page', async () => {
    const { container } = render(<Pages />)
    await userEvent.click(button('Page 2'))
    expect([...container.querySelectorAll('[aria-current="page"]')].map((el) => el.textContent)).toEqual(['2'])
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

  it('pagination/no-direct-feedback: a change starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<Pages />)
    await userEvent.click(button('Page 2'))
    expect(vibrate).not.toHaveBeenCalled()
  })
})
