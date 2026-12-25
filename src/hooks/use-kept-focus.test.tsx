// The tests of useKeptFocus and nearestFocusable. The browser test (test/browser/use-kept-focus.browser.test.tsx) uses them
// in Chrome, where the browser sends different events.
import { act, render, screen } from '@testing-library/react'
import { useLayoutEffect, useRef } from 'react'
import { expect, it } from 'vitest'
import { nearestFocusable, useKeptFocus } from './use-kept-focus'

interface AreaProps {
  gone?: boolean
  how?: 'removed' | 'hidden' | 'inert'
  /** The app moves the focus itself. */
  own?: boolean
}

function Area({ gone = false, how = 'removed', own = false }: AreaProps) {
  const area = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (own) document.getElementById('other')?.focus()
  }, [own])
  useKeptFocus(area, () => next.current)
  return (
    <>
      <div ref={area}>
        {gone && how === 'removed' ? null : (
          <div hidden={gone && how === 'hidden'} inert={gone && how === 'inert'}>
            <button type="button">First</button>
          </div>
        )}
        <button type="button" ref={next}>
          Next
        </button>
      </div>
      <button type="button" id="other">
        Other
      </button>
    </>
  )
}
const button = (name: string) => screen.getByRole('button', { name })

it.each(['removed', 'hidden', 'inert'] as const)('the focus goes to the next element when the element with the focus is %s', (how) => {
  const { rerender } = render(<Area how={how} />)
  act(() => button('First').focus())
  rerender(<Area how={how} gone />)
  expect(document.activeElement).toBe(button('Next'))
})

it('the focus does not move when it is not on the element that goes away', async () => {
  const { rerender } = render(<Area />)
  rerender(<Area gone />)
  expect(document.activeElement).toBe(document.body)
  rerender(<Area />)
  act(() => button('First').focus())
  act(() => button('Other').focus())
  rerender(<Area gone />)
  expect(document.activeElement).toBe(button('Other'))
  // The user pressed on the page: no element has the focus.
  rerender(<Area />)
  await act(async () => {
    button('First').focus()
    button('First').blur()
  })
  rerender(<Area gone />)
  expect(document.activeElement).toBe(document.body)
})

it('the focus stays where the app put it', () => {
  const { rerender } = render(<Area />)
  act(() => button('First').focus())
  rerender(<Area gone own />)
  expect(document.activeElement).toBe(button('Other'))
})

it('nearestFocusable gives the next item, then the previous item; it ignores an item that Tab cannot focus', () => {
  const page = (after: boolean) => (
    <main>
      <button type="button">Before 1</button>
      <button type="button">Before 2</button>
      <div data-testid="area">
        <button type="button">Inside</button>
      </div>
      <button type="button" disabled>
        Disabled
      </button>
      <div hidden>
        <button type="button">Hidden</button>
      </div>
      <span aria-hidden="true" tabIndex={0} />
      <div inert>
        <button type="button">Inert</button>
      </div>
      <div tabIndex={-1} />
      {after ? <a href="#after">After</a> : null}
    </main>
  )
  const { rerender } = render(page(true))
  const area = screen.getByTestId('area')
  expect(nearestFocusable(area)).toBe(screen.getByRole('link', { name: 'After' }))
  rerender(page(false))
  expect(nearestFocusable(area)).toBe(button('Before 2'))
})
