// @vitest-environment node
// The browser test of the Identity line in a real Chrome: the layout, the ellipsis, the target, the focus ring, the
// direction, and the themes. Each test name starts with the id of a clause of ir/contracts/identity-line.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { box, cell, openPage, style } from './harness'
import { withLargeText } from './text'

let browser: Browser
let page: Page
const person = { name: 'Alex Kim', handle: '@alexkim' }
const set = renderToStaticMarkup(
  <>
    <IdentityLine className="link" {...person} href="#alex" />
    <br />
    <IdentityLine className="inline" {...person} />
    <br />
    <IdentityLine className="stacked" {...person} variant="stacked" />
  </>,
)
const long = renderToStaticMarkup(<IdentityLine name="Alex Kim" handle={'@' + 'a-very-long-handle-'.repeat(4)} />)
const longer = renderToStaticMarkup(<IdentityLine name={'A long name '.repeat(8)} handle="@short" variant="stacked" />)
/** The same names, with and without the sign. The last one is longer than the line, and its last word has little room. */
const verified = renderToStaticMarkup(
  <>
    <IdentityLine className="plain" {...person} href="#alex" />
    <br />
    <IdentityLine className="signed" {...person} href="#alex" verified />
    <br />
    <IdentityLine className="wraps" name={'A long name '.repeat(4).trim()} handle="@short" verified />
  </>,
)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', set),
      cell('touch', 'data-density="touch"', set),
      cell('rtl', 'data-density="pointer" dir="rtl"', set),
      cell('light', 'data-theme="light"', set),
      cell('dark', 'data-theme="dark"', set),
      cell('long', 'data-density="pointer"', long),
      cell('longer', 'data-density="pointer"', longer),
      cell('verified', 'data-density="pointer"', verified),
      cell('verified-light', 'data-density="touch" data-theme="light"', verified),
      cell('verified-rtl', 'data-density="pointer" dir="rtl"', verified),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const part = (id: string, cls: string, name: string) => `#${id} .${cls} [data-part="${name}"]`
const avatar = (id: string, cls: string) => `#${id} .${cls} [data-mono="avatar"]`
const cut = (selector: string) => page.locator(selector).first().evaluate((el) => el.scrollWidth > el.clientWidth)

describe('Identity line in Chrome', () => {
  // The first test: the first link of the page gets the focus.
  it('identity-line/focus: Tab shows the ring: 2 px in the ring color, 2 px from the line', async () => {
    await page.keyboard.press('Tab')
    expect(await style(page, '#pointer .link', 'outline-width')).toBe('2px')
    expect(await style(page, '#pointer .link', 'outline-offset')).toBe('2px')
    expect(await style(page, '#pointer .link', 'outline-color')).toBe('rgb(92, 163, 255)')
  })

  it('identity-line/layout: inline on one line with gaps of 8 px, stacked with the handle below the name', async () => {
    const a = await box(page, avatar('pointer', 'inline'))
    const n = await box(page, part('pointer', 'inline', 'name'))
    const h = await box(page, part('pointer', 'inline', 'handle'))
    expect([a.width, n.x - (a.x + a.width)]).toEqual([24, 8])
    expect(h.x - (n.x + n.width)).toBeCloseTo(8, 0)
    const sn = await box(page, part('pointer', 'stacked', 'name'))
    const sh = await box(page, part('pointer', 'stacked', 'handle'))
    expect((await box(page, avatar('pointer', 'stacked'))).width).toBe(40)
    expect(sh.y).toBeGreaterThanOrEqual(sn.y + sn.height)
    expect(sh.x).toBe(sn.x)
  })

  it('identity-line/style: the sizes of the density and the colors of each theme', async () => {
    expect(await style(page, part('pointer', 'inline', 'name'), 'font-size')).toBe('13px')
    expect(await style(page, part('touch', 'inline', 'handle'), 'font-size')).toBe('13px')
    expect(await style(page, part('pointer', 'inline', 'name'), 'font-weight')).toBe('500')
    expect(await style(page, part('dark', 'inline', 'handle'), 'color')).toBe('rgb(158, 158, 158)')
    expect(await style(page, part('light', 'link', 'name'), 'color')).toBe('rgb(30, 30, 30)')
  })

  it('identity-line/long: the handle becomes shorter before the name, and a long name goes to a second line', async () => {
    expect(await cut('#long [data-part="name"]')).toBe(false)
    expect(await cut('#long [data-part="handle"]')).toBe(true)
    expect(await cut('#longer [data-part="name"]')).toBe(false)
    const line = Number.parseFloat(await style(page, '#longer [data-part="name"]', 'line-height'))
    expect((await box(page, '#longer [data-part="name"]')).height).toBeGreaterThanOrEqual(2 * line)
    expect(await style(page, '#long [data-part="handle"]', 'text-overflow')).toBe('ellipsis')
    for (const id of ['long', 'longer']) expect((await box(page, `#${id} [data-mono="identity-line"]`)).width).toBeLessThanOrEqual(304)
  })

  it('identity-line/verified: the sign is 8 px after the name, in the accent color and in the size of the text', async () => {
    const sign = (id: string) => part(id, 'signed', 'verified')
    const [name, mark] = [await box(page, part('verified', 'signed', 'name')), await box(page, sign('verified'))]
    expect([mark.width, mark.height]).toEqual([13, 13])
    expect(mark.x - (name.x + name.width)).toBeCloseTo(8, 0)
    expect((await box(page, sign('verified-light'))).width).toBe(14)
    const mirrored = [await box(page, part('verified-rtl', 'signed', 'name')), await box(page, sign('verified-rtl'))]
    expect(mirrored[0]!.x - (mirrored[1]!.x + mirrored[1]!.width)).toBeCloseTo(8, 0)
    // The sign does not make the text higher, and it is a word of its own in the name of the link.
    const texts = async (line: string) => (await box(page, `#verified ${line} [data-mono="avatar"] + span`)).height
    expect(await texts('.signed')).toBe(await texts('.plain'))
    expect(await page.locator('#verified').getByRole('link', { name: 'Alex Kim Verified account @alexkim', exact: true }).count()).toBe(1)
    const colors = async (id: string) => [await style(page, sign(id), 'color'), await style(page, `${sign(id)} path:last-child`, 'stroke')]
    expect(await colors('verified')).toEqual(['rgb(92, 163, 255)', 'rgb(10, 10, 10)'])
    expect(await colors('verified-light')).toEqual(['rgb(31, 111, 224)', 'rgb(255, 255, 255)'])
    // With a text of 200 %, the sign has 200 %.
    expect(await withLargeText(page, async () => (await box(page, sign('verified'))).width)).toBe(26)
    // The forced colors of Windows: the sign has the color of a text, and its mark has the color of the page.
    await page.emulateMedia({ forcedColors: 'active' })
    const text = await style(page, 'body', 'color')
    const [forcedSign, forcedMark] = await colors('verified')
    await page.emulateMedia({ forcedColors: 'none' })
    expect([forcedSign === text, forcedMark === text]).toEqual([true, false])
  })

  it('identity-line/verified: the sign stays on the line of the last word, and the line never cuts it', async () => {
    const found = await page.evaluate(() => {
      const line = document.querySelector<HTMLElement>('#verified .wraps')!
      const text = line.querySelector('[data-part="name"]')!.firstChild as Text
      const sign = line.querySelector('[data-part="verified"]')!
      const last = document.createRange()
      last.setStart(text, text.length - 1)
      last.setEnd(text, text.length)
      const wrong: number[] = []
      for (let width = 300; width >= 120; width -= 1) {
        line.style.width = `${width}px`
        const [letter, mark, box] = [last.getBoundingClientRect(), sign.getBoundingClientRect(), line.getBoundingClientRect()]
        const together = mark.top < letter.bottom && mark.bottom > letter.top
        if (!together || mark.right > box.right + 0.5) wrong.push(width)
      }
      line.style.width = ''
      return wrong
    })
    expect(found).toEqual([])
  })

  it('identity-line/target: a link is 24 px high or more for pointer, 44 px or more for touch', async () => {
    expect((await box(page, '#pointer .link')).height).toBeGreaterThanOrEqual(24)
    expect((await box(page, '#touch .link')).height).toBeGreaterThanOrEqual(44)
  })

  it('identity-line/link: at hover, the name has an underline', async () => {
    await page.locator('#pointer .link').hover()
    expect(await style(page, part('pointer', 'link', 'name'), 'text-decoration-line')).toBe('underline')
    expect(await style(page, part('pointer', 'inline', 'name'), 'text-decoration-line')).toBe('none')
  })

  it('identity-line/direction: in right-to-left, the avatar is at the right of the name', async () => {
    const a = await box(page, avatar('rtl', 'inline'))
    const n = await box(page, part('rtl', 'inline', 'name'))
    const h = await box(page, part('rtl', 'inline', 'handle'))
    expect(a.x).toBeGreaterThan(n.x + n.width)
    expect(n.x).toBeGreaterThan(h.x + h.width)
  })
})
