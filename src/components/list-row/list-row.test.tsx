// The tests of the List row. Each name starts with the id of a clause of ir/contracts/list-row.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, createRef, Fragment, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectTrigger, triggerProps } from '@monorithm/react/test/trigger'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge } from '@monorithm/react/components/badge'
import { Popover } from '@monorithm/react/components/popover'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { List, ListRow } from '.'

const contract = loadContract('list-row')
const sources = ['src/components/list-row/list-row.test.tsx', 'test/browser/list-row.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const order = { start: <Avatar decorative name="Sam Rivera" />, title: 'Sam Rivera', text: '#1048', code: true, value: '48.00', badge: <Badge tone="info">Paid</Badge> }
const RouterLink = (props: ComponentProps<'a'>) => <a {...props} data-router="yes" />

describe('List row', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('list-row/role: a link with a URL or with the link of a router, a button in each other case', () => {
    const { rerender } = render(<ListRow {...order} href="#1048" />)
    expect(screen.getByRole('link').getAttribute('href')).toBe('#1048')
    rerender(<ListRow {...order} render={<RouterLink href="#route" />} />)
    expect([screen.getByRole('link').getAttribute('href'), screen.getByRole('link').dataset.router]).toEqual(['#route', 'yes'])
    rerender(<ListRow {...order} />)
    expect(screen.getByRole('button').getAttribute('type')).toBe('button')
  })

  it('list-row/role: a row is the trigger of an overlay, and each attribute and each handler arrives at it', async () => {
    const props = triggerProps()
    const { unmount } = render(<ListRow {...props} />)
    // The title of a row is its text. Thus the attribute title does not come from it.
    screen.getByRole('button', { name: props.title }).title = props.title
    expectTrigger(screen.getByRole('button'), props)
    unmount()
    render(
      <Popover trigger={<ListRow title="Sequence" value="Newest first" />} title="Sequence of the orders">
        <p>Newest first</p>
      </Popover>,
    )
    const row = screen.getByRole('button', { name: 'Sequence Newest first' })
    await userEvent.click(row)
    expect(row.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('dialog', { name: 'Sequence of the orders' })).toBeTruthy()
  })

  it('list-row/one-target: the row holds one control, and axe finds no violation', async () => {
    const { container } = render(
      <List label="Orders">
        <ListRow {...order} href="#1048" />
        <ListRow {...order} title="Alex Kim" onClick={() => {}} chevron />
      </List>,
    )
    for (const item of screen.getAllByRole('listitem')) expect(item.querySelectorAll('a, button')).toHaveLength(1)
    expect(await violations(container)).toEqual([])
  })

  it('list-row/name: the title, the second line, the value, then the badge; the start part is decorative', () => {
    render(<ListRow {...order} href="#1048" />)
    expect(screen.getByRole('link', { name: 'Sam Rivera #1048 48.00 Paid' })).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('list-row/name: a part with no content is not in the row, and the number 0 is a value', () => {
    const { container, rerender } = render(<ListRow title="Alex Kim" start={null} text="" value={undefined} badge={false} />)
    const parts = () => [...container.querySelectorAll<HTMLElement>('[data-part]')].map((el) => el.dataset.part)
    expect(parts()).toEqual(['row', 'title'])
    rerender(<ListRow title="Open orders" value={0} />)
    expect(parts()).toEqual(['row', 'title', 'end', 'value'])
    expect(screen.getByRole('button', { name: 'Open orders 0' })).toBeTruthy()
  })

  it('list-row/list: the rows are the items of a list with its name', () => {
    const ref = createRef<HTMLUListElement>()
    const { rerender } = render(
      <List ref={ref} label="Orders" id="orders" className="order-1" data-testid="list">
        <ListRow title="Sam Rivera" />
        {null}
        <ListRow title="Alex Kim" />
      </List>,
    )
    const list = screen.getByRole('list', { name: 'Orders' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect([list === ref.current, list.id, list.classList.contains('order-1'), list.dataset.testid]).toEqual([true, 'orders', true, 'list'])
    rerender(
      <>
        <h2 id="title">Orders to send</h2>
        <List aria-labelledby="title">
          <ListRow title="Sam Rivera" />
        </List>
      </>,
    )
    expect(screen.getByRole('list', { name: 'Orders to send' })).toBeTruthy()
  })

  it('list-row/list: a row in a fragment is an item too, and each item has its own key', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <List label="Orders">
        <>
          <ListRow title="One" />
          <>
            <ListRow title="Two" />
          </>
        </>
        <Fragment key="group">
          <ListRow key="row" title="Three" />
        </Fragment>
        {[<ListRow key="row" title="Four" />]}
        {false}
      </List>,
    )
    expect(screen.getAllByRole('listitem').map((el) => within(el).getAllByRole('button').map((row) => row.textContent?.trim()))).toEqual([['One'], ['Two'], ['Three'], ['Four']])
    expect(errors.mock.calls).toEqual([])
    errors.mockRestore()
  })

  it('list-row/code: only an identifier has the code font', () => {
    const { container, rerender } = render(<ListRow title="Sam Rivera" text="#1048" code />)
    const text = () => container.querySelector('[data-part="text"]')?.className
    expect(text()).toContain('font-mono-code')
    rerender(<ListRow title="Sam Rivera" text="2 items" />)
    expect(text()).not.toContain('font-mono-code')
  })

  it('list-row/outline: the outline row has a chevron, and a plain row has none; the app can change this', () => {
    const { container, rerender } = render(<ListRow variant="outline" title="Delivery" />)
    const chevron = () => container.querySelector('[data-part="chevron"]')
    expect([container.querySelector<HTMLElement>('[data-mono="list-row"]')?.dataset.variant, chevron()?.getAttribute('aria-hidden')]).toEqual(['outline', 'true'])
    rerender(<ListRow title="Delivery" />)
    expect(chevron()).toBeNull()
    rerender(<ListRow title="Delivery" chevron />)
    expect(chevron()).toBeTruthy()
    rerender(<ListRow variant="outline" title="Delivery" chevron={false} />)
    expect(chevron()).toBeNull()
  })

  /** A list that the app updates while it is open. */
  const live = (names: string[]) => (
    <main>
      {names.length ? (
        <List label="Orders">
          {names.map((name) => (
            <ListRow key={name} title={name} />
          ))}
        </List>
      ) : null}
      <button type="button">Help</button>
    </main>
  )
  const focused = () => document.activeElement?.textContent?.trim()
  /** Each row goes away at its press. */
  function Presses() {
    const [names, setNames] = useState(['First', 'Second', 'Third'])
    return (
      <List label="Undo">
        {names.map((name) => (
          <ListRow key={name} title={name} onClick={() => setNames((old) => old.filter((one) => one !== name))} />
        ))}
      </List>
    )
  }

  it('list-row/focus-stays: the next row gets the focus, or the previous row, or the first new row', async () => {
    const { rerender } = render(live(['One', 'Two', 'Three']))
    screen.getByRole('button', { name: 'Two' }).focus()
    rerender(live(['One', 'Three']))
    await vi.waitFor(() => expect(focused()).toBe('Three'))
    // The row goes away because of its own press: with a key the next row gets the focus, with a pointer the list.
    const pressed = render(<Presses />)
    screen.getByRole('button', { name: 'First' }).focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(focused()).toBe('Second'))
    await userEvent.click(screen.getByRole('button', { name: 'Second' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('list', { name: 'Undo' })))
    pressed.unmount()
    screen.getByRole('button', { name: 'Three' }).focus()
    // A new row comes at the top, and the row before the focus also goes away.
    rerender(live(['New', 'One', 'Three', 'Four']))
    rerender(live(['Newer', 'New', 'Four']))
    await vi.waitFor(() => expect(focused()).toBe('Four'))
    rerender(live(['Newest', 'Newer', 'New']))
    await vi.waitFor(() => expect(focused()).toBe('New'))
    // All the rows are new.
    rerender(live(['Five', 'Six']))
    await vi.waitFor(() => expect(focused()).toBe('Five'))
    rerender(live([]))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
  })

  it('list-row/focus-stays: after a press with a pointer, the list gets the focus, and the app can select a better place', async () => {
    const matches = Element.prototype.matches
    // The browser does not show the focus ring after a press with a pointer.
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector !== ':focus-visible' && matches.call(this, selector)
    })
    const { rerender } = render(live(['One', 'Two']))
    screen.getByRole('button', { name: 'One' }).focus()
    rerender(live(['Two']))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('list')))
    screen.getByRole('button', { name: 'Two' }).focus()
    rerender(live(['Three']))
    screen.getByRole('button', { name: 'Help' }).focus()
    await Promise.resolve()
    expect(focused()).toBe('Help')
    spy.mockRestore()
  })

  it('list-row/disabled: a disabled button opens nothing, emits no moment, keeps its focus stop, and tells the cause', async () => {
    const events: MomentEvent[] = []
    const props = triggerProps()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <ListRow {...props} disabled disabledReason="The order is closed" />
      </MomentProvider>,
    )
    const row = screen.getByRole('button')
    row.title = props.title
    expectTrigger(row, props, { disabled: true })
    await userEvent.tab()
    expect(document.activeElement).toBe(row)
    await userEvent.keyboard('{Enter}')
    expect(events).toEqual([])
    expect([row.getAttribute('aria-disabled'), document.getElementById(row.getAttribute('aria-describedby') ?? '')?.textContent]).toEqual(['true', 'The order is closed'])
  })

  it('list-row/disabled: a disabled link has no URL and does not use the link of the router', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const { container, rerender } = render(<ListRow {...order} render={<RouterLink href="#1048" />} onClick={onClick} onKeyDown={onKeyDown} />)
    screen.getByRole('link').focus()
    rerender(<ListRow {...order} render={<RouterLink href="#1048" />} onClick={onClick} onKeyDown={onKeyDown} aria-describedby="note" disabled disabledReason="The order is closed" />)
    const row = screen.getByRole('link')
    expect([row.getAttribute('href'), row.dataset.router, row.getAttribute('aria-disabled'), row.tabIndex]).toEqual([null, undefined, 'true', 0])
    // The new element keeps the focus.
    expect(document.activeElement).toBe(row)
    await userEvent.click(row)
    await userEvent.keyboard('{Enter}')
    expect([onClick.mock.calls.length, onKeyDown.mock.calls.length]).toEqual([0, 0])
    expect(row.getAttribute('aria-describedby')?.split(' ')[0]).toBe('note')
    expect(await violations(container)).toEqual([])
  })

  it('list-row/moment: a press emits press before the app gets it, with the pointer and with the keyboard', async () => {
    const calls: string[] = []
    render(
      <MomentProvider onMoment={(e) => calls.push(`${e.source} ${e.moment}`)}>
        <ListRow {...order} href="#1048" onClick={() => calls.push('app')} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('link'))
    screen.getByRole('link').focus()
    await userEvent.keyboard('{Enter}')
    expect(calls).toEqual(['list-row press', 'app', 'list-row press', 'app'])
  })

  it('list-row/no-direct-feedback: a press starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<ListRow {...order} />)
    await userEvent.click(screen.getByRole('button'))
    feedback.expectNone()
  })

  it('list-row/role: a link has the attributes that the app gives, for example for a file or for a page of a different site', () => {
    render(
      <>
        <ListRow title="Label" href="/label.pdf" download="label.pdf" />
        <ListRow title="Courier" href="https://courier.example/track/7" target="_blank" rel="noreferrer" />
      </>,
    )
    const [file, site] = screen.getAllByRole<HTMLAnchorElement>('link')
    expect([file?.download, site?.target, site?.rel]).toEqual(['label.pdf', '_blank', 'noreferrer'])
  })

  it('the id, the class, the description, and the other attributes are on the row', () => {
    const ref = createRef<HTMLElement>()
    render(<ListRow title="Sam Rivera" href="#1048" ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'list-row'])
  })
})
