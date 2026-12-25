import { act, render, screen } from '@testing-library/react'
import { StrictMode, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useFocusAfter } from './use-focus-after'

const previous = (element: HTMLElement) => element.previousElementSibling as HTMLElement | null

/** A component with one button. It goes away when the app removes it. */
function Notice({ name, near }: { name: string; near?: typeof previous }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusAfter(ref, near)
  return (
    <div ref={ref}>
      <button type="button">{name}</button>
    </div>
  )
}
const button = (name: string) => screen.getByRole('button', { name })

/** Puts the focus on the notice, then removes it. The result is the element with the focus. */
async function removed(page: (notice: boolean) => React.ReactNode, before?: () => void) {
  const { rerender } = render(<StrictMode>{page(true)}</StrictMode>)
  button('Notice').focus()
  before?.()
  await act(async () => rerender(<StrictMode>{page(false)}</StrictMode>))
  return document.activeElement
}

describe('useFocusAfter', () => {
  it('the focus goes to the next item of the page, or to the previous one', async () => {
    const page = (notice: boolean, after: boolean) => (
      <>
        <button type="button">Before</button>
        {notice ? <Notice name="Notice" /> : null}
        {after ? <button type="button">After</button> : null}
      </>
    )
    expect(await removed((notice) => page(notice, true))).toBe(button('After'))
    document.body.replaceChildren()
    expect(await removed((notice) => page(notice, false))).toBe(button('Before'))
  })

  it('the element of the component comes first; if it goes away too, the focus goes to the page', async () => {
    const page = (notice: boolean, all: boolean) => (
      <>
        {notice || !all ? (
          <section>
            <button type="button">Near</button>
            {notice ? <Notice name="Notice" near={previous} /> : null}
          </section>
        ) : null}
        <button type="button">After</button>
      </>
    )
    expect(await removed((notice) => page(notice, false))).toBe(button('Near'))
    document.body.replaceChildren()
    expect(await removed((notice) => page(notice, true))).toBe(button('After'))
  })

  it('it does nothing when the focus is on a different element, or when the app moves the focus', async () => {
    const page = (notice: boolean) => (
      <>
        <button type="button">Before</button>
        {notice ? <Notice name="Notice" /> : null}
        <button type="button">After</button>
      </>
    )
    expect(await removed(page, () => button('Before').focus())).toBe(button('Before'))
  })

  it('after a press with a pointer, a text field does not get the focus: it opens the keyboard of a phone', async () => {
    const page = (field: React.ReactNode) => (notice: boolean) => (
      <>
        {notice ? <Notice name="Notice" /> : null}
        {field}
      </>
    )
    const matches = Element.prototype.matches
    // The browser does not show the focus ring after a press with a pointer.
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
    expect(await removed(page(<input aria-label="Search" />))).toBe(document.body)
    document.body.replaceChildren()
    expect(await removed(page(<input type="checkbox" aria-label="All" />))).toBe(screen.getByRole('checkbox'))
    document.body.replaceChildren()
    spy.mockRestore()
    // With the keyboard, the field is the next stop.
    expect(await removed(page(<input aria-label="Search" />))).toBe(screen.getByRole('textbox'))
  })
})
