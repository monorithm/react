// The tests of the Badge. Each name starts with the id of a clause of ir/contracts/badge.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Badge, BadgeCount, type BadgeLook } from '.'

const contract = loadContract('badge')
const sources = ['src/components/badge/badge.test.tsx', 'test/browser/badge.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
/** The look of each variant of the contract. */
const looks = {
  neutral: { tone: 'neutral' },
  outline: { variant: 'outline' },
  info: { tone: 'info' },
  success: { tone: 'success' },
  warning: { tone: 'warning' },
  danger: { tone: 'danger' },
  highlight: { tone: 'highlight' },
} satisfies Record<string, BadgeLook>

describe('Badge', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('badge/label: the badge shows its status as a text, and axe finds no violation', async () => {
    const { container } = render(
      <p>
        {Object.entries(looks).map(([name, look]) => (
          <Badge key={name} {...look} dot>
            {name}
          </Badge>
        ))}
        <BadgeCount value={12} />
      </p>,
    )
    expect(screen.getByText('success')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('badge/solid: only a count has the accent fill', () => {
    const { container } = render(
      <>
        {Object.entries(looks).map(([name, look]) => (
          <Badge key={name} {...look}>
            {name}
          </Badge>
        ))}
        <BadgeCount value={3} />
      </>,
    )
    const fills = [...container.querySelectorAll('[data-mono="badge"]')].map((el) => el.className.split(' ').includes('bg-mono-accent'))
    expect(fills).toEqual([false, false, false, false, false, false, false, true])
  })

  it('badge/variant: the badge tells its signal, and an outline badge has none', () => {
    const { container } = render(
      <>
        <Badge>New</Badge>
        <Badge tone="danger">Late</Badge>
        <Badge variant="outline">Draft</Badge>
      </>,
    )
    expect([...container.children].map((el) => [(el as HTMLElement).dataset.variant, (el as HTMLElement).dataset.tone])).toEqual([
      ['soft', 'neutral'],
      ['soft', 'danger'],
      ['outline', undefined],
    ])
    // @ts-expect-error badge/outline: an outline badge has no signal.
    const both = <Badge variant="outline" tone="danger">Draft</Badge>
    expect(both.props.variant).toBe('outline')
  })

  it('badge/dot: assistive technology does not read the dot, and a badge has no dot by default', () => {
    const { container, rerender } = render(<Badge>Paid</Badge>)
    expect(container.querySelector('[data-part="dot"]')).toBeNull()
    rerender(<Badge dot>Paid</Badge>)
    expect(container.querySelector('[data-part="dot"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('badge/control: a badge gets no focus and emits no moment', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Badge>Paid</Badge>
        <BadgeCount value={3} />
      </MomentProvider>,
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
    await userEvent.click(screen.getByText('Paid'))
    expect(events).toEqual([])
  })

  it('badge/count: a count is new by default, and a quiet count has the selected fill', () => {
    const { container } = render(<BadgeCount value={24} max={99} variant="quiet" label={(n) => `${n} products`} />)
    expect((container.firstElementChild as HTMLElement).className).toContain('bg-mono-selected')
    expect((container.firstElementChild as HTMLElement).className).toContain('tabular-nums')
  })

  it('badge/count-max: a count stops at its maximum and shows a plus sign', () => {
    const { container, rerender } = render(<BadgeCount value={9} />)
    const shown = () => container.querySelector('[data-part="count"]')?.textContent
    expect(shown()).toBe('9')
    rerender(<BadgeCount value={10} />)
    expect(shown()).toBe('9+')
    rerender(<BadgeCount value={99} max={99} />)
    expect(shown()).toBe('99')
    rerender(<BadgeCount value={100} max={99} />)
    expect(shown()).toBe('99+')
    rerender(<BadgeCount value={12} locale="ar-EG" />)
    expect(shown()).toBe('\u0669+')
  })

  it('badge/count-name: assistive technology reads the full number and its meaning', () => {
    const { container, rerender } = render(<BadgeCount value={12} />)
    expect(screen.getByText('12 new')).toBeTruthy()
    expect(container.querySelector('[data-part="count"]')?.getAttribute('aria-hidden')).toBe('true')
    rerender(<BadgeCount value={12} label={(n) => `${n} unread messages`} />)
    expect(screen.getByText('12 unread messages')).toBeTruthy()
    // A quiet count is a number that is not new. Its default name does not tell that the items are new.
    rerender(<BadgeCount value={1200} variant="quiet" locale="en" />)
    expect(container.querySelector('.sr-only')?.textContent).toBe('1,200')
    rerender(<BadgeCount value={12} decorative />)
    expect((container.firstElementChild as HTMLElement).getAttribute('aria-hidden')).toBe('true')
  })

  it('badge/count-zero: a count of zero does not show', () => {
    const { container } = render(<BadgeCount value={0} />)
    expect(container.innerHTML).toBe('')
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLSpanElement>()
    render(<Badge ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root">Paid</Badge>)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'badge'])
  })

  it('the attributes of the count are on its root', () => {
    render(<BadgeCount value={3} id="two" className="order-2" aria-describedby="note" data-testid="count" />)
    const root = screen.getByTestId('count')
    expect([root.id, root.classList.contains('order-2'), root.getAttribute('aria-describedby'), root.dataset.variant]).toEqual(['two', true, 'note', 'count'])
  })
})
