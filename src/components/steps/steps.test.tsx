// The tests of the Steps. Each name starts with the id of a clause of ir/contracts/steps.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Steps } from '.'

const contract = loadContract('steps')
const sources = ['src/components/steps/steps.test.tsx', 'test/browser/steps.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const steps = [{ label: 'Delivery' }, { label: 'Payment' }, { label: 'Confirm' }]
const items = () => screen.getAllByRole('listitem')

describe('Steps', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('steps/role: a list with its name and an item for each step, and axe finds no violation', async () => {
    const { container } = render(<Steps label="Checkout steps" steps={steps} current={1} />)
    const list = screen.getByRole('list', { name: 'Checkout steps' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    // Safari removes the role from a list with no bullets, thus the list has the role itself.
    expect(list.getAttribute('role')).toBe('list')
    expect(await violations(container)).toEqual([])
  })

  it('steps/state-text: assistive technology reads the number, the label, and the state', () => {
    render(<Steps label="Checkout steps" steps={steps} current={1} />)
    expect(items().map((el) => el.textContent)).toEqual(['1 Delivery, Completed', '2 Payment, Current step', '3 Confirm, Not completed'])
    expect(items().map((el) => el.getAttribute('aria-current'))).toEqual([null, 'step', null])
  })

  it('steps/state-text: the app gives the states in its language', () => {
    render(<Steps label="Checkout steps" steps={steps} current={1} doneLabel="Fait" currentLabel="En cours" upcomingLabel="Pas fait" />)
    expect(items().map((el) => el.textContent)).toEqual(['1 Delivery, Fait', '2 Payment, En cours', '3 Confirm, Pas fait'])
  })

  it('steps/state-text: the numbers have the digits of the locale', () => {
    render(<Steps label="Checkout steps" steps={steps} current={1} locale="ar-EG" />)
    expect(items().map((el) => el.textContent?.[0])).toEqual(['\u0661', '\u0662', '\u0663'])
  })

  it('steps/one-current: the steps before the current step are completed; at the end, all have the check', () => {
    const { container, rerender } = render(<Steps label="Checkout steps" steps={steps} current={0} />)
    const states = () => items().map((el) => el.dataset.state)
    expect(states()).toEqual(['current', 'upcoming', 'upcoming'])
    rerender(<Steps label="Checkout steps" steps={steps} current={3} />)
    expect(states()).toEqual(['done', 'done', 'done'])
    expect(container.querySelectorAll('[data-icon="check"]')).toHaveLength(3)
  })

  it('steps/control: the steps get no focus and emit no moment', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Steps label="Checkout steps" steps={steps} current={1} />
      </MomentProvider>,
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
    await userEvent.click(screen.getByText('Delivery'))
    expect(events).toEqual([])
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Steps label="Checkout steps" steps={steps} current={1} ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'steps'])
  })
})
