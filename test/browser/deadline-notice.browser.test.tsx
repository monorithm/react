// @vitest-environment node
// The browser test of the Deadline notice in a real Chrome: the fills, the layout, the direction, and the themes. Each
// test name starts with the id of a clause of ir/contracts/deadline-notice.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DeadlineNotice } from '@monorithm/react/components/deadline-notice'
import { misfits } from './fits'
import { box, cell, openPage, style } from './harness'
import { forceColors, styles } from './navigation'
import { asShown, dividedWords, withLargeText } from './text'

let browser: Browser
let page: Page
const now = new Date(2026, 9, 20, 12)
const day = (n: number) => new Date(2026, 9, n, 17)
const title = (date: string) => `Send the evidence for this record before ${date}`
const action = { label: 'Send' }
const set = renderToStaticMarkup(
  <>
    <DeadlineNotice className="neutral" now={now} deadline={day(26)} title={title} action={action} />
    <DeadlineNotice className="warning" now={now} deadline={day(21)} title={title} action={action} />
    <DeadlineNotice className="danger" now={now} deadline={day(18)} title={title} action={action} />
  </>,
)
/** On a phone, a short action leaves sufficient space for the text. A long action does not. */
const actions = renderToStaticMarkup(
  <>
    <DeadlineNotice className="short" now={now} deadline={day(21)} title={title} action={{ label: 'Confirm' }} />
    <DeadlineNotice className="long" now={now} deadline={day(21)} title={title} action={{ label: 'Send all the evidence' }} />
  </>,
)
const word = renderToStaticMarkup(<DeadlineNotice now={now} deadline={day(21)} title={() => 'x'.repeat(80)} action={action} />)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', set),
      cell('touch', 'data-density="touch"', set),
      cell('rtl', 'data-density="pointer" dir="rtl"', set),
      cell('rtl-text', 'dir="rtl"', renderToStaticMarkup(<DeadlineNotice now={now} deadline={day(26)} title={() => 'Send it soon.'} reference="Order 7." />)),
      `<div id="phone" data-density="touch" style="width:342px">${actions}</div>`,
      `<div id="phone-rtl" data-density="touch" dir="rtl" style="width:342px">${actions}</div>`,
      cell('word', 'data-density="touch"', word),
      cell('light', 'data-theme="light"', set),
      cell('dark', 'data-theme="dark"', set),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const part = (id: string, cls: string, name: string) => `#${id} .${cls} [data-part="${name}"]`

describe('Deadline notice in Chrome', () => {
  it('deadline-notice/neutral: the surface fill and an inset border of 1 px', async () => {
    expect(await style(page, '#dark .neutral', 'background-color')).toBe('rgb(20, 20, 20)')
    expect(await style(page, '#dark .neutral', 'box-shadow')).toContain('rgb(46, 46, 46) 0px 0px 0px 1px inset')
    expect(await style(page, '#light .neutral', 'background-color')).toBe('rgb(255, 255, 255)')
  })

  it('deadline-notice/warning: the soft warning fill and the warning text color', async () => {
    expect(await style(page, '#dark .warning', 'background-color')).toBe('rgba(251, 184, 75, 0.14)')
    expect(await style(page, part('light', 'warning', 'remaining'), 'color')).toBe('rgb(138, 90, 0)')
    expect(await style(page, part('light', 'warning', 'icon'), 'color')).toBe('rgb(138, 90, 0)')
  })

  it('deadline-notice/danger: the soft danger fill and the danger text color', async () => {
    expect(await style(page, '#dark .danger', 'background-color')).toBe('rgba(242, 85, 90, 0.14)')
    expect(await style(page, part('dark', 'danger', 'remaining'), 'color')).toBe('rgb(255, 123, 127)')
  })

  it('deadline-notice/layout: a clock of 18 px, the time that remains below the title, and nothing is cut', async () => {
    const root = await box(page, '#pointer .neutral')
    const icon = await box(page, part('pointer', 'neutral', 'icon'))
    const t = await box(page, part('pointer', 'neutral', 'title'))
    const r = await box(page, part('pointer', 'neutral', 'remaining'))
    expect([icon.width, icon.x - root.x, t.x - (icon.x + icon.width)]).toEqual([18, 14, 10])
    expect(r.y).toBe(t.y + t.height + 2)
    expect(await style(page, part('pointer', 'neutral', 'title'), 'font-size')).toBe('13px')
    expect(await style(page, part('touch', 'neutral', 'title'), 'font-size')).toBe('14px')
    expect(await page.locator('#touch .neutral').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('deadline-notice/layout: an action that leaves too little space for the text goes below it, also with a text of 200 %', async () => {
    /** The action is below the text, and at its start side. */
    const below = (id: string, name: string) =>
      page.locator(`#${id} .${name}`).evaluate((notice, rtl) => {
        const [text, button] = [notice.querySelector('[data-part="title"]')!.parentElement!.getBoundingClientRect(), notice.querySelector('button')!.getBoundingClientRect()]
        return button.top >= text.bottom && (rtl ? button.right === text.right : button.left === text.left)
      }, id === 'phone-rtl')
    const places = () => Promise.all(['phone', 'phone-rtl'].flatMap((id) => [below(id, 'short'), below(id, 'long')]))
    expect(await places()).toEqual([false, true, false, true])
    await withLargeText(page, async () => {
      expect(await places()).toEqual([true, true, true, true])
      expect([await dividedWords(page, '#phone [data-part]'), await misfits(page, '#phone'), await misfits(page, '#phone-rtl')]).toEqual([[], [], []])
    })
    // A word that is longer than the line goes to more lines.
    expect(await page.locator('#word').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    expect((await box(page, '#word [data-part="title"]')).height).toBeGreaterThan(20)
  })

  it('deadline-notice/direction: in right-to-left, the clock is at the right and the action is at the left', async () => {
    const icon = await box(page, part('rtl', 'neutral', 'icon'))
    const t = await box(page, part('rtl', 'neutral', 'title'))
    const button = await box(page, '#rtl .neutral button')
    expect(icon.x).toBeGreaterThanOrEqual(t.x + t.width)
    expect(button.x + button.width).toBeLessThanOrEqual(t.x)
    expect(await style(page, part('rtl', 'neutral', 'icon'), 'scale')).toBe('none')
    // Each text keeps its direction: the number stays at its start, and the full stop stays at its end.
    const texts = ['title', 'remaining', 'reference'].map((name) => asShown(page, `#rtl-text [data-part="${name}"] bdi`))
    expect(await Promise.all(texts)).toEqual(['Send it soon.', '6 days left', 'Order 7.'])
  })

  // The last test: it changes the colors of the page.
  it('deadline-notice/layout: with forced colors, a border shows the shape of the notice, and the clock has a system color', async () => {
    const { CanvasText } = await forceColors(page)
    for (const tone of ['neutral', 'warning', 'danger']) {
      const look = await styles(page, [`#dark .${tone}`, 'border-top-width'], [`#dark .${tone}`, 'border-top-color'], [part('dark', tone, 'icon'), 'color'])
      expect([tone, ...look]).toEqual([tone, '1px', CanvasText, CanvasText])
    }
  })
})
