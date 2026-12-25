// The tests of the Identity line. Each name starts with the id of a clause of ir/contracts/identity-line.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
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
    const { container } = render(<IdentityLine name="Ama Mensah" handle="@amamensah" />)
    expect(container.querySelector('[data-mono="avatar"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getAllByText('Ama Mensah')).toHaveLength(1)
    expect(await violations(container)).toEqual([])
  })

  it('identity-line/avatar: the size of the variant and the shape of the kind', () => {
    const { container, rerender } = render(<IdentityLine name="Ama Mensah" />)
    const avatar = () => container.querySelector('[data-mono="avatar"]') as HTMLElement
    expect([avatar().dataset.size, avatar().dataset.variant]).toEqual(['xs', 'person'])
    rerender(<IdentityLine name="North Studio" kind="organization" variant="stacked" />)
    expect([avatar().dataset.size, avatar().dataset.variant]).toEqual(['md', 'organization'])
  })

  it('identity-line/link: the full line is one link with the name and the handle as its name', async () => {
    const { container } = render(<IdentityLine name="Ama Mensah" handle="@amamensah" href="#ama" />)
    const link = screen.getByRole('link', { name: 'Ama Mensah @amamensah' })
    expect(link.getAttribute('href')).toBe('#ama')
    expect(link).toBe(container.firstElementChild)
    expect(await violations(container)).toEqual([])
  })

  it('identity-line/link: the render prop gives the link of the router', () => {
    render(<IdentityLine name="Ama Mensah" render={<a href="#route" data-router="yes" />} />)
    const link = screen.getByRole('link', { name: 'Ama Mensah' })
    expect([link.getAttribute('href'), link.dataset.router, link.dataset.mono]).toEqual(['#route', 'yes', 'identity-line'])
  })

  it('identity-line/static: with no link, the line gets no focus', async () => {
    const { container } = render(<IdentityLine name="Ama Mensah" />)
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
        <IdentityLine name="Ama Mensah" href="#ama" onClick={onClick} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByText('Sam Rivera'))
    expect(events).toEqual([])
    await userEvent.click(screen.getByRole('link'))
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'identity-line' }])
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('identity-line/no-direct-feedback: a press starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<IdentityLine name="Ama Mensah" href="#ama" />)
    await userEvent.click(screen.getByRole('link'))
    expect(vibrate).not.toHaveBeenCalled()
  })
})
