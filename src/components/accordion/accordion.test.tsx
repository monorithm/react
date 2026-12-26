// The tests of the Accordion. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/accordion.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Accordion, type AccordionItem, type AccordionProps } from './accordion'
import * as look from './accordion.variants'

const contract = loadContract('accordion')
const clause = (id: string) => contract.clauses.find((c) => c.id === `accordion/${id}`) as Clause & { classes?: string[] }

const items: readonly AccordionItem[] = [
  { value: 'care', title: 'Materials and care', summary: 'Cotton, washable', panel: <button type="button">Copy</button> },
  { value: 'delivery', title: 'Delivery', summary: 'Two to four days', panel: <input aria-label="Note" /> },
  { value: 'returns', title: 'Returns', panel: 'You can send an item back in 30 days.' },
]
const Sample = (props: Partial<AccordionProps>) => <Accordion items={items} {...props} />
const header = (name: RegExp) => screen.getByRole('button', { name })
const care = () => header(/^Materials and care/)
const delivery = () => header(/^Delivery/)
const returns = () => header(/^Returns/)
/** The state of each header, from the top. */
const states = () => [care(), delivery(), returns()].map((h) => h.getAttribute('aria-expanded') === 'true')
const panels = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-part="content"]')]

describe('Accordion', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'heading-level', 'use', 'no-necessary-content', 'one-or-more', 'target', 'keyboard', 'closed', 'find', 'look', 'header',
        'density', 'wrap', 'hover', 'focus', 'direction', 'motion', 'motion-reduced', 'moment', 'no-direct-feedback', 'tv', 'car', 'watch', 'xr',
        // The browser test measures in-view and forced-colors.
        'focus-stays', 'in-view', 'forced-colors',
      ].map((id) => `accordion/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('accordion/role: each header is a button in a heading with its state, and the open content is a region with the name of its header', () => {
    render(<Sample defaultValue={['care']} />)
    expect(screen.getAllByRole('heading').map((h) => h.querySelector('button'))).toEqual([care(), delivery(), returns()])
    expect(states()).toEqual([true, false, false])
    const region = screen.getByRole('region', { name: 'Materials and care Cotton, washable' })
    expect(care().getAttribute('aria-controls')).toBe(region.id)
    expect(screen.getAllByRole('region')).toEqual([region])
  })

  it('accordion/role: axe finds no violation, closed, open, with more than one open section, and in right-to-left', async () => {
    const { container } = render(
      <main>
        <h1>Page</h1>
        <h2>Product</h2>
        <Sample />
        <Sample multiple defaultValue={['care', 'delivery']} />
        <div dir="rtl">
          <Sample defaultValue={['returns']} />
        </div>
      </main>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('accordion/role: the name starts with the title, and the summary comes after it', () => {
    render(<Sample />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Materials and care Cotton, washable', 'Delivery Two to four days', 'Returns'])
    expect(screen.getByRole('button', { name: 'Delivery Two to four days' })).toBe(delivery())
  })

  it('accordion/heading-level: level 3 by default, or the level that the screen sets', () => {
    const { rerender } = render(<Sample />)
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
    rerender(<Sample headingLevel={2} />)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3)
  })

  it('accordion/use and accordion/no-necessary-content: the content of a section is data of the app, not of the accordion (review)', () => {
    // The accordion cannot know that a text is a total or a warning. The review of a screen examines it, and the props
    // tell the rule to the developer.
    expect(clause('use').level).toBe('SHOULD')
    expect(clause('no-necessary-content').level).toBe('NEVER')
  })

  it('accordion/one-or-more: one at a time by default: the open section closes when a different section opens', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    expect(states()).toEqual([false, false, false])
    await user.click(care())
    expect(states()).toEqual([true, false, false])
    await user.click(delivery())
    expect(states()).toEqual([false, true, false])
    await user.click(delivery())
    expect(states()).toEqual([false, false, false])
  })

  it('accordion/one-or-more: with more than one, each section opens and closes, and the others do not change', async () => {
    const user = userEvent.setup()
    render(<Sample multiple defaultValue={['care']} />)
    await user.click(returns())
    expect(states()).toEqual([true, false, true])
    await user.click(care())
    expect(states()).toEqual([false, false, true])
  })

  it('accordion/one-or-more: one at a time never shows two open sections, also after a change of the mode', async () => {
    const { rerender } = render(<Sample multiple defaultValue={['delivery', 'returns']} />)
    expect(states()).toEqual([false, true, true])
    rerender(<Sample />)
    expect(states()).toEqual([false, true, false])
  })

  it('accordion/one-or-more: the app can control the open sections', async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<Sample multiple value={['care']} onValueChange={onValueChange} />)
    await user.click(delivery())
    expect(onValueChange.mock.calls).toEqual([[['care', 'delivery']]])
    expect(states()).toEqual([true, false, false])
    rerender(<Sample multiple value={['care', 'delivery']} onValueChange={onValueChange} />)
    expect(states()).toEqual([true, true, false])
  })

  it('accordion/target: a press on the title, on the summary, or on the chevron opens and closes the section', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.click(screen.getByText('Delivery'))
    expect(states()).toEqual([false, true, false])
    await user.click(screen.getByText('Two to four days'))
    expect(states()).toEqual([false, false, false])
    await user.click(delivery().querySelector('[data-part="chevron"]') as Element)
    expect(states()).toEqual([false, true, false])
  })

  it('accordion/keyboard: each header is a tab stop, Enter and Space open or close, and Tab goes into the open content', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.tab()
    expect(document.activeElement).toBe(care())
    await user.keyboard('{Enter}')
    expect(states()).toEqual([true, false, false])
    expect(document.activeElement).toBe(care())
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy' }))
    await user.tab()
    expect(document.activeElement).toBe(delivery())
    await user.tab({ shift: true })
    await user.tab({ shift: true })
    await user.keyboard(' ')
    expect(states()).toEqual([false, false, false])
    expect(document.activeElement).toBe(care())
  })

  it('accordion/closed: the content of a closed section is hidden from assistive technology', () => {
    const { container } = render(<Sample />)
    expect(screen.queryByRole('region')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    // jsdom does not know hidden="until-found". The browser test examines the tab stops and the accessibility tree.
    expect(panels(container).map((p) => [p.hasAttribute('hidden'), p.getAttribute('aria-hidden')])).toEqual(Array(3).fill([true, 'true']))
  })

  it('accordion/closed: the state of the content stays, for example a text that the user typed', async () => {
    const user = userEvent.setup()
    render(<Sample defaultValue={['delivery']} />)
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Second floor')
    await user.click(returns())
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.click(delivery())
    expect((screen.getByRole('textbox', { name: 'Note' }) as HTMLInputElement).value).toBe('Second floor')
  })

  it('accordion/find: the search of the platform opens a closed section, and the app gets the change', () => {
    const onValueChange = vi.fn()
    const { container } = render(<Sample onValueChange={onValueChange} />)
    const panel = panels(container)[2] as HTMLElement
    expect(panel.getAttribute('hidden')).toBe('until-found')
    act(() => void panel.dispatchEvent(new Event('beforematch', { bubbles: true })))
    expect(states()).toEqual([false, false, true])
    expect(onValueChange).toHaveBeenCalledWith(['returns'])
  })

  it('accordion/find and accordion/moment: a text in an accordion of a section opens its section, and the section around it stays open', () => {
    const calls: unknown[] = []
    const inner = <Accordion items={[{ value: 'size', title: 'Size', panel: 'Text' }]} onValueChange={(value) => calls.push(value)} />
    const own = items.map((item) => (item.value === 'care' ? { ...item, panel: inner } : item))
    const { container } = render(
      <MomentProvider onMoment={(e) => calls.push(e.moment)}>
        <Sample items={own} defaultValue={['care']} onValueChange={(value) => calls.push(value)} />
      </MomentProvider>,
    )
    const [outer, panel] = panels(container) as [HTMLElement, HTMLElement]
    act(() => void panel.dispatchEvent(new Event('beforematch', { bubbles: true })))
    expect([header(/^Size/).getAttribute('aria-expanded'), states()]).toEqual(['true', [true, false, false]])
    // Each content that the browser can show sends this event, also one that is not an accordion.
    act(() => void outer.firstElementChild?.dispatchEvent(new Event('beforematch', { bubbles: true })))
    expect([states(), calls]).toEqual([[true, false, false], ['open', ['size']]])
  })

  it('accordion/header: one chevron for each header, and assistive technology does not read it', () => {
    render(<Sample />)
    for (const h of [care(), delivery(), returns()]) {
      const chevrons = h.querySelectorAll('svg[data-icon="chevron"]')
      expect(chevrons).toHaveLength(1)
      expect(chevrons[0]?.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('accordion/header: the summary is optional', () => {
    render(<Sample />)
    expect(delivery().querySelector('[data-part="summary"]')?.textContent).toBe('Two to four days')
    expect(returns().querySelector('[data-part="summary"]')).toBeNull()
  })

  it('accordion/look and accordion/header: the look reads each measure of the contract', () => {
    const classes = Object.values(look).join(' ')
    const missing = Object.keys(contract.geometry).filter((part) => !classes.includes(`--mono-accordion-${part.replace(/\./g, '-')})`))
    expect(missing).toEqual([])
  })

  it('accordion/density, accordion/wrap, accordion/hover, accordion/focus, accordion/direction, accordion/motion, and accordion/motion-reduced: the classes of the states', () => {
    render(<Sample />)
    // The browser test measures the values.
    for (const name of ['min-h-(--mono-size-accordion-header)', 'text-start', 'hover:[--acc-over:var(--mono-color-role-hover)]']) expect(care().className).toContain(name)
    expect(care().className).toContain('focus-visible:outline-mono-ring')
    expect(look.accordionText).toContain('wrap-anywhere')
    for (const part of [look.accordionPanel, look.accordionChevron]) {
      for (const name of ['duration-(--mono-duration-base)', 'ease-(--mono-easing-in-out)', 'motion-reduce:transition-none', '[[data-motion=reduced]_&]:transition-none']) {
        expect(part).toContain(name)
      }
    }
  })

  it('accordion/moment: open when a section opens, close when the user closes it, and one moment for one press', async () => {
    const events: MomentEvent[] = []
    const user = userEvent.setup()
    render(
      <MomentProvider onMoment={(event) => events.push(event)}>
        <Sample />
      </MomentProvider>,
    )
    await user.click(care())
    await user.click(delivery())
    await user.click(delivery())
    expect(events.map((e) => [e.source, e.moment, e.variant])).toEqual([
      ['accordion', 'open', undefined],
      ['accordion', 'open', undefined],
      ['accordion', 'close', undefined],
    ])
  })

  it('accordion/moment: the moment comes before the app gets the change', async () => {
    const order: string[] = []
    render(
      <MomentProvider onMoment={(event) => order.push(event.moment)}>
        <Sample onValueChange={() => order.push('change')} />
      </MomentProvider>,
    )
    await userEvent.setup().click(care())
    expect(order).toEqual(['open', 'change'])
  })

  it('accordion/focus-stays: when the section with the focus closes, its header gets the focus', async () => {
    const user = userEvent.setup()
    function Steps() {
      const [open, setOpen] = useState(['care'])
      const next = (
        <button type="button" onClick={() => setOpen(['returns'])}>
          Next
        </button>
      )
      // An accordion in a section: the header of the outer section gets the focus.
      const inner = <Accordion items={[{ value: 'inner', title: 'Inner', panel: next }]} defaultValue={['inner']} />
      return <Sample value={open} onValueChange={setOpen} items={items.map((item) => (item.value === 'care' ? { ...item, panel: inner } : item))} />
    }
    render(<Steps />)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(states()).toEqual([false, false, true])
    expect(document.activeElement).toBe(care())
  })

  /** The popup of a control in the first section: it is at the end of the page, and it goes away some time after a choice. */
  function Choice({ values, field = false }: { values: readonly string[]; field?: boolean }) {
    const [open, setOpen] = useState<readonly string[]>(['care'])
    const [popup, setPopup] = useState(false)
    const choose = () => {
      setOpen(values)
      setTimeout(() => setPopup(false), 60)
    }
    const panel = (
      <>
        <button type="button" onClick={() => setPopup(true)}>
          Method
        </button>
        {popup
          ? createPortal(
              <button type="button" autoFocus onClick={choose}>
                Post
              </button>,
              document.body,
            )
          : null}
      </>
    )
    return (
      <>
        <Sample value={open} onValueChange={setOpen} items={items.flatMap((item) => (item.value !== 'care' ? item : open.includes('gone') ? [] : { ...item, panel }))} />
        {field ? <input aria-label="Search" /> : null}
        <button type="button" onClick={() => setTimeout(() => setOpen(['returns']), 60)}>
          Save
        </button>
      </>
    )
  }
  /** The popup goes away at the end of the first part, and the browser draws some frames in the second part. */
  const settle = async () => {
    for (const ms of [120, 60]) await act(() => new Promise((resolve) => setTimeout(resolve, ms)))
  }

  it('accordion/focus-stays: a choice in a popup of the content closes the section, and its header gets the focus', async () => {
    const user = userEvent.setup()
    render(<Choice values={['returns']} />)
    await user.click(screen.getByRole('button', { name: 'Method' }))
    await user.keyboard('{Enter}')
    expect([states(), document.activeElement?.textContent]).toEqual([[false, false, true], 'Post'])
    await settle()
    expect(document.activeElement).toBe(care())
  })

  it('accordion/focus-stays: a choice in a popup of the content removes the section, and the header in its place gets the focus', async () => {
    const user = userEvent.setup()
    render(<Choice values={['gone']} />)
    await user.click(screen.getByRole('button', { name: 'Method' }))
    await user.keyboard('{Enter}')
    await settle()
    expect([screen.queryByRole('button', { name: /^Materials/ }), document.activeElement]).toEqual([null, delivery()])
  })

  it('accordion/focus-stays: the focus stays where the user or the app moved it after the choice', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Choice values={['returns']} field />)
    await user.click(screen.getByRole('button', { name: 'Method' }))
    await user.keyboard('{Enter}')
    screen.getByRole('textbox', { name: 'Search' }).focus()
    await settle()
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Search' }))
    unmount()
    // A press on the page takes the focus out of the section. The app closes the section some time later.
    render(<Choice values={['returns']} />)
    screen.getByRole('button', { name: 'Method' }).focus()
    act(() => screen.getByRole('button', { name: 'Method' }).blur())
    act(() => screen.getByRole('button', { name: 'Save' }).click())
    await settle()
    expect([states(), document.activeElement]).toEqual([[false, false, true], document.body])
  })

  it('accordion/focus-stays: the header of the section that closes gets the focus, also when its place changes', () => {
    const { rerender } = render(<Sample value={['delivery']} />)
    screen.getByRole('textbox', { name: 'Note' }).focus()
    rerender(<Sample value={[]} items={items.slice(1)} />)
    expect(document.activeElement).toBe(delivery())
  })

  it('accordion/focus-stays: the focus of the user does not move when a different section closes', async () => {
    const { rerender } = render(<Sample multiple value={['care', 'delivery']} />)
    const note = screen.getByRole('textbox', { name: 'Note' })
    note.focus()
    rerender(<Sample multiple value={['delivery']} />)
    expect(document.activeElement).toBe(note)
    // A press on a header keeps the focus on that header.
    await userEvent.setup().click(returns())
    rerender(<Sample multiple value={['returns']} />)
    expect(document.activeElement).toBe(returns())
  })

  it('accordion/focus-stays: when the section with the focus goes away, the next header gets the focus, or the last one', () => {
    const { rerender } = render(<Sample defaultValue={['delivery']} />)
    screen.getByRole('textbox', { name: 'Note' }).focus()
    rerender(<Sample items={items.filter((item) => item.value !== 'delivery')} />)
    expect(document.activeElement).toBe(returns())
    rerender(<Sample items={items.slice(0, 1)} />)
    expect(document.activeElement).toBe(care())
  })

  it('the ref, the id, the class, the description, and the data attributes are on the root', () => {
    const ref = createRef<HTMLDivElement>()
    const onFocus = vi.fn()
    const { container } = render(<Sample ref={ref} id="help" className="from-app" aria-describedby="note" data-testid="help" onFocus={onFocus} />)
    const root = container.firstElementChild as HTMLElement
    expect(ref.current).toBe(root)
    expect([root.id, root.getAttribute('aria-describedby'), root.dataset.testid, root.dataset.mono]).toEqual(['help', 'note', 'help', 'accordion'])
    expect(root.classList.contains('from-app')).toBe(true)
    act(() => care().focus())
    expect(onFocus).toHaveBeenCalledOnce()
  })

  it('accordion/no-direct-feedback: the accordion starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Sample />)
    await userEvent.setup().click(care())
    feedback.expectNone()
  })

  it('accordion/tv, accordion/car, accordion/watch, and accordion/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) expect(clause(id).classes).toEqual([id])
  })
})
