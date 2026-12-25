// The tests of the Text. Each name starts with the id of a clause of ir/contracts/text.json. The browser test
// (test/browser/text.browser.test.tsx) measures the sizes, the colors, the targets, and the lines. The browser test of the
// type scale (test/browser/type.browser.test.tsx) measures the letter spacing and the scripts.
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
import { Heading, Text, TextLink } from '.'

const contract = loadContract('text')
const sources = ['src/components/text/text.test.tsx', 'test/browser/text.browser.test.tsx', 'test/browser/type.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')

describe('Text', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('text/heading: the level gives the element, and the size is a separate choice', () => {
    render(
      <>
        <Heading level={1}>Overview</Heading>
        <Heading level={2}>Orders</Heading>
        <Heading level={3} variant="title-1">
          Large
        </Heading>
        <Heading level={1} variant="title-3">
          Small
        </Heading>
      </>,
    )
    const variant = (level: number, name: string) => screen.getByRole('heading', { level, name }).dataset.variant
    expect(variant(1, 'Overview')).toBe('title-1')
    expect(variant(2, 'Orders')).toBe('title-3')
    expect(variant(3, 'Large')).toBe('title-1')
    expect(variant(1, 'Small')).toBe('title-3')
  })

  it('text/heading: axe finds no violation in a page with headings, texts, and links', async () => {
    const { container } = render(
      <main>
        <Heading level={1}>Overview</Heading>
        <Text color="secondary">
          Read the <TextLink href="#terms">terms</TextLink> before you <Text inline strong>send</Text> the order.
        </Text>
        <Heading level={2}>Orders</Heading>
        <TextLink href="#orders" standalone>
          View all
        </TextLink>
      </main>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('text/scale: a text is a paragraph in the body style, and an inline text takes the style of the text around it', () => {
    render(
      <Text>
        Sign in to buy <Text inline>the bag</Text>
      </Text>,
    )
    const outer = screen.getByText(/Sign in/)
    const inner = screen.getByText('the bag')
    expect([outer.tagName, outer.dataset.variant]).toEqual(['P', 'body'])
    expect([inner.tagName, inner.dataset.variant]).toEqual(['SPAN', undefined])
    // No class of the size, of the weight, or of the color: the text around it gives them.
    expect(inner.className).not.toMatch(/text-mono|font-mono/)
  })

  it('text/direction: the attributes, the class, and the ref arrive at the element', () => {
    const text = createRef<HTMLElement>()
    const heading = createRef<HTMLHeadingElement>()
    const link = createRef<HTMLElement>()
    render(
      <>
        <Heading ref={heading} level={2} id="orders" className="order-1" data-test="a" dir="rtl">
          Orders
        </Heading>
        <Text ref={text} id="count" className="order-2" data-test="b" role="status" aria-live="polite">
          3 orders
        </Text>
        <TextLink ref={link} id="all" className="order-3" data-test="c" href="#all" aria-describedby="count" target="_blank" rel="noreferrer">
          View all
        </TextLink>
      </>,
    )
    expect([heading.current?.id, heading.current?.dataset.test, heading.current?.dir]).toEqual(['orders', 'a', 'rtl'])
    expect([text.current?.id, text.current?.dataset.test, text.current?.getAttribute('role')]).toEqual(['count', 'b', 'status'])
    expect([link.current?.id, link.current?.dataset.test, link.current?.getAttribute('aria-describedby')]).toEqual(['all', 'c', 'count'])
    expect([link.current?.getAttribute('target'), link.current?.getAttribute('rel')]).toEqual(['_blank', 'noreferrer'])
    expect([heading, text, link].map((r, i) => r.current?.classList.contains(`order-${i + 1}`))).toEqual([true, true, true])
  })

  it('text/link-sign: the render prop gives the link of the router', () => {
    render(<TextLink render={<a href="#route" data-router="yes" />}>Terms</TextLink>)
    const link = screen.getByRole('link', { name: 'Terms' })
    expect([link.getAttribute('href'), link.dataset.router, link.dataset.mono]).toEqual(['#route', 'yes', 'text'])
    expect(link.className.split(' ')).toContain('underline')
  })

  it('text/link-sign: the types permit a link only with a page', () => {
    // @ts-expect-error With no page, the keyboard and assistive technology find no link.
    const element = <TextLink>Terms</TextLink>
    expect(element.props.href).toBeUndefined()
    // An app can calculate the place of the link. Only a link in a bar has a color.
    const places = [true, false].map((alone) => (
      <TextLink key={String(alone)} href="#terms" standalone={alone}>
        Terms
      </TextLink>
    ))
    const colored = (
      // @ts-expect-error A link in a text has the accent color.
      <TextLink href="#terms" color="secondary">
        Terms
      </TextLink>
    )
    expect([places.length, colored.props.color]).toEqual([2, 'secondary'])
  })

  it('text/focus: only the link is in the focus order', async () => {
    render(
      <>
        <Heading level={1}>Overview</Heading>
        <Text>A text</Text>
        <TextLink href="#terms">Terms</TextLink>
      </>,
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Terms' }))
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('text/moment: a press on a link emits press before the handler; a text and a heading emit nothing', async () => {
    const events: string[] = []
    const onMoment = (event: MomentEvent) => events.push(`${event.source}/${event.moment}`)
    const onClick = vi.fn(() => events.push('click'))
    render(
      <MomentProvider onMoment={onMoment}>
        <Heading level={1}>Overview</Heading>
        <Text>A text</Text>
        <TextLink href="#terms" onClick={onClick}>
          Terms
        </TextLink>
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByText('Overview'))
    await user.click(screen.getByText('A text'))
    expect(events).toEqual([])
    await user.click(screen.getByRole('link', { name: 'Terms' }))
    expect(events).toEqual(['text/press', 'click'])
    await user.keyboard('{Enter}')
    expect(events).toEqual(['text/press', 'click', 'text/press', 'click'])
  })

  it('text/no-direct-feedback: a press on a link starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<TextLink href="#terms">Terms</TextLink>)
    await userEvent.click(screen.getByRole('link', { name: 'Terms' }))
    feedback.expectNone()
  })
})
