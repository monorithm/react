// @vitest-environment node
// The browser test of the Date picker: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;width:300px;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(20, 20),
      touch: at(340, 20, 'data-density="touch"'),
      light: at(660, 20, 'data-density="pointer" data-theme="light"'),
      rtl: at(960, 20, 'data-density="pointer" dir="rtl"'),
      english: at(960, 120, 'data-density="pointer" dir="rtl"'),
      persian: at(660, 120),
      reduced: at(340, 120, 'data-density="pointer" data-motion="reduced"'),
      limits: at(20, 120),
      system: at(340, 220, 'data-density="touch"'),
      bottom: at(20, 640),
    },
    `
import { DatePicker } from '@monorithm/react/components/date-picker'
const one = (props) => <><DatePicker label="Delivery date" locale="en-GB" today="2026-10-28" defaultValue="2026-10-27" {...props} /><button type="button" className="after">After</button></>
const cells = {
  pointer: one(), touch: one({ native: false }), light: one(), reduced: one(), bottom: one(), english: one(),
  rtl: one({ locale: 'ar-EG' }), persian: one({ locale: 'fa-IR', calendar: 'persian' }),
  limits: one({ min: '2026-10-05', max: '2026-10-30' }), system: one({ native: undefined, defaultValue: undefined }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const POPUP = '[data-part="popup"]'
const field = (id: string) => `#${id} [data-part="box"]`
const day = (iso: string) => `[data-day="${iso}"]`
const settled = (page: Page, selector: string) =>
  page.waitForFunction((s) => {
    const element = document.querySelector(s)
    return element !== null && !element.hasAttribute('data-starting-style') && element.getAnimations().length === 0
  }, selector)
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-day') ?? document.activeElement?.className)
async function show(page: Page, id: string) {
  await page.click(`#${id} [data-part="open"]`)
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
  await settled(page, POPUP)
}
async function hide(page: Page) {
  await page.keyboard.press('Escape')
  await page.waitForSelector(POPUP, { state: 'detached' })
}
const DARK = { surface: 'rgb(20, 20, 20)', line: 'rgb(107, 107, 107)', raised: 'rgb(30, 30, 30)', ring: 'rgb(92, 163, 255)', none: 'rgba(0, 0, 0, 0)' }

describe.concurrent('Date picker in Chrome', () => {
  it('date-picker/field: the height of the density, the surface fill, the line of 1 px, and the label 6 px above', async () => {
    const page = await client.open()
    expect((await box(page, field('pointer'))).height).toBe(32)
    expect((await box(page, field('touch'))).height).toBe(44)
    expect(await style(page, '#pointer input', 'font-size')).toBe('14px')
    expect(await style(page, '#touch input', 'font-size')).toBe('16px')
    expect(await style(page, field('pointer'), 'background-color')).toBe(DARK.surface)
    expect(await style(page, field('pointer'), 'border-top-color')).toBe(DARK.line)
    expect(await style(page, field('light'), 'background-color')).toBe('rgb(255, 255, 255)')
    const label = await box(page, '#pointer [data-part="label"]')
    expect((await box(page, field('pointer'))).y - (label.y + label.height)).toBe(6)
  })

  it('date-picker/role: the popup is 4 px below the box, or above it with no space below, on the raised surface', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    let [b, popup] = [await box(page, field('pointer')), await box(page, POPUP)]
    expect([popup.y - (b.y + b.height), popup.x - b.x]).toEqual([4, 0])
    expect(await style(page, POPUP, 'background-color')).toBe(DARK.raised)
    await hide(page)
    await show(page, 'bottom')
    ;[b, popup] = [await box(page, field('bottom')), await box(page, POPUP)]
    expect(b.y - (popup.y + popup.height)).toBeCloseTo(4, 0)
    await hide(page)
    await show(page, 'light')
    expect(await style(page, POPUP, 'background-color')).toBe('rgb(255, 255, 255)')
  })

  it('date-picker/density: a day is 36 px or 44 px, and each button has the minimum target', async () => {
    const page = await client.open()
    const size = async (selector: string) => {
      const b = await box(page, selector)
      return [b.width, b.height]
    }
    await show(page, 'pointer')
    expect([await size(day('2026-10-14')), await size('[data-mono="icon-button"]')]).toEqual([[36, 36], [32, 32]])
    // The calendar of the language: columns of 38 px, and 2 px between two weeks.
    expect((await box(page, day('2026-10-15'))).x - (await box(page, day('2026-10-14'))).x).toBe(38)
    expect((await box(page, day('2026-10-21'))).y - (await box(page, day('2026-10-14'))).y).toBe(38)
    expect(await style(page, day('2026-10-14'), 'font-size')).toBe('13px')
    await hide(page)
    await show(page, 'touch')
    expect([await size(day('2026-10-14')), await size('[data-mono="icon-button"]')]).toEqual([[44, 44], [44, 44]])
    expect(await style(page, '#touch [data-part="open"]', 'height', '::after')).toBe('44px')
    // The calendar fits in a narrow window: the columns become narrower.
    const phone = await client.open({ width: 340, height: 720 })
    await show(phone, 'pointer')
    const popup = await box(phone, POPUP)
    expect([popup.x >= 0, popup.x + popup.width <= 340]).toEqual([true, true])
  })

  it('date-picker/month: the height is the same for four, five, and six weeks, and the title is at the center', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const heights = new Set<number>()
    const weeks = new Set<number>()
    // October 2026 to May 2027: February has four weeks, and May has six weeks.
    for (let i = 0; i < 8; i += 1) {
      heights.add((await box(page, POPUP)).height)
      weeks.add(await page.locator('[role="row"]').count())
      await page.click('[aria-label="Next month"]')
    }
    expect([...weeks].sort()).toEqual([5, 6, 7])
    expect(heights.size).toBe(1)
    const [popup, title] = [await box(page, POPUP), await box(page, '[data-part="title"]')]
    expect(title.x + title.width / 2).toBeCloseTo(popup.x + popup.width / 2, 0)
  })

  it('date-picker/day-sign: the accent fill for the selected day, a line of 1 px for the current day, a fill at hover', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect(await style(page, day('2026-10-27'), 'background-color')).toBe(DARK.ring)
    expect(await style(page, day('2026-10-27'), 'font-weight')).toBe('500')
    expect(await style(page, day('2026-10-28'), 'box-shadow')).toContain('rgb(158, 158, 158) 0px 0px 0px 1px inset')
    expect(await style(page, day('2026-10-14'), 'background-color')).toBe(DARK.none)
    await page.hover(day('2026-10-14'))
    expect(await style(page, day('2026-10-14'), 'background-color')).not.toBe(DARK.none)
  })

  it('date-picker/limits: a day that is not permitted has the faint text color, no hover, and no press', async () => {
    const page = await client.open()
    await show(page, 'limits')
    const color = await style(page, day('2026-10-31'), 'color')
    expect(color).not.toBe(await style(page, day('2026-10-29'), 'color'))
    await page.hover(day('2026-10-31'))
    expect(await style(page, day('2026-10-31'), 'background-color')).toBe(DARK.none)
    expect(await style(page, day('2026-10-31'), 'cursor')).toBe('not-allowed')
    await page.click(day('2026-10-31'), { force: true })
    expect(await page.inputValue('#limits input')).toBe('27 Oct 2026')
    expect(await page.locator(POPUP).count()).toBe(1)
  })

  it('date-picker/focus: the box shows the focus of the input, and a day has the ring for the keyboard only', async () => {
    const page = await client.open()
    await page.click('#pointer input')
    await settled(page, field('pointer'))
    expect(await style(page, field('pointer'), 'border-top-color')).toBe(DARK.ring)
    expect(await style(page, field('pointer'), 'box-shadow')).toContain('0px 0px 0px 3px')
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    await page.keyboard.press('ArrowLeft')
    const ring = async (iso: string) => [await style(page, day(iso), 'outline-style'), await style(page, day(iso), 'outline-width'), await style(page, day(iso), 'outline-color')]
    expect(await ring('2026-10-26')).toEqual(['solid', '2px', DARK.ring])
    expect((await ring('2026-10-27'))[0]).toBe('none')
  })

  it('date-picker/direction: in right-to-left, the icon and the first day of the week are at the right; a date keeps its sequence', async () => {
    const page = await client.open()
    const b = await box(page, field('rtl'))
    const icon = await box(page, '#rtl [data-part="icon"]')
    expect(b.x + b.width - (icon.x + icon.width)).toBe(13)
    expect((await box(page, '#rtl [data-part="open"]')).x - b.x).toBe(5)
    // The text has the direction of its locale, and it is next to the icon in each page.
    const text = (id: string) => page.locator(`#${id} input`).evaluate((e) => [getComputedStyle(e).direction, getComputedStyle(e).textAlign])
    expect([await text('rtl'), await text('english'), await text('persian'), await text('pointer')]).toEqual([
      ['rtl', 'right'], ['ltr', 'right'], ['rtl', 'left'], ['ltr', 'left'],
    ])
    await show(page, 'rtl')
    // Saturday 24 October and Sunday 25 October: the week starts at the right.
    expect((await box(page, day('2026-10-24'))).x).toBeGreaterThan((await box(page, day('2026-10-25'))).x)
    const [previous, next] = [await box(page, '[aria-label="Previous month"]'), await box(page, '[aria-label="Next month"]')]
    expect(previous.x).toBeGreaterThan(next.x)
    expect(await style(page, '[aria-label="Previous month"] svg', 'rotate')).toBe('-90deg')
    await page.keyboard.press('ArrowLeft')
    expect(await focused(page)).toBe('2026-10-28')
  })

  it('date-picker/motion: it opens from scale 0.98 with a move and a fade; with reduced motion, it only fades', async () => {
    const page = await client.open()
    /** The first values of the transitions of the popup: the scale, the move, and the opacity. */
    const start = async (id: string) => {
      await page.evaluate(() => {
        const store = window as unknown as { first?: Record<string, string> }
        store.first = undefined
        const observer = new MutationObserver(() => {
          const popup = document.querySelector('[data-part="popup"]')
          const list = popup?.getAnimations() ?? []
          if (!list.length || store.first) return
          store.first = Object.assign({}, ...list.map((a) => (a.effect as KeyframeEffect).getKeyframes()[0]))
          observer.disconnect()
        })
        observer.observe(document.body, { subtree: true, childList: true, attributes: true })
      })
      await page.click(`#${id} [data-part="open"]`)
      const first = await page.waitForFunction(() => (window as unknown as { first?: Record<string, string> }).first).then((h) => h.jsonValue())
      await settled(page, POPUP)
      return first as Record<string, string>
    }
    const full = await start('pointer')
    expect([full.opacity, full.scale]).toEqual(['0', '0.98'])
    expect(full.translate).toContain('-4px')
    expect(await style(page, POPUP, 'transition-duration')).toBe('0.15s')
    await hide(page)
    const reduced = await start('reduced')
    expect(reduced.opacity).toBe('0')
    expect([reduced.scale ?? '1', (reduced.translate ?? '0px').replace('none', '0px').split(' ').at(-1)]).toEqual(['1', '0px'])
  })

  it('date-picker/escape: the focus goes back to the field; a press on a different control closes the calendar and gets the focus', async () => {
    const page = await client.open()
    await page.click('#pointer input')
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    await hide(page)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('input')
    await show(page, 'pointer')
    await page.click('#light .after')
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect(await page.evaluate(() => document.activeElement?.closest('[id]')?.id)).toBe('light')
    await show(page, 'pointer')
    await page.click(day('2026-10-14'))
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect([await page.inputValue('#pointer input'), await page.evaluate(() => document.activeElement?.getAttribute('data-part'))]).toEqual(['14 Oct 2026', 'open'])
  })

  it('date-picker/system-picker: on a touch device, a native date input with the look of the field', async () => {
    const page = await client.open({ isMobile: true, hasTouch: true, width: 390, height: 844 })
    expect(await page.getAttribute('#system input', 'type')).toBe('date')
    expect((await box(page, field('system'))).height).toBe(44)
    expect(await style(page, '#system input', 'font-size')).toBe('16px')
    // At rest, the placeholder of the language shows, not the text of the browser.
    expect(await page.textContent('#system [data-part="placeholder"]')).toBe('DD/MM/YYYY')
    expect(await style(page, '#system input', 'opacity')).toBe('0')
    await page.fill('#system input', '2026-10-27')
    expect(await style(page, '#system input', 'opacity')).toBe('1')
    const desktop = await client.open()
    expect(await desktop.getAttribute('#system input', 'type')).toBe('text')
  })
})
