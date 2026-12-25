// The tests of the Timeline. Each name starts with the id of a clause of ir/contracts/timeline.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Timeline } from '.'

const contract = loadContract('timeline')
const sources = ['src/components/timeline/timeline.test.tsx', 'test/browser/timeline.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const steps = [
  { label: 'Paid', date: '26 Oct, 09:14', dateTime: '2026-10-26T09:14' },
  { label: 'Processing', date: '26 Oct, 11:02' },
  { label: 'Shipped', date: '27 Oct, 08:30', note: 'with the courier' },
  { label: 'Delivered', date: 'Expected 28 Oct' },
]
const items = () => screen.getAllByRole('listitem')
const states = () => items().map((el) => el.dataset.state)

describe('Timeline', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('timeline/role: a list with its name and an item for each step, and axe finds no violation', async () => {
    const { container } = render(<Timeline label="Status of the order" steps={steps} current={2} />)
    const list = screen.getByRole('list', { name: 'Status of the order' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(4)
    // Safari removes the role from a list with no bullets, thus the list has the role itself.
    expect(list.getAttribute('role')).toBe('list')
    expect(await violations(container)).toEqual([])
  })

  it('timeline/state-text: assistive technology reads the state of each step', () => {
    const { rerender } = render(<Timeline label="Status" steps={steps} current={2} />)
    expect(items().map((el) => el.querySelector('[data-part="label"]')?.textContent)).toEqual([
      'Paid, Completed',
      'Processing, Completed',
      'Shipped, Current step',
      'Delivered, Not completed',
    ])
    expect(items().map((el) => el.getAttribute('aria-current'))).toEqual([null, null, 'step', null])
    rerender(<Timeline label="Status" steps={steps} current={0} doneLabel="Fait" currentLabel="En cours" upcomingLabel="Pas fait" />)
    expect(items()[0]?.textContent).toContain('Paid, En cours')
  })

  it('timeline/one-current: the steps before the current step are completed; at the end, no step is current', () => {
    const { rerender } = render(<Timeline label="Status" steps={steps} current={1} />)
    expect(states()).toEqual(['done', 'current', 'upcoming', 'upcoming'])
    rerender(<Timeline label="Status" steps={steps} current={4} />)
    expect(states()).toEqual(['done', 'done', 'done', 'done'])
  })

  it('timeline/date: each step shows its date, and the note comes after it', () => {
    const { container } = render(<Timeline label="Status" steps={steps} current={2} />)
    expect([...container.querySelectorAll('[data-part="date"]')].map((el) => el.textContent)).toEqual([
      '26 Oct, 09:14',
      '26 Oct, 11:02',
      '27 Oct, 08:30 \u00b7 with the courier',
      'Expected 28 Oct',
    ])
    expect(container.querySelector('time')?.getAttribute('datetime')).toBe('2026-10-26T09:14')
  })

  it('timeline/date: a note with no content shows no separator', () => {
    const notes = [false, '', null, undefined, 0]
    const { container } = render(<Timeline label="Status" steps={notes.map((note) => ({ label: 'Paid', date: '26 Oct', note }))} current={1} />)
    expect([...container.querySelectorAll('[data-part="date"]')].map((el) => el.textContent)).toEqual(['26 Oct', '26 Oct', '26 Oct', '26 Oct', '26 Oct \u00b7 0'])
  })

  it('timeline/confirmed: the timeline does not change its current step itself', () => {
    const { rerender } = render(<Timeline label="Status" steps={steps} current={2} />)
    rerender(<Timeline label="Status" steps={[...steps, { label: 'Closed', date: 'Expected 4 Nov' }]} current={2} />)
    expect(states()).toEqual(['done', 'done', 'current', 'upcoming', 'upcoming'])
  })

  it('timeline/control: the timeline gets no focus and emits no moment', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Timeline label="Status" steps={steps} current={2} />
      </MomentProvider>,
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
    await userEvent.click(items()[0] as HTMLElement)
    expect(events).toEqual([])
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLOListElement>()
    render(<Timeline label="Status" steps={steps} current={1} ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'timeline'])
  })
})
