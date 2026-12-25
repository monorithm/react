// The tests of the Empty state. Each name starts with the id of a clause of ir/contracts/empty-state.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconBox } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { EmptyState } from '.'

const contract = loadContract('empty-state')
const sources = ['src/components/empty-state/empty-state.test.tsx', 'test/browser/empty-state.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const base = { title: 'No orders at this time', text: 'When a customer orders an item, the order shows here.' }

const button = (name: string) => screen.getByRole('button', { name })

describe('Empty state', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('empty-state/content: the title and the text show', () => {
    render(<EmptyState {...base} />)
    expect(screen.getByText(base.title)).toBeTruthy()
    expect(screen.getByText(base.text).tagName).toBe('P')
  })

  it('empty-state/heading: the title is a heading at the level of the page, before the text and the action', async () => {
    const { container, rerender } = render(<EmptyState {...base} icon={<IconBox />} action={{ label: 'Add an item' }} />)
    expect(screen.getByRole('heading', { level: 2, name: base.title })).toBeTruthy()
    expect(container.textContent).toBe(`${base.title}${base.text}Add an item`)
    expect(await violations(container)).toEqual([])
    rerender(<EmptyState {...base} headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: base.title })).toBeTruthy()
  })

  it('empty-state/action: one primary button, or no button', async () => {
    const onClick = vi.fn()
    const { rerender } = render(<EmptyState {...base} />)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<EmptyState {...base} action={{ label: 'Add an item', onClick }} />)
    const button = screen.getByRole('button', { name: 'Add an item' })
    expect(button.getAttribute('data-variant')).toBe('primary')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('empty-state/not-loading: the empty state is not a status of a load', () => {
    const { container } = render(<EmptyState {...base} />)
    expect(container.querySelector('[aria-busy], [role="status"], [role="progressbar"]')).toBeNull()
  })

  it('empty-state/moment: only the button emits a moment', async () => {
    const events: MomentEvent[] = []
    const { rerender } = render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <EmptyState {...base} />
      </MomentProvider>,
    )
    expect(events).toEqual([])
    rerender(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <EmptyState {...base} action={{ label: 'Add an item' }} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'button' }])
  })

  it('empty-state/no-direct-feedback: a press starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<EmptyState {...base} action={{ label: 'Add an item' }} />)
    await userEvent.click(screen.getByRole('button'))
    feedback.expectNone()
  })

  /** A list with a search that finds nothing. The action removes the empty state. */
  function Orders({ onClear }: { onClear?: () => void }) {
    const [empty, setEmpty] = useState(true)
    return (
      <main>
        <button type="button">Filter</button>
        {empty ? (
          <EmptyState
            {...base}
            action={{
              label: 'Clear the search',
              onClick: () => {
                setEmpty(false)
                onClear?.()
              },
            }}
          />
        ) : null}
        <button type="button">Help</button>
      </main>
    )
  }

  it('empty-state/focus-stays: after a key, the nearest control gets the focus, and the app can select a better place', async () => {
    const { unmount } = render(<Orders />)
    button('Clear the search').focus()
    await userEvent.keyboard('{Enter}')
    expect([screen.queryByRole('heading'), document.activeElement]).toEqual([null, button('Help')])
    unmount()
    render(<Orders onClear={() => button('Filter').focus()} />)
    button('Clear the search').focus()
    await userEvent.keyboard('{Enter}')
    expect([screen.queryByRole('heading'), document.activeElement]).toEqual([null, button('Filter')])
  })

  it('empty-state/focus-stays: after a press with a pointer, the part of the page around it gets the focus', async () => {
    render(<Orders />)
    const matches = Element.prototype.matches
    // The browser does not show the focus ring after a press with a pointer.
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector !== ':focus-visible' && matches.call(this, selector)
    })
    await userEvent.click(button('Clear the search'))
    spy.mockRestore()
    expect([screen.queryByRole('heading'), document.activeElement]).toEqual([null, screen.getByRole('main')])
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<EmptyState {...base} ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'empty-state'])
  })
})
