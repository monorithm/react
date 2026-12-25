// The tests of the Identity line. Each name starts with the id of a clause of ir/contracts/identity-line.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { IdentityLine } from '.'

const contract = loadContract('identity-line')
const sources = ['src/components/identity-line/identity-line.test.tsx', 'test/browser/identity-line.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')

describe('Identity line', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('identity-line/name-once: assistive technology does not read the avatar', async () => {
    const { container } = render(<IdentityLine name="Alex Kim" handle="@alexkim" />)
    expect(container.querySelector('[data-mono="avatar"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getAllByText('Alex Kim')).toHaveLength(1)
    expect(await violations(container)).toEqual([])
  })

  it('identity-line/name-once: with no content in the handle, only the name shows', () => {
    const { container, rerender } = render(<IdentityLine name="Alex Kim" handle="" />)
    expect(container.querySelector('[data-part="handle"]')).toBeNull()
    rerender(<IdentityLine name="Alex Kim" handle={false} />)
    expect(container.querySelector('[data-part="handle"]')).toBeNull()
  })

  it('identity-line/avatar: the size of the variant and the shape of the kind', () => {
    const { container, rerender } = render(<IdentityLine name="Alex Kim" />)
    const avatar = () => container.querySelector('[data-mono="avatar"]') as HTMLElement
    expect([avatar().dataset.size, avatar().dataset.variant]).toEqual(['xs', 'person'])
    rerender(<IdentityLine name="North Studio" kind="organization" variant="stacked" />)
    expect([avatar().dataset.size, avatar().dataset.variant]).toEqual(['md', 'organization'])
  })

  it('identity-line/verified: the sign comes after the name, and assistive technology reads its meaning', async () => {
    const { container, rerender } = render(<IdentityLine name="Alex Kim" handle="@alexkim" verified />)
    const sign = screen.getByRole('img', { name: 'Verified account' })
    const part = (name: string) => container.querySelector(`[data-part="${name}"]`) as HTMLElement
    const follows = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    expect([follows(part('name'), sign), follows(sign, part('handle')), part('name').contains(sign)]).toEqual([true, true, false])
    expect(part('name').textContent).toBe('Alex Kim')
    expect(await violations(container)).toEqual([])
    rerender(<IdentityLine name="Alex Kim" handle="@alexkim" />)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('identity-line/verified: the sign is a part of the name of a link, with the text of the app', async () => {
    const { container } = render(<IdentityLine name="North Studio" handle="@north" href="#north" verified verifiedLabel="Verified seller" />)
    // jsdom has no layout, and it removes the space before the sign. The browser test examines the full name.
    expect(screen.getByRole('link', { name: /^North Studio ?Verified seller @north$/ })).toBe(container.firstElementChild)
    expect(await violations(container)).toEqual([])
  })

  it('identity-line/link: the full line is one link with the name and the handle as its name', async () => {
    const { container } = render(<IdentityLine name="Alex Kim" handle="@alexkim" href="#alex" />)
    const link = screen.getByRole('link', { name: 'Alex Kim @alexkim' })
    expect(link.getAttribute('href')).toBe('#alex')
    expect(link).toBe(container.firstElementChild)
    expect(await violations(container)).toEqual([])
  })

  it('identity-line/link: the render prop gives the link of the router', () => {
    render(<IdentityLine name="Alex Kim" render={<a href="#route" data-router="yes" />} />)
    const link = screen.getByRole('link', { name: 'Alex Kim' })
    expect([link.getAttribute('href'), link.dataset.router, link.dataset.mono]).toEqual(['#route', 'yes', 'identity-line'])
  })

  it('identity-line/link: the link has the attributes that the app gives', () => {
    render(<IdentityLine name="Sam Rivera" href="https://people.example/sam" target="_blank" rel="noreferrer" />)
    const link = screen.getByRole<HTMLAnchorElement>('link')
    expect([link.target, link.rel]).toEqual(['_blank', 'noreferrer'])
  })

  it('identity-line/static: with no link, the line gets no focus', async () => {
    const { container } = render(<IdentityLine name="Alex Kim" />)
    expect(container.firstElementChild?.tagName).toBe('SPAN')
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('identity-line/moment: a link emits press at the release, and a static line emits none', async () => {
    const events: MomentEvent[] = []
    const onClick = vi.fn()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <IdentityLine name="Sam Rivera" onClick={onClick} />
        <IdentityLine name="Alex Kim" href="#alex" onClick={onClick} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByText('Sam Rivera'))
    expect(events).toEqual([])
    await userEvent.click(screen.getByRole('link'))
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'identity-line' }])
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('identity-line/no-direct-feedback: a press starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<IdentityLine name="Alex Kim" href="#alex" />)
    await userEvent.click(screen.getByRole('link'))
    feedback.expectNone()
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLElement>()
    render(<IdentityLine name="Alex Kim" ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'identity-line'])
  })
})
