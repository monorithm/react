// @vitest-environment node
// The browser test of the Date picker: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract.
import type { Page } from 'playwright-core'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { bundle, type Client, openClient } from './bundle'
import { box, entrance, openPage, style } from './harness'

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
      press: at(660, 220),
      refused: at(960, 220, 'data-density="touch"'),
      saves: at(660, 340),
    },
    `
import { useState } from 'react'
import { DatePicker } from '@monorithm/react/components/date-picker'
const pressed = (event) => { event.currentTarget.dataset.pressed = '' }
const one = (props) => <><DatePicker label="Delivery date" locale="en-GB" today="2026-10-28" defaultValue="2026-10-27" {...props} /><button type="button" className="after" onClick={pressed}>After</button></>
const sent = (event) => { event.preventDefault(); event.currentTarget.dataset.sent = new URLSearchParams(new FormData(event.currentTarget)).toString() }
// An app that disables the field while it saves.
const Saves = () => { const [disabled, setDisabled] = useState(false); window.disable = setDisabled; return one({ disabled }) }
const cells = {
  saves: <Saves />,
  pointer: one(), touch: one({ native: false }), light: one(), reduced: one(), bottom: one(), english: one(),
  rtl: one({ locale: 'ar-EG' }), persian: one({ locale: 'fa-IR', calendar: 'persian' }),
  limits: one({ min: '2026-10-05', max: '2026-10-30' }), system: one({ native: undefined, defaultValue: undefined }), press: one({ defaultValue: undefined }),
  refused: <form onSubmit={sent}><DatePicker label="Delivery date" name="day" locale="en-GB" native max="2026-10-30" /><button type="submit">Send</button><button type="reset">Reset</button></form>,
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
    /** The first values of the transitions of the popup: the opacity, the scale, and the move. */
    const start = async (id: string) => {
      const from = await entrance(page, POPUP, () => page.click(`#${id} [data-part="open"]`))
      await settled(page, POPUP)
      expect(await style(page, POPUP, 'transition-duration')).toBe('0.15s')
      await hide(page)
      return [from.opacity, from.scale, from.translate]
    }
    expect(await start('pointer')).toEqual(['0', '0.98', '0px -4px'])
    expect(await start('reduced')).toEqual(['0', '1', '0px'])
  })

  it('date-picker/escape, date-picker/disabled-focus: the focus goes back to the field; a press on a different control closes the calendar and gets the focus', async () => {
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
    // Chrome takes the focus from a native control that becomes disabled. The field keeps it, also when its calendar closes.
    const part = () => page.evaluate(() => document.activeElement?.closest('#saves [data-part]')?.getAttribute('data-part'))
    const disable = (disabled: boolean) => page.evaluate((off) => (window as unknown as { disable: (disabled: boolean) => void }).disable(off), disabled)
    await page.click('#saves input')
    await disable(true)
    await page.waitForSelector(`${field('saves')}[data-disabled]`)
    await page.keyboard.type('x')
    expect([await part(), await page.inputValue('#saves input')]).toEqual(['input', '27 Oct 2026'])
    await disable(false)
    await show(page, 'saves')
    await disable(true)
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect(await part()).toBe('open')
    await page.keyboard.press('Tab')
    expect([await part(), await page.isDisabled('#saves input')]).toEqual([undefined, true])
  })

  it('date-picker/not-permitted: the error does not take a click away, and the browser does not send or examine a refused date', async () => {
    const page = await client.open()
    await page.fill('#press input', 'soon')
    const next = await box(page, '#press .after')
    await page.mouse.move(next.x + 10, next.y + 2)
    await page.mouse.down()
    await page.waitForTimeout(100)
    await page.mouse.up()
    expect(await page.getAttribute('#press .after', 'data-pressed')).toBe('')
    await page.waitForSelector('#press [data-part="error"]')
    expect((await box(page, '#press .after')).y).toBeGreaterThan(next.y)
    // The browser examines the limits of a native date input. A refused date is out of the form.
    const send = async (day: string) => {
      await page.fill('#refused input[type="date"]', day)
      await page.click('#refused [type="submit"]')
      return page.evaluate(() => [document.querySelector('form')?.dataset.sent, document.activeElement?.tagName, document.querySelector('form')?.checkValidity()])
    }
    expect(await send('2026-10-31')).toEqual([undefined, 'INPUT', true])
    expect(await page.textContent('#refused [data-part="error"]')).toBe('Select 30 Oct 2026 or an earlier date')
    expect(await send('2026-10-30')).toEqual(['day=2026-10-30', 'BUTTON', true])
    // date-picker/reset: a part of a date is only in the browser. A reset removes it, and the form can send again.
    const hasPart = (part: boolean) => page.waitForFunction((bad) => document.querySelector<HTMLInputElement>('#refused input[type="date"]')?.validity.badInput === bad, part)
    await page.focus('#refused input[type="date"]')
    await page.keyboard.press('Backspace')
    await hasPart(true)
    await page.click('#refused [type="reset"]')
    await hasPart(false)
    await page.click('#refused [type="submit"]')
    expect(await page.$eval('#refused form', (form) => (form as HTMLFormElement).dataset.sent)).toBe('day=')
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

describe('The dates of a server page in Chrome', () => {
  // Chrome does not have the dates of my, ne, and ps, and it knows kk but not its months. Node has all of them.
  const LOCALES = ['my', 'ne', 'ps', 'kk', 'ar-EG', 'de']
  const range = { start: '2026-09-28', end: '2026-10-27' }
  const fields = (locale: string) => (
    <>
      <DatePicker label="Day" name="day" locale={locale} native={false} defaultValue="2026-10-27" />
      <DateRangePicker label="Range" locale={locale} defaultValue={range} />
    </>
  )
  let one: Awaited<ReturnType<typeof openPage>>
  beforeAll(async () => {
    const cell = (id: string, inner: string) => `<div id="${id}" data-density="pointer" style="width:320px;padding:8px">${inner}</div>`
    const { browser, page } = await openPage(LOCALES.map((locale) => cell(`server-${locale}`, renderToString(fields(locale))) + cell(`client-${locale}`, '')).join(''))
    // In American English, the month comes first. The language of the computer has no effect on this test.
    one = { browser, page: await browser.newPage({ locale: 'en-US' }) }
    await one.page.setContent(await page.content())
    await one.page.addScriptTag({
      content: await bundle(`
import { createRoot, hydrateRoot } from 'react-dom/client'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
const fields = (locale) => <><DatePicker label="Day" name="day" locale={locale} native={false} defaultValue="2026-10-27" /><DateRangePicker label="Range" locale={locale} defaultValue={${JSON.stringify(range)}} /></>
for (const locale of ${JSON.stringify(LOCALES)}) {
  hydrateRoot(document.getElementById('server-' + locale), fields(locale))
  createRoot(document.getElementById('client-' + locale)).render(fields(locale))
}
`),
    })
    await one.page.waitForFunction((last) => document.querySelector(`#client-${last} [data-mono="date-range-picker"] bdi`), LOCALES.at(-1))
  }, 60_000)
  afterAll(async () => {
    await one?.browser.close()
  })
  /** The text, the placeholder, the language, and the direction of the two fields. */
  const look = (id: string) =>
    one.page.evaluate((at) => {
      const input = document.querySelector<HTMLInputElement>(`#${at} [data-mono="date-picker"] input[data-part="input"]`)!
      const text = document.querySelector<HTMLElement>(`#${at} [data-mono="date-range-picker"] [data-part="trigger"] bdi`)!
      return [input.value, input.placeholder, input.lang, input.dir, text.textContent, text.lang, text.dir]
    }, id)

  it.each(LOCALES)('date-picker/locale: after the hydration, a date has the language and the direction of its text: %s', async (locale) => {
    const client = await look(`client-${locale}`)
    expect(await look(`server-${locale}`)).toEqual(client)
    // A month is a word, not a code.
    expect(client.join(' ')).not.toMatch(/M\d\d/)
  })

  it.each(LOCALES)('date-picker/format: after the hydration, the field reads a date in the sequence of its placeholder: %s', async (locale) => {
    const input = one.page.locator(`#server-${locale} [data-mono="date-picker"] input[data-part="input"]`)
    const sequence = await input.evaluate((el: HTMLInputElement) => el.placeholder)
    await input.fill(sequence.replace('DD', '05').replace('MM', '04').replace('YYYY', '2026'))
    await input.press('Tab')
    expect([sequence, await one.page.locator(`#server-${locale} input[name="day"]`).inputValue()]).toEqual([sequence, '2026-04-05'])
  })
})
