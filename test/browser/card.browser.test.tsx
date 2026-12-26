// @vitest-environment node
// The browser test of the Card: the real CSS in a real Chrome. It measures the clauses that jsdom cannot compute: the
// surface and the ring in each theme, the radius of each density, the padding, the gaps, the target of the full card,
// the nested controls, the focus ring, the hover, the press, the skeleton, the direction, and the motion. Each test
// name starts with the id of a clause of ir/contracts/card.json.
import type { Browser, BrowserContext, Page } from 'playwright-core'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Card } from '@monorithm/react/components/card/card'
import { CardBody } from '@monorithm/react/components/card/card.body'
import { CardChart } from '@monorithm/react/components/card/card.chart'
import { CardFooter } from '@monorithm/react/components/card/card.footer'
import { CardHeader } from '@monorithm/react/components/card/card.header'
import { CardMedia } from '@monorithm/react/components/card/card.media'
import { CardStat } from '@monorithm/react/components/card/card.stat'
import { Badge } from '@monorithm/react/components/badge/badge'
import { Button } from '@monorithm/react/components/button/button'
import { ChartSparkline } from '@monorithm/react/components/chart'
import { IconButton } from '@monorithm/react/components/icon-button/icon-button'
import { type Client, openClient } from './bundle'
import { contrast } from './contrast'
import { misfits } from './fits'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page
/** A context with touch and no hover: the media of a phone. */
let phoneContext: BrowserContext
let phone: Page

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>)
const Dot = () => (
  <svg viewBox="0 0 16 16">
    <circle cx="8" cy="8" r="2" />
  </svg>
)
/** A photo of 300 x 150 px: an empty GIF with the size attributes. */
const photo = <img alt="A blue scarf" width={300} height={150} src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" />

const basic = (
  <Card className="basic">
    <CardHeader
      level={3}
      title="Orders"
      action={
        <>
          <IconButton className="edit" label="Edit" icon={<Dot />} />
          <IconButton className="share" label="Share" icon={<Dot />} />
        </>
      }
    />
    <CardBody>Twelve orders wait for the shipment.</CardBody>
    <CardFooter>
      <Button className="all">View all</Button>
    </CardFooter>
  </Card>
)
const stat = (
  <Card variant="stat" className="stat">
    <CardStat level={3} label="Total sales" value="1,240.00" change="+8%" period="compared to the last 30 days" />
  </Card>
)
const trend = (
  <Card variant="stat" className="stat">
    <CardStat level={3} label="Visits" value="18,420" trend={<ChartSparkline label="Visits increased" values={[610, 640, 600, 820]} />} change="+8%" period="in the last 30 days" />
  </Card>
)
const content = (
  <Card variant="content" href="#product-opened" className="content">
    <CardMedia counter="Photo 1 of 4" badge="New">
      {photo}
    </CardMedia>
    <CardHeader level={3} title="Kente scarf" action={<IconButton className="save" label="Save" icon={<Dot />} />} />
    <CardBody>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="price">120.00</span>
        <Badge className="stock" tone="success">
          In stock
        </Badge>
      </div>
    </CardBody>
  </Card>
)
/** An interactive card with a nested control. The center of the card is on the body, not on a control. */
const link = (name: string, extra?: ReactNode) => (
  <Card href={`#${name}-opened`} className="link">
    <CardHeader level={3} title={`Order ${name}`} action={<IconButton className="more" label="More options" icon={<Dot />} />} />
    <CardBody>Two items for the shipment to the store, with the receipt.</CardBody>
    {extra}
  </Card>
)
const chart = (
  <Card variant="chart" className="chart">
    <CardHeader
      level={3}
      title="Revenue"
      info={<IconButton className="info" size="sm" label="About the revenue" icon={<Dot />} />}
      legend={<span className="legend">This year</span>}
    />
    <CardChart alternative="January 120, February 140">
      <div className="plot" style={{ height: 80 }} />
    </CardChart>
  </Card>
)

beforeAll(async () => {
  const body = [
    // The first cell has the first focusable element: the focus test presses Tab one time.
    cell('focus', 'data-density="pointer"', html(link('first'))),
    ...(['pointer', 'touch'] as const).map((d) => cell(`density-${d}`, `data-density="${d}"`, html(<>{basic}{stat}{content}</>))),
    ...(['dark', 'light'] as const).map((t) => cell(`theme-${t}`, `data-theme="${t}" data-density="pointer"`, html(<>{basic}{link(t)}</>))),
    cell(
      'large',
      'data-density="pointer"',
      html(
        <Card size="lg">
          <CardBody>Large</CardBody>
        </Card>,
      ),
    ),
    ...(['pointer', 'touch'] as const).map((d) => cell(`trend-${d}`, `data-density="${d}"`, html(<>{stat}{trend}</>))),
    cell('trend-rtl', 'data-density="pointer" dir="rtl"', html(trend)),
    // A card that is not as wide as its amount, and a change that has no space next to its period.
    cell(
      'minus',
      'data-density="pointer"',
      html(
        ['-$12,345,678.00', '-\u20ac12,345,678.00', '\u20ac\u00a0-12.345.678,00', '-12.5% (-$12,400.00)', '-$120.00\u2013-$240.00', '-$1,200\u2013$2,400', '-$1,240/month'].map((amount) => (
          <Card key={amount} variant="stat" className="stat">
            <CardStat level={3} label="Refunds" value={amount} change={amount} period="this week" />
          </Card>
        )),
      ),
    ),
    cell('trend-narrow', 'data-density="touch"', html(<div style={{ width: 150 }}>{trend}</div>)),
    cell(
      'trend-full',
      'data-density="pointer"',
      html(
        <Card variant="stat" className="stat">
          <CardStat level={3} label="Visits" value="18,420" trend={<ChartSparkline label="Visits increased" values={[610, 640, 600, 820]} className="h-12 w-full" />} />
        </Card>,
      ),
    ),
    ...(['ltr', 'rtl'] as const).map((dir) => cell(`dir-${dir}`, `data-density="pointer" dir="${dir}"`, html(<>{content}{basic}{stat}</>))),
    cell(
      'disabled',
      'data-density="pointer"',
      html(
        <Card href="#disabled-opened" disabled disabledReason="The order is archived">
          <CardHeader level={3} title="Order 7" />
          <CardBody>Archived</CardBody>
        </Card>,
      ),
    ),
    cell(
      'loading',
      'data-density="pointer"',
      html(
        <>
          {[false, true].map((loading) => (
            <Card key={String(loading)} href="#loading-opened" loading={loading} className={loading ? 'busy' : 'loaded'}>
              <CardHeader level={3} title="Order 9" action={<IconButton label="More" icon={<Dot />} />} />
              <CardBody>Three items</CardBody>
            </Card>
          ))}
        </>,
      ),
    ),
    cell('chart', 'data-density="pointer"', html(chart)),
    // card/inner-radius: a card radius of 24 px gives an inner radius of 24 - 16 = 8 px.
    cell('inner', 'data-density="pointer" style="--mono-radius-lg:24px"', html(chart)),
    cell(
      'target-touch',
      'data-density="touch"',
      html(
        <Card href="#touch-opened">
          <CardHeader level={3} title="Order 3" action={<IconButton className="small" size="sm" label="Share" icon={<Dot />} />} />
          <CardBody>One item</CardBody>
        </Card>,
      ),
    ),
    cell(
      'reduced',
      'data-density="pointer" data-motion="reduced"',
      html(
        <>
          {link('reduced')}
          <Card loading className="busy">
            <CardHeader level={3} title="Order 10" />
          </Card>
        </>,
      ),
    ),
  ].join('')
  ;({ browser, page } = await openPage(body))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  phoneContext = await browser.newContext({ hasTouch: true })
  phone = await phoneContext.newPage()
  await phone.setContent(await page.content())
}, 60_000)

afterAll(async () => {
  await browser?.close()
})

/** Scrolls the element into view, puts the pointer down at its center, and waits for the end of the transitions. */
async function pressAt(p: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number }> {
  await p.locator(selector).first().scrollIntoViewIfNeeded()
  const rest = await box(p, selector)
  await p.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2)
  await p.mouse.down()
  await p.waitForTimeout(250)
  return rest
}

/** Moves the pointer away and releases it: no click, thus no link opens. */
async function release(p: Page) {
  await p.mouse.move(0, 0)
  await p.mouse.up()
  await p.waitForTimeout(250)
}

/** The element at a point: its closest link or button, by its label or its text. */
const hitAt = (p: Page, x: number, y: number) =>
  p.evaluate(([px, py]) => {
    const el = document.elementFromPoint(px as number, py as number)?.closest('a, button')
    return el ? (el.getAttribute('aria-label') ?? el.textContent) : null
  }, [x, y])

/** Scrolls the element into view and gives its box in the viewport. */
async function shown(p: Page, selector: string) {
  await p.locator(selector).first().scrollIntoViewIfNeeded()
  return box(p, selector)
}

/** Moves the pointer to the center of the element. A hover by Playwright waits for the element, and the ::after of the
 * target covers the parts of an interactive card. */
async function pointAt(p: Page, selector: string) {
  const b = await shown(p, selector)
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await p.waitForTimeout(250)
}

const ring = (p: Page, selector: string) => style(p, selector, 'border-top-color', '::after')

describe('Card in Chrome', () => {
  // The first test: a press in a later test moves the focus.
  it('card/focus: Tab shows the ring on the full card: 2 px in the ring color, 2 px from the edge, with the card radius', async () => {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Order first')
    const s = '#focus [data-mono="card"]'
    expect(await style(page, s, 'outline-style')).toBe('solid')
    expect(await style(page, s, 'outline-width')).toBe('2px')
    expect(await style(page, s, 'outline-offset')).toBe('2px')
    expect(await style(page, s, 'outline-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, s, 'border-top-left-radius')).toBe('12px')
    expect(await style(page, '#focus [data-part="target"]', 'outline-style')).toBe('none')
  })

  it('card/nested-control: the next Tab goes to the control in the card, after the focus stop of the card', async () => {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('More options')
    // The ring of the card shows only for the focus of the card.
    expect(await style(page, '#focus [data-mono="card"]', 'outline-style')).toBe('none')
  })

  it('card/surface: the surface fill and a ring of 1 px in the line color, in the two themes', async () => {
    for (const [t, fill, line] of [
      ['dark', 'rgb(20, 20, 20)', 'rgb(46, 46, 46)'],
      ['light', 'rgb(255, 255, 255)', 'rgb(224, 224, 224)'],
    ] as const) {
      for (const s of [`#theme-${t} .basic`, `#theme-${t} .link`]) {
        expect(await style(page, s, 'background-color')).toBe(fill)
        expect(await style(page, s, 'border-top-width', '::after')).toBe('1px')
        expect(await style(page, s, 'border-top-style', '::after')).toBe('solid')
        expect(await ring(page, s)).toBe(line)
      }
    }
  })

  it('card/surface: the ring is on the inner side of the edge and does not change the size of the card', async () => {
    const c = await box(page, '#theme-dark .basic')
    const r = await page.locator('#theme-dark .basic').evaluate((el) => {
      const a = getComputedStyle(el, '::after')
      return [a.position, a.top, a.left, a.right, a.bottom, getComputedStyle(el).borderTopWidth]
    })
    expect(r).toEqual(['absolute', '0px', '0px', '0px', '0px', '0px'])
    const h = await box(page, '#theme-dark .basic [data-part="header"]')
    expect([h.x - c.x, h.y - c.y, c.width - h.width]).toEqual([16, 16, 32])
    expect(c.width).toBe(320 - 16)
  })

  it('card/no-shadow: a card has no shadow, at rest, at hover, and at the press', async () => {
    for (const s of ['#theme-dark .basic', '#theme-light .basic', '#density-pointer .stat', '#density-pointer .content', '#chart .chart']) {
      expect(await style(page, s, 'box-shadow')).toBe('none')
    }
    const s = '#theme-dark .link'
    await pointAt(page, `${s} [data-part="body"]`)
    expect(await style(page, s, 'box-shadow')).toBe('none')
    await pressAt(page, s)
    expect(await style(page, s, 'box-shadow')).toBe('none')
    await release(page)
  })

  it('card/density: the radius is 12 px for pointer and 14 px for touch; the padding and the gaps do not change', async () => {
    for (const [d, radius] of [
      ['pointer', '12px'],
      ['touch', '14px'],
    ] as const) {
      const s = `#density-${d} .basic`
      expect(await style(page, s, 'border-top-left-radius')).toBe(radius)
      expect(await style(page, s, 'border-bottom-right-radius')).toBe(radius)
      expect(await style(page, s, 'border-top-left-radius', '::after')).toBe(radius)
      for (const side of ['top', 'right', 'bottom', 'left']) expect(await style(page, s, `padding-${side}`)).toBe('16px')
      expect(await style(page, s, 'row-gap')).toBe('24px')
      expect(await style(page, `${s} [data-part="header"]`, 'column-gap')).toBe('12px')
      expect(await style(page, `${s} [data-part="actions"]`, 'column-gap')).toBe('8px')
    }
  })

  it('card/padding: 16 px on each side; a large card has 20 px', async () => {
    for (const side of ['top', 'right', 'bottom', 'left']) {
      expect(await style(page, '#theme-dark .link', `padding-${side}`)).toBe('16px')
      expect(await style(page, '#large [data-mono="card"]', `padding-${side}`)).toBe('20px')
    }
    const c = await box(page, '#large [data-mono="card"]')
    const b = await box(page, '#large [data-part="body"]')
    expect([b.x - c.x, b.y - c.y]).toEqual([20, 20])
  })

  it('card/inner-radius: the photo at the top edge has the card radius at the top corners', async () => {
    for (const [d, radius] of [
      ['pointer', '12px'],
      ['touch', '14px'],
    ] as const) {
      const s = `#density-${d} .content [data-part="media"]`
      expect(await style(page, s, 'border-top-left-radius')).toBe(radius)
      expect(await style(page, s, 'border-top-right-radius')).toBe(radius)
      expect(await style(page, s, 'border-bottom-left-radius')).toBe('0px')
      const c = await box(page, `#density-${d} .content`)
      const m = await box(page, s)
      expect([m.x, m.y, m.width]).toEqual([c.x, c.y, c.width])
    }
  })

  it('card/inner-radius: a part has the card radius minus the padding, and not less than 0', async () => {
    // 24 - 16 = 8 px. With the radius of the language (12 - 16), the inner radius is 0.
    expect(await style(page, '#inner [data-part="chart"]', 'border-top-left-radius')).toBe('8px')
    expect(await style(page, '#chart [data-part="chart"]', 'border-top-left-radius')).toBe('0px')
  })

  it('card/sections: the gap between two sections is 24 px', async () => {
    const h = await box(page, '#density-pointer .basic [data-part="header"]')
    const b = await box(page, '#density-pointer .basic [data-part="body"]')
    const f = await box(page, '#density-pointer .basic [data-part="footer"]')
    expect(b.y - (h.y + h.height)).toBe(24)
    expect(f.y - (b.y + b.height)).toBe(24)
    const m = await box(page, '#density-pointer .content [data-part="media"]')
    const t = await box(page, '#density-pointer .content [data-part="header"]')
    expect(t.y - (m.y + m.height)).toBe(24)
  })

  it('card/header: the title at the start side, the actions at the end side, on one line, with the gaps', async () => {
    const c = await box(page, '#dir-ltr .basic')
    const t = await box(page, '#dir-ltr .basic [data-part="title"]')
    const e = await box(page, '#dir-ltr .basic .edit')
    const s = await box(page, '#dir-ltr .basic .share')
    expect(t.x - c.x).toBe(16)
    expect(c.x + c.width - (s.x + s.width)).toBe(16)
    expect(e.x - (t.x + t.width)).toBeGreaterThanOrEqual(12)
    expect(s.x - (e.x + e.width)).toBe(8)
    expect(Math.abs(t.y + t.height / 2 - (e.y + e.height / 2))).toBeLessThan(1)
  })

  it('card/title: title-3 in the strong text color, with the strong weight: 16 px for pointer, 17 px for touch', async () => {
    for (const [d, size] of [
      ['pointer', '16px'],
      ['touch', '17px'],
    ] as const) {
      const s = `#density-${d} .basic [data-part="title"]`
      expect(await style(page, s, 'font-size')).toBe(size)
      expect(await style(page, s, 'font-weight')).toBe('500')
      expect(await style(page, s, 'color')).toBe('rgb(245, 245, 245)')
    }
    expect(await style(page, '#theme-light .basic [data-part="title"]', 'color')).toBe('rgb(10, 10, 10)')
    // The link of an interactive card has the look of the title.
    const target = '#theme-dark .link [data-part="target"]'
    expect(await style(page, target, 'font-size')).toBe('16px')
    expect(await style(page, target, 'color')).toBe('rgb(245, 245, 245)')
    expect(await style(page, target, 'text-decoration-line')).toBe('none')
  })

  it('card/one-target: a point on the body, on the photo, or on the empty area presses the target of the card', async () => {
    const m = await shown(page, '#density-pointer .content [data-part="media"]')
    expect(await hitAt(page, m.x + m.width / 2, m.y + m.height / 2)).toBe('Kente scarf')
    const c = await shown(page, '#theme-dark .link')
    const b = await box(page, '#theme-dark .link [data-part="body"]')
    expect(await hitAt(page, b.x + b.width / 2, b.y + b.height / 2)).toBe('Order dark')
    expect(await hitAt(page, c.x + 4, c.y + c.height - 4)).toBe('Order dark')
    // A click on the body opens the page of the link.
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    expect(await page.evaluate(() => location.hash)).toBe('#dark-opened')
  })

  it('card/nested-control: a control in the card is a separate target; a press on it does not open the page', async () => {
    await page.evaluate(() => {
      location.hash = ''
    })
    const m = await shown(page, '#theme-light .link .more')
    expect(await hitAt(page, m.x + m.width / 2, m.y + m.height / 2)).toBe('More options')
    await page.mouse.click(m.x + m.width / 2, m.y + m.height / 2)
    expect(await page.evaluate(() => location.hash)).toBe('')
    const f = await shown(page, '#density-pointer .basic .all')
    expect(await hitAt(page, f.x + f.width / 2, f.y + f.height / 2)).toBe('View all')
  })

  it('card/nested-target: a control in the card has the minimum target of the density; a point past its edge presses it', async () => {
    expect(await style(page, '#target-touch .small', 'height', '::after')).toBe('44px')
    expect(await style(page, '#target-touch .small', 'width', '::after')).toBe('44px')
    // For pointer, the box of the icon button (32 px) is more than the minimum target (24 px).
    const e = await box(page, '#density-pointer .basic .edit')
    expect([e.width, e.height]).toEqual([32, 32])
    const s = await shown(page, '#target-touch .small')
    expect(s.height).toBe(36)
    expect(await hitAt(page, s.x + s.width / 2, s.y - 3)).toBe('Share')
  })

  it('card/hover: at hover, the ring of an interactive card changes to the strong line color in 150 ms', async () => {
    const s = '#theme-dark .link'
    expect(await style(page, s, 'transition-duration', '::after')).toBe('0.15s')
    expect(await style(page, s, 'transition-property', '::after')).toBe('border-color')
    await pointAt(page, `${s} [data-part="body"]`)
    expect(await ring(page, s)).toBe('rgb(72, 72, 72)')
    // The hover of a nested control is not the hover of the card.
    await pointAt(page, `${s} .more`)
    expect(await ring(page, s)).toBe('rgb(46, 46, 46)')
    await page.mouse.move(0, 0)
  })

  it('card/hover: a device with no hover shows no hover state', async () => {
    expect(await phone.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true)
    const s = '#theme-dark .link'
    await pointAt(phone, `${s} [data-part="body"]`)
    expect(await ring(phone, s)).toBe('rgb(46, 46, 46)')
  })

  it('card/static: a static card has no focus stop, no hover state, and no pressed state; its title is a heading', async () => {
    const s = '#theme-dark .basic'
    expect(await page.locator(`${s} [data-part="target"]`).count()).toBe(0)
    expect(await page.locator(`${s} h3[data-part="title"]`).count()).toBe(1)
    await pointAt(page, `${s} [data-part="body"]`)
    expect(await ring(page, s)).toBe('rgb(46, 46, 46)')
    const b = await box(page, `${s} [data-part="body"]`)
    const rest = await box(page, s)
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(250)
    expect((await box(page, s)).width).toBe(rest.width)
    expect(await ring(page, s)).toBe('rgb(46, 46, 46)')
    await release(page)
  })

  it('card/press: at pointer down, the card scales to 0.97 in 100 ms, and its ring changes to the strong line color', async () => {
    const s = '#theme-dark .link'
    expect(await style(page, s, 'transition-property')).toBe('scale')
    expect(await style(page, s, 'transition-duration')).toBe('0.1s')
    const rest = await pressAt(page, s)
    expect((await box(page, s)).width / rest.width).toBeCloseTo(0.97, 3)
    expect(await ring(page, s)).toBe('rgb(72, 72, 72)')
    await release(page)
    expect((await box(page, s)).width).toBe(rest.width)
  })

  it('card/press: on a phone, the press shows the scale and the strong ring', async () => {
    const s = '#theme-dark .link'
    const rest = await pressAt(phone, s)
    expect((await box(phone, s)).width / rest.width).toBeCloseTo(0.97, 3)
    expect(await ring(phone, s)).toBe('rgb(72, 72, 72)')
    await release(phone)
  })

  it('card/press: a press on a nested control does not scale the card', async () => {
    const s = '#theme-dark .link'
    const rest = await shown(page, s)
    const m = await box(page, `${s} .more`)
    await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(250)
    expect((await box(page, s)).width).toBe(rest.width)
    await release(page)
  })

  it('card/focus: a pointer press shows no ring', async () => {
    const s = '#theme-light .link'
    await pressAt(page, s)
    await page.mouse.up()
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Order light')
    expect(await style(page, s, 'outline-style')).toBe('none')
  })

  it('card/disabled: a disabled card has the opacity 0.4; a hover or a press does not change it', async () => {
    const s = '#disabled [data-mono="card"]'
    expect(await style(page, s, 'opacity')).toBe('0.4')
    expect(await page.locator(`${s} [data-part="target"]`).getAttribute('href')).toBeNull()
    expect(await style(page, `${s} [data-part="target"]`, 'cursor')).toBe('not-allowed')
    const rest = await pressAt(page, s)
    expect((await box(page, s)).width).toBe(rest.width)
    expect(await ring(page, s)).toBe('rgb(46, 46, 46)')
    await release(page)
  })

  it('card/loading: the skeleton has the layout of the card, and the size of the card does not change', async () => {
    const loaded = await box(page, '#loading .loaded')
    const busy = await box(page, '#loading .busy')
    expect([busy.width, busy.height]).toEqual([loaded.width, loaded.height])
    for (const part of ['title', 'actions', 'body']) {
      const a = await box(page, `#loading .loaded [data-part="${part}"]`)
      const b = await box(page, `#loading .busy [data-part="${part}"]`)
      expect([b.x - busy.x, b.y - busy.y, b.width, b.height]).toEqual([a.x - loaded.x, a.y - loaded.y, a.width, a.height])
      const s = `#loading .busy [data-part="${part}"]`
      expect(await style(page, s, 'visibility')).toBe('hidden')
      expect(await style(page, s, 'visibility', '::before')).toBe('visible')
      expect(await style(page, s, 'background-color', '::before')).toBe('rgb(37, 37, 37)')
      expect(await style(page, s, 'border-top-left-radius')).toBe('6px')
    }
    // The link does not show, thus it is not a focus stop.
    expect(await page.locator('#loading .busy [data-part="target"]').isVisible()).toBe(false)
  })

  it('card/loading: the shimmer moves across each shape in 1,500 ms with the linear curve, and it stops after 5 s', async () => {
    const s = '#loading .busy [data-part="title"]'
    expect(await style(page, s, 'animation-name', '::after')).toBe('mono-card-shimmer')
    expect(await style(page, s, 'animation-duration', '::after')).toBe('1.5s')
    expect(await style(page, s, 'animation-timing-function', '::after')).toBe('cubic-bezier(0, 0, 1, 1)')
    expect(await style(page, s, 'background-image', '::after')).toContain('rgba(255, 255, 255, 0.05)')
    // The shimmer stops 5 s after the page opens, thus a copy of the card starts it again. The band moves from out of the
    // shape at the start edge to out of the shape at the end edge: the motion changes only the transform.
    await page.locator('#loading .busy').evaluate((el) => el.replaceWith(el.cloneNode(true)))
    const shimmer = await page.locator(s).evaluate((el) => {
      const [move, ...others] = el.getAnimations({ subtree: true }) as CSSAnimation[]
      if (!move || others.length) return null
      move.pause()
      const at = [0, 750, 1499.9].map((time) => {
        move.currentTime = time
        return Math.round(Number.parseFloat(getComputedStyle(el, '::after').translate))
      })
      const { activeDuration } = move.effect!.getComputedTiming()
      move.finish()
      return { name: move.animationName, at, stops: Math.round(Number(activeDuration)), rest: getComputedStyle(el, '::after').translate }
    })
    // card/loading: the shimmer stops after 5,000 ms, and no band of light stays on the shape.
    expect(shimmer).toEqual({ name: 'mono-card-shimmer', at: [-100, 0, 100], stops: 5000, rest: '-100%' })
    expect(await style(page, s, 'animation-iteration-count', '::after')).toBe('3.33333')
  })

  it('card/direction: in right-to-left, the title is at the right, the actions at the left, and the counter at the top right', async () => {
    const c = await box(page, '#dir-rtl .basic')
    const t = await box(page, '#dir-rtl .basic [data-part="title"]')
    const a = await box(page, '#dir-rtl .basic [data-part="actions"]')
    expect(c.x + c.width - (t.x + t.width)).toBe(16)
    expect(a.x - c.x).toBe(16)
    for (const [dir, side] of [
      ['ltr', 'left'],
      ['rtl', 'right'],
    ] as const) {
      const m = await box(page, `#dir-${dir} .content [data-part="media"]`)
      const n = await box(page, `#dir-${dir} .content [data-part="counter"]`)
      expect(n.y - m.y).toBe(8)
      expect(side === 'left' ? n.x - m.x : m.x + m.width - (n.x + n.width)).toBe(8)
    }
  })

  it('card/motion: with reduced motion, the press has no scale, the skeleton has no shimmer, and the ring change stays', async () => {
    const s = '#reduced .link'
    const rest = await pressAt(page, s)
    expect((await box(page, s)).width).toBe(rest.width)
    expect(await ring(page, s)).toBe('rgb(72, 72, 72)')
    await release(page)
    expect(await style(page, '#reduced .busy [data-part="title"]', 'animation-name', '::after')).toBe('none')
  })

  it('card/motion: with the reduced motion of the system, the press has no scale and the skeleton has no shimmer', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const s = '#theme-dark .link'
    const rest = await pressAt(page, s)
    expect((await box(page, s)).width).toBe(rest.width)
    expect(await ring(page, s)).toBe('rgb(72, 72, 72)')
    await release(page)
    expect(await style(page, '#loading .busy [data-part="title"]', 'animation-name', '::after')).toBe('none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })

  it('card/direction: a change keeps its signs in place in a right-to-left layout', async () => {
    const [plus, percent] = await page.locator('#dir-rtl .stat [data-part="delta"]').evaluate((el) =>
      [0, 2].map((at) => {
        const range = document.createRange()
        range.setStart(el.firstChild as Node, at)
        range.setEnd(el.firstChild as Node, at + 1)
        return range.getBoundingClientRect().x
      }),
    )
    expect(plus).toBeLessThan(percent as number)
  })

  it('card/stat: the label is above the value, in the small size and the secondary text color', async () => {
    for (const [d, size, gap] of [
      ['pointer', '13px', 10],
      ['touch', '14px', 8],
    ] as const) {
      const l = await box(page, `#density-${d} .stat [data-part="title"]`)
      const v = await box(page, `#density-${d} .stat [data-part="value"]`)
      expect(v.y - (l.y + l.height)).toBeCloseTo(gap, 1)
      expect(await style(page, `#density-${d} .stat [data-part="title"]`, 'font-size')).toBe(size)
      expect(await style(page, `#density-${d} .stat [data-part="title"]`, 'color')).toBe('rgb(176, 176, 176)')
    }
  })

  it('card/stat-value: title-2 with tabular figures and the strong weight: 20 px for pointer, 22 px for touch', async () => {
    for (const [d, size] of [
      ['pointer', '20px'],
      ['touch', '22px'],
    ] as const) {
      const s = `#density-${d} .stat [data-part="value"]`
      expect(await style(page, s, 'font-size')).toBe(size)
      expect(await style(page, s, 'font-variant-numeric')).toBe('tabular-nums')
      expect(await style(page, s, 'font-weight')).toBe('500')
      expect(await style(page, s, 'color')).toBe('rgb(245, 245, 245)')
    }
  })

  it('card/stat-change: the change shows with its period; the period has the muted text color', async () => {
    expect(await page.locator('#density-pointer .stat [data-part="change"]').textContent()).toBe('+8% compared to the last 30 days')
    expect(await style(page, '#density-pointer .stat [data-part="period"]', 'color')).toBe('rgb(158, 158, 158)')
    for (const [d, size, gap] of [
      ['pointer', '12px', 10],
      ['touch', '13px', 8],
    ] as const) {
      const v = await box(page, `#density-${d} .stat [data-part="value"]`)
      const c = await box(page, `#density-${d} .stat [data-part="change"]`)
      expect(await style(page, `#density-${d} .stat [data-part="change"]`, 'font-size')).toBe(size)
      expect(c.y - (v.y + v.height)).toBeCloseTo(gap, 1)
    }
  })

  it('card/minus: each sign is on the line of its number, also when the number is wider than the card', async () => {
    const wrong = await page.locator('#minus').evaluate((root) => {
      const found: string[] = []
      // In Firefox, a sign can be alone on its line in a card of 100 px or less.
      for (let width = 110; width <= 240; width += 10) {
        root.style.width = `${width}px`
        for (const bdi of root.querySelectorAll('[data-part="value"] bdi, [data-part="delta"]')) {
          const places: number[] = []
          const texts = document.createTreeWalker(bdi, NodeFilter.SHOW_TEXT)
          while (texts.nextNode()) {
            const node = texts.currentNode as Text
            for (const { index: at } of node.data.matchAll(/\u2212/g)) {
              const range = document.createRange()
              const top = (place: number) => (range.setStart(node, place), range.setEnd(node, place + 1), range.getBoundingClientRect().top)
              places.push(top(at) - top(at + 1))
            }
          }
          const text = bdi.textContent as string
          const out = bdi.getBoundingClientRect().right > (bdi.closest('.stat') as Element).getBoundingClientRect().right
          if (places.length !== (text.match(/[-\u2212]/g) as string[]).length || places.some((distance) => distance !== 0) || out) found.push(`${width}: ${text}`)
        }
      }
      return found
    })
    expect(wrong).toEqual([])
  })

  it('card/stat-trend: the trend is at the end side of the value, and it goes below the value when it does not fit', async () => {
    const at = async (id: string) => {
      const [value, line, stat] = await Promise.all(['[data-part=value]', '[role=img]', '[data-part=stat]'].map((part) => box(page, `#${id} .stat:last-of-type ${part}`)))
      return { value: value!, line: line!, stat: stat! }
    }
    const middle = (b: { y: number; height: number }) => b.y + b.height / 2
    for (const d of ['pointer', 'touch']) {
      const { value, line, stat } = await at(`trend-${d}`)
      expect(line.x + line.width, d).toBeCloseTo(stat.x + stat.width, 0)
      expect(middle(line), d).toBeCloseTo(middle(value), 0)
      // The card has the height of a card with no trend.
      const [without, card] = await page.locator(`#trend-${d} .stat`).evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height))
      expect(card, d).toBe(without)
    }
    const rtl = await at('trend-rtl')
    expect(rtl.line.x).toBeCloseTo(rtl.stat.x, 0)
    const narrow = await at('trend-narrow')
    expect(narrow.line.y).toBeGreaterThanOrEqual(narrow.value.y + narrow.value.height)
    expect(narrow.line.x + narrow.line.width).toBeLessThanOrEqual(narrow.stat.x + narrow.stat.width + 0.5)
    // A line with the class "w-full" has all the width next to the value: only the gap of 16 px is between the two.
    const full = await at('trend-full')
    expect(full.line.x - (full.value.x + full.value.width)).toBeCloseTo(16, 0)
    expect(full.line.x + full.line.width).toBeCloseTo(full.stat.x + full.stat.width, 0)
  })

  it('card/chart: the chart title, the info icon, and the legend are on one line, above the chart', async () => {
    const t = await box(page, '#chart [data-part="title"]')
    const i = await box(page, '#chart .info')
    const l = await box(page, '#chart .legend')
    const p = await box(page, '#chart .plot')
    const mid = (b: { y: number; height: number }) => b.y + b.height / 2
    expect(Math.abs(mid(t) - mid(i))).toBeLessThan(1)
    expect(Math.abs(mid(t) - mid(l))).toBeLessThan(1)
    expect(i.x).toBeGreaterThan(t.x + t.width)
    expect(l.x).toBeGreaterThan(i.x + i.width)
    expect(p.y).toBeGreaterThan(t.y + t.height)
  })

  it('card/content-counter: the counter is on a scrim at the top start corner of the photo; the stock is on the line of the price', async () => {
    const card = '#dir-ltr .content'
    const counter = `${card} [data-part="counter"]`
    const [m, c] = [await box(page, `${card} [data-part="media"]`), await box(page, counter)]
    expect(await page.locator(counter).textContent()).toBe('Photo 1 of 4')
    expect([c.x - m.x, c.y - m.y]).toEqual([8, 8])
    // The colors of a label on a picture, the same in the two themes.
    expect([await style(page, counter, 'background-color'), await style(page, counter, 'color')]).toEqual(['rgba(0, 0, 0, 0.55)', 'rgb(255, 255, 255)'])
    // The stock is a badge with text. It is below the photo, at the end side of the line of the price.
    const [price, stock] = [await box(page, `${card} .price`), await box(page, `${card} .stock`)]
    const body = await box(page, `${card} [data-part="body"]`)
    expect(await page.locator(`${card} .stock`).textContent()).toBe('In stock')
    expect(stock.y).toBeGreaterThan(m.y + m.height)
    expect(Math.abs(price.y + price.height / 2 - (stock.y + stock.height / 2))).toBeLessThan(1)
    expect([price.x, stock.x + stock.width]).toEqual([body.x, body.x + body.width])
  })

  it('card/content-counter: a badge of the app on the photo is at the top end corner, on the surface fill', async () => {
    const m = await box(page, '#dir-ltr .content [data-part="media"]')
    const badge = '#dir-ltr .content [data-part="badge"]'
    const b = await box(page, badge)
    expect(await page.locator(badge).textContent()).toBe('New')
    expect([m.x + m.width - (b.x + b.width), b.y - m.y]).toEqual([8, 8])
    expect([await style(page, badge, 'background-color'), await style(page, badge, 'color')]).toEqual(['rgb(20, 20, 20)', 'rgb(245, 245, 245)'])
    // In a narrow card, the badge goes below the counter, and no label covers the other one.
    const width = (value: string) => page.locator('#dir-ltr .content').evaluate((el, w) => ((el as HTMLElement).style.width = w), value)
    await width('136px')
    const [photo, counter, mark] = [await box(page, '#dir-ltr .content [data-part="media"]'), await box(page, '#dir-ltr .content [data-part="counter"]'), await box(page, badge)]
    await width('')
    expect([Math.round(photo.width), counter.x - photo.x, mark.y - counter.y - counter.height, photo.x + photo.width - mark.x - mark.width]).toEqual([136, 8, 4, 8])
  })
})

/** The client code of a card: the status text comes 5 s after the start of a load. */
describe('A card that loads in Chrome', () => {
  let client: Client
  beforeAll(async () => {
    client = await openClient(
      { cards: 'style="width:360px"', copy: 'style="width:360px"' },
      `
import { useState } from 'react'
import { Card, CardBody, CardHeader, CardMedia, CardStat } from '@monorithm/react/components/card'
import { Skeleton } from '@monorithm/react/components/progress'

function Cards() {
  const [loading, setLoading] = useState(false)
  // The bundle imports flushSync. With it, the timer of the card starts before the test moves the clock of the page.
  window.load = (value) => flushSync(() => setLoading(value))
  return (
    <>
      <style>{'.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px } .list > :not(:last-child) { margin-block-end: 16px } .list { padding: 1px }'}</style>
      <div className="grid2">
        <Card loading={loading} className="one">
          <CardMedia counter="Photo 1 of 4">
            <img alt="" width={300} height={100} />
          </CardMedia>
          <CardHeader level={3} title="Sample item" />
          <CardBody>A short text</CardBody>
        </Card>
        <Card className="two">
          <CardBody>The next card</CardBody>
        </Card>
      </div>
      <div className="list">
        <Card variant="stat" loading={loading} loadingLabel="This takes longer than usual" className="long">
          <CardStat level={3} label="Visits" value="18,420" />
        </Card>
      </div>
      <Skeleton className="group" label="Loading the orders" loading={loading} shapes={['a', 'b'].map((key) => <Card key={key} loading><CardBody>An order</CardBody></Card>)} />
    </>
  )
}
const copy = <><Card variant="stat"><CardStat level={3} label="Refunds" value="-$1,240.50" /></Card><textarea /></>
const cells = { cards: <Cards />, copy }
`,
    )
  }, 60_000)
  afterAll(() => client?.browser.close())

  /** Starts a load, or ends it. */
  const load = (p: Page, loading: boolean) => p.evaluate((value) => (window as unknown as { load: (value: boolean) => void }).load(value), loading)
  /** Moves the clock of the page to the limit, and waits until the two cards show their status text. */
  const expire = async (p: Page) => {
    await p.clock.runFor(5000)
    for (const card of ['.one', '.long']) await p.locator(`${card} [data-part="status"]`).waitFor()
  }
  const sizes = async (p: Page) => ({ one: await box(p, '.one'), two: await box(p, '.two'), long: await box(p, '.long'), list: await box(p, '.list') })

  it('card/loading: the status text shows after 5 s at the center of the card; no card changes its size or its place', async () => {
    const p = await client.open({ width: 390 })
    await p.clock.install()
    const rest = await sizes(p)
    const told = () => p.locator('.grid2, .list').getByRole('status').allTextContents()
    /** Hides the cards and shows them again, and then counts the shapes that move. */
    const running = () =>
      p.evaluate(() => {
        const app = document.querySelector('.grid2')?.parentElement as HTMLElement
        app.style.display = 'none'
        void app.offsetWidth
        app.style.display = ''
        return app.getAnimations({ subtree: true }).length
      })
    await load(p, true)
    expect([await p.locator('.one[aria-busy], .long[aria-busy]').count(), await p.locator('[data-part="status"]').count()]).toEqual([2, 0])
    // The announcers are there, with no text, and they have no place in the grid or at the end of the list.
    expect(await told()).toEqual(['', ''])
    expect(await running()).toBeGreaterThan(0)
    expect(await sizes(p)).toEqual(rest)
    await expire(p)
    // A group has one status text: the text of its Skeleton.
    expect(await p.locator('[data-part="status"]:visible').allTextContents()).toEqual(['Loading', 'This takes longer than usual', 'Loading the orders'])
    expect(await told()).toEqual(['Loading', 'This takes longer than usual'])
    expect(await sizes(p)).toEqual(rest)
    // The shimmer does not start again when the cards were hidden and show again.
    expect(await running()).toBe(0)
    const mid = (b: { x: number; y: number; width: number; height: number }) => [b.x + b.width / 2, b.y + b.height / 2].map(Math.round)
    for (const card of ['.one', '.long']) expect(mid(await box(p, `${card} [data-part="status"]`))).toEqual(mid(await box(p, card)))
    await load(p, false)
    expect([await p.locator('[data-part="status"]').count(), await told(), await sizes(p)]).toEqual([0, [], rest])
  })

  it('card/loading: the status text has the tokens of the contract, and a long word breaks; in right-to-left, the shimmer goes to the left', async () => {
    const p = await client.open({ width: 390 })
    await p.clock.install()
    await load(p, true)
    const direction = () => p.locator('.one [data-part="title"]').evaluate((el) => getComputedStyle([el, ...el.querySelectorAll('*')].find((e) => getComputedStyle(e, '::after').animationName !== 'none') ?? el, '::after').animationDirection)
    expect(await direction()).toBe('normal')
    await p.evaluate(() => (document.documentElement.dir = 'rtl'))
    expect(await direction()).toBe('reverse')
    await expire(p)
    const looks = await p.locator('.one [data-part="status"]').evaluate((el) => {
      const probe = document.createElement('span')
      probe.style.cssText = 'color:var(--mono-color-role-fg-muted);background-color:var(--mono-color-role-surface);border-radius:var(--mono-radius-sm);font-size:var(--mono-font-size-small);pointer-events:none'
      el.parentElement?.append(probe)
      const read = (e: Element) => ['color', 'backgroundColor', 'borderTopLeftRadius', 'fontSize', 'pointerEvents'].map((name) => getComputedStyle(e)[name as 'color'])
      const pair = [read(el), read(probe)]
      probe.remove()
      el.textContent = 'x'.repeat(60)
      return { pair, breaks: el.scrollWidth <= el.clientWidth }
    })
    expect(looks.pair[0]).toEqual(looks.pair[1])
    const [card, text] = [await box(p, '.one'), await box(p, '.one [data-part="status"]')]
    expect([looks.breaks, text.x >= card.x, text.x + text.width <= card.x + card.width]).toEqual([true, true, true])
  })

  it('card/minus: a number or a unit after a negative number is not cut, also in two cards next to each other on a phone', async () => {
    const cut = await page.locator('#minus').evaluate((root) => {
      const found: string[] = []
      for (let width = 150; width <= 240; width += 5) {
        root.style.width = `${width}px`
        for (const bdi of root.querySelectorAll('[data-part="value"] bdi')) {
          const tops = new Set<number>()
          const texts = document.createTreeWalker(bdi, NodeFilter.SHOW_TEXT)
          while (texts.nextNode()) {
            const node = texts.currentNode as Text
            for (let at = Math.max(0, node.data.search(/\$2,400|month/)); /\$2,400|month/.test(node.data) && at < node.length; at++) {
              const range = document.createRange()
              range.setStart(node, at)
              range.setEnd(node, at + 1)
              tops.add(Math.round(range.getBoundingClientRect().top))
            }
          }
          if (tops.size > 1) found.push(`${width}: ${bdi.textContent}`)
        }
      }
      return [root.querySelectorAll('[data-part="value"] bdi').length, ...found]
    })
    expect(cut).toEqual([7])
  })

  it('card/minus: a copy of the value of a stat card has a hyphen as the sign, and the screen keeps its sign', async () => {
    const p = await client.open({ width: 390, only: ['copy'] })
    const value = '#copy [data-part="value"] bdi'
    const text = await box(p, value)
    // Three clicks select the text.
    await p.mouse.click(text.x + text.width / 2, text.y + text.height / 2, { clickCount: 3 })
    await p.keyboard.press('ControlOrMeta+c')
    await expect.poll(() => p.textContent(value)).toBe('\u2212$1,240.50')
    await p.evaluate(() => getSelection()?.removeAllRanges())
    await p.focus('#copy textarea')
    await p.keyboard.press('ControlOrMeta+v')
    expect((await p.inputValue('#copy textarea')).trim()).toBe('-$1,240.50')
  })

  it('card/loading: the status text has a contrast of 4.5 or more in each theme, and a larger text of the user is not cut', async () => {
    const p = await client.open({ width: 390 })
    await p.clock.install()
    await load(p, true)
    await expire(p)
    for (const theme of ['dark', 'light']) {
      await p.evaluate((t) => (document.documentElement.dataset.theme = t), theme)
      expect(await contrast(p, '.one [data-part="status"]')).toBeGreaterThan(4.5)
    }
    await p.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    expect(await misfits(p)).toEqual([])
    for (const name of ['.one', '.long']) {
      const [card, text] = [await box(p, name), await box(p, `${name} [data-part="status"]`)]
      expect([name, text.x >= card.x, text.x + text.width <= card.x + card.width, text.y >= card.y, text.y + text.height <= card.y + card.height]).toEqual([name, true, true, true, true])
    }
  })
})
