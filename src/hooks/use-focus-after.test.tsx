import { act, render, screen } from '@testing-library/react'
import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { useFocusAfter, useFocusReturn } from './use-focus-after'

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
const before = () => button('Before')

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

  it('in a shadow root, the focus goes to the next control of this root', async () => {
    const host = document.body.appendChild(document.createElement('div'))
    onTestFinished(() => host.remove())
    const root = host.attachShadow({ mode: 'open' })
    const box = root.appendChild(document.createElement('div'))
    const page = (notice: boolean) => (
      <>
        <button type="button">Before</button>
        {notice ? <Notice name="Notice" /> : null}
        <button type="button">After</button>
      </>
    )
    const { rerender } = render(page(true), { container: box, baseElement: box })
    ;(root.querySelectorAll('button')[1] as HTMLButtonElement).focus()
    await act(async () => rerender(page(false)))
    expect(root.activeElement?.textContent).toBe('After')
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

  it('in the strict mode of React, a new component that gets the focus keeps it', async () => {
    // The page is not new, thus its effect runs one time: it gives the focus to the new component.
    function Page({ notice }: { notice: boolean }) {
      const place = useRef<HTMLDivElement>(null)
      useLayoutEffect(() => {
        if (notice) place.current?.querySelector('button')?.focus()
      }, [notice])
      return (
        <>
          <button type="button">Before</button>
          <div ref={place}>{notice ? <Notice name="Notice" near={before} /> : null}</div>
        </>
      )
    }
    const page = (notice: boolean) => (
      <StrictMode>
        <Page notice={notice} />
      </StrictMode>
    )
    const { rerender } = render(page(false))
    await act(async () => rerender(page(true)))
    expect(document.activeElement).toBe(button('Notice'))
    // The next removal is a real one.
    await act(async () => rerender(page(false)))
    expect(document.activeElement).toBe(button('Before'))
  })

  it('a new component that goes away before the end of its first effects also gives the focus on', async () => {
    // In a view transition, React runs the passive effects of a new component only after the animation.
    const page = (notice: boolean, near?: typeof previous) => (
      <>
        <button type="button">Before</button>
        {notice ? <Notice name="Notice" near={near} /> : null}
        <button type="button">After</button>
      </>
    )
    for (const [near, name] of [[undefined, 'After'], [previous, 'Before']] as const) {
      const { rerender, unmount } = render(page(true, near))
      button('Notice').focus()
      // This is the same task as the first render.
      rerender(page(false, near))
      await act(async () => {})
      expect(document.activeElement).toBe(button(name))
      unmount()
    }
  })

  it('new content in the place of the component comes first, also when the box around the component goes away', async () => {
    const page = (notice: boolean, box: boolean) => (
      <main>
        <button type="button">Before</button>
        {notice ? box ? <section><Notice name="Notice" /></section> : <Notice name="Notice" /> : null}
        {notice ? null : <ul><li><button type="button">First row</button></li></ul>}
        <button type="button">After</button>
      </main>
    )
    expect(await removed((notice) => page(notice, false))).toBe(button('First row'))
    document.body.replaceChildren()
    expect(await removed((notice) => page(notice, true))).toBe(button('First row'))
  })

  it('a control of the main content comes before a control of a bar of the app', async () => {
    const page = (notice: boolean) => (
      <>
        <main>
          <button type="button">Before</button>
          {notice ? <Notice name="Notice" /> : null}
        </main>
        <nav>
          <button type="button">Home</button>
        </nav>
      </>
    )
    expect(await removed(page)).toBe(button('Before'))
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

  /** The browser does not show the focus ring after a press with a pointer. */
  function usePointer() {
    const matches = Element.prototype.matches
    return vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
  }
  afterEach(() => vi.restoreAllMocks())

  it('after a press with a pointer, the focus goes to the box around the element, and not to a control', async () => {
    const page = (notice: boolean) => (
      <main style={{ color: 'red' }}>
        {notice ? (
          <section>
            <Notice name="Notice" />
          </section>
        ) : null}
        <button type="button">Pay now</button>
        <input aria-label="Search" />
      </main>
    )
    usePointer()
    expect(await removed(page)).toBe(screen.getByRole('main'))
    const box = screen.getByRole('main')
    expect([box.getAttribute('tabindex'), box.style.outlineStyle]).toEqual(['-1', 'none'])
    // The box is not a stop of the page after that: a press on an empty place of it does nothing.
    box.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect([box.hasAttribute('tabindex'), box.getAttribute('style')]).toEqual([false, 'color: red;'])
  })

  it('a control that has the focus from a key, and that the user then presses with a pointer, counts as a press with a pointer', async () => {
    const page = (notice: boolean) => (
      <main>
        {notice ? <Notice name="Notice" /> : null}
        <button type="button">After</button>
      </main>
    )
    const press = () => button('Notice').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect(await removed(page, press)).toBe(screen.getByRole('main'))
    document.body.replaceChildren()
    const both = () => (press(), button('Notice').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(await removed(page, both)).toBe(button('After'))
  })

  it('after a press with a pointer, the page does not move. After a key, the element with the focus comes into view', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const page = (notice: boolean) => (
      <main>
        <button type="button">Near</button>
        {notice ? <Notice name="Notice" near={previous} /> : null}
      </main>
    )
    await removed(page)
    expect(focus.mock.lastCall).toEqual([{ preventScroll: false }])
    document.body.replaceChildren()
    usePointer()
    await removed(page)
    expect([document.activeElement, focus.mock.lastCall]).toEqual([button('Near'), [{ preventScroll: true }]])
  })

  it('next to a child of the body, the focus goes to the part of the page beside it', async () => {
    function Layer({ notice }: { notice: boolean }) {
      return notice ? createPortal(<Notice name="Notice" />, document.body) : null
    }
    usePointer()
    const focus = await removed((notice) => <Layer notice={notice} />)
    expect([focus?.parentElement, focus?.getAttribute('tabindex')]).toEqual([document.body, '-1'])
  })

  it('the box keeps the focus while the user is in a different window, and loses its tabindex when the focus goes to a control', async () => {
    const page = (notice: boolean) => (
      <main>
        {notice ? <Notice name="Notice" /> : null}
        <button type="button">After</button>
      </main>
    )
    usePointer()
    await removed(page)
    const box = screen.getByRole('main')
    const window = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    box.dispatchEvent(new FocusEvent('blur'))
    expect(box.getAttribute('tabindex')).toBe('-1')
    window.mockReturnValue(true)
    button('After').focus()
    expect([box.hasAttribute('tabindex'), box.hasAttribute('style')]).toEqual([false, false])
  })

  it('a control that cannot get the focus, or that does not show in the window, is not the next one', async () => {
    const page = (notice: boolean, far = false) => (
      <main>
        <button type="button">Before</button>
        {notice ? <Notice name="Notice" /> : null}
        {notice ? <button type="button">Goes away too</button> : null}
        <fieldset disabled>
          <button type="button">Off</button>
        </fieldset>
        <div inert>
          <button type="button">Inert</button>
        </div>
        <button type="button" data-far={far || undefined}>
          After
        </button>
      </main>
    )
    expect(await removed((notice) => page(notice))).toBe(button('After'))
    document.body.replaceChildren()
    const rect = Element.prototype.getBoundingClientRect
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.matches('[data-far]') ? new DOMRect(0, 2440, 80, 32) : rect.call(this)
    })
    expect(await removed((notice) => page(notice, true))).toBe(button('Before'))
    document.body.replaceChildren()
    // No control shows: the box, and the page does not move.
    const alone = (notice: boolean) => (
      <main>
        {notice ? <Notice name="Notice" /> : null}
        <button type="button" data-far>
          After
        </button>
      </main>
    )
    expect(await removed(alone)).toBe(screen.getByRole('main'))
  })

  it('in an overlay, the focus stays in the overlay, also when the overlay has no other control', async () => {
    const page = (close: boolean) => (notice: boolean) => (
      <>
        <button type="button">Before</button>
        <div role="dialog" aria-label="Share">
          {close ? <button type="button">Close</button> : null}
          <div data-testid="content">{notice ? <Notice name="Notice" /> : null}</div>
        </div>
        <button type="button">After</button>
      </>
    )
    expect(await removed(page(true))).toBe(button('Close'))
    document.body.replaceChildren()
    expect(await removed(page(false))).toBe(screen.getByTestId('content'))
  })

  it('a key that the user holds down does not press the next control', async () => {
    const pressed = vi.fn()
    const page = (notice: boolean) => (
      <>
        {notice ? <Notice name="Notice" /> : null}
        <button type="button" onKeyDown={pressed}>
          Pay now
        </button>
      </>
    )
    expect(await removed(page)).toBe(button('Pay now'))
    const key = (type: string, repeat = false) => {
      const event = new KeyboardEvent(type, { key: 'Enter', repeat, bubbles: true, cancelable: true })
      act(() => void button('Pay now').dispatchEvent(event))
      return event.defaultPrevented
    }
    expect([key('keydown', true), key('keydown', true), pressed.mock.calls.length]).toEqual([true, true, 0])
    key('keyup')
    // A new key operates, and it can repeat.
    expect([key('keydown'), key('keydown', true), pressed.mock.calls.length]).toEqual([false, false, 2])
  })
})

describe('useFocusAfter in the strict mode', () => {
  it('a new component with autoFocus keeps the focus, also when it comes with no event of the user', async () => {
    let runs = 0
    function Late() {
      const ref = useRef<HTMLDivElement>(null)
      useFocusAfter(ref, previous)
      useEffect(() => void (runs += 1), [])
      return (
        <div ref={ref}>
          <button type="button">First</button>
          <button type="button" autoFocus>
            Second
          </button>
        </div>
      )
    }
    function Page() {
      const [shows, setShows] = useState(false)
      useEffect(() => {
        const timer = setTimeout(() => setShows(true), 5)
        return () => clearTimeout(timer)
      }, [])
      return (
        <>
          <button type="button">Before</button>
          {shows ? <Late /> : null}
        </>
      )
    }
    // Out of act, React runs the passive effects in a later task, as in an app.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
    const box = document.body.appendChild(document.createElement('div'))
    const root = createRoot(box)
    onTestFinished(async () => {
      root.unmount()
      await new Promise((resolve) => setTimeout(resolve, 5))
      box.remove()
      vi.unstubAllGlobals()
    })
    root.render(
      <StrictMode>
        <Page />
      </StrictMode>,
    )
    // The strict mode runs the effects two times. The focus has its last place one task after the second run.
    await vi.waitFor(() => expect(runs).toBe(2), 5000)
    await new Promise((resolve) => setTimeout(resolve))
    expect(document.activeElement?.textContent).toBe('Second')
  })
})

describe('useFocusReturn', () => {
  it('when a choice in the overlay closes the section with the trigger, the focus goes to the header of the section', async () => {
    let finalFocus: ReturnType<typeof useFocusReturn> | undefined
    function Section({ open, overlay }: { open: boolean; overlay: boolean }) {
      const trigger = useRef<HTMLButtonElement>(null)
      finalFocus = useFocusReturn(overlay, trigger)
      return (
        <>
          <button type="button" id="header">
            Header
          </button>
          <div role="region" aria-labelledby="header" hidden={!open}>
            <button type="button" ref={trigger}>
              Menu
            </button>
          </div>
          <button type="button">After</button>
        </>
      )
    }
    const { rerender } = render(<Section open overlay />)
    rerender(<Section open={false} overlay={false} />)
    await act(async () => finalFocus?.('item-press'))
    expect(document.activeElement).toBe(button('Header'))
  })
})
