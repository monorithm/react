// @vitest-environment node
// A large text size in the fields with a list or a calendar, in a real Chrome. The user can set the text of the browser to
// 200 %. Then each text of a field stays in view: a value and a name wrap, no text is cut, and no word breaks. At the usual
// size, the look does not change. Each test name starts with the id of a clause of the contracts.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box } from './harness'

let client: Client

const cell = (density: string, width: number) => `data-density="${density}" style="width:${width}px;padding:8px"`

beforeAll(async () => {
  client = await openClient(
    {
      value: cell('touch', 340),
      list: cell('touch', 340),
      multi: cell('pointer', 340),
      thin: cell('pointer', 110),
      date: cell('pointer', 340),
      next: cell('pointer', 340),
      islamic: cell('pointer', 340),
      chinese: cell('touch', 340),
      era: cell('pointer', 340),
      phone: cell('touch', 300),
      range: cell('touch', 340),
      months: cell('pointer', 700),
    },
    `
import { Combobox } from '@monorithm/react/components/combobox'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { LocalePicker } from '@monorithm/react/components/locale-picker'
import { MultiCombobox } from '@monorithm/react/components/multi-combobox'
const options = ['Bags for the shopping', 'Shoes'].map((label) => ({ value: label, label }))
const range = { start: '2026-09-28', end: '2026-10-27' }
const cells = {
  value: <Combobox label="Category" options={options} defaultValue={options[0].value} />,
  list: <LocalePicker languages={['en', 'nl', 'fr']} regions={['US', 'NL']} systemLocales={['nl-NL']} defaultValue="en-US" locale="en" />,
  multi: <MultiCombobox label="Regions" options={options} defaultValue={['Shoes']} />,
  thin: <MultiCombobox label="Regions" options={[...options, { value: 'Tea', label: 'Tea', locked: 'Genehmigungsverfahren' }]} defaultValue={['Shoes', 'Bags for the shopping']} maxChips={1} />,
  date: <DatePicker label="Date" locale="en-GB" today="2026-09-10" defaultValue="2026-09-14" native={false} />,
  next: <DatePicker label="Date" locale="en-GB" today="2026-08-10" defaultValue="2026-08-14" native={false} />,
  islamic: <DatePicker label="Date" locale="ar-SA" calendar="islamic-umalqura" today="2026-01-20" defaultValue="2026-01-20" native={false} />,
  chinese: <DatePicker label="Date" locale="zh-CN" today="2026-01-20" defaultValue="2026-01-20" native={false} />,
  era: <DatePicker label="Date" locale="en-GB" calendar="japanese" today="2020-06-14" defaultValue="2020-06-14" native={false} />,
  phone: <DatePicker label="Date" locale="en-GB" today="2026-09-10" defaultValue="2026-09-14" native={false} />,
  range: <DateRangePicker label="Period" locale="en-US" today="2026-10-28" defaultValue={range} />,
  months: <DateRangePicker label="Period" locale="en-GB" today="2026-10-28" defaultValue={range} />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

/** Opens a page with a text size in percent. */
async function open(size: number, width = 1280): Promise<Page> {
  const page = await client.open({ reducedMotion: 'reduce', width, height: 900 })
  await page.evaluate((percent) => {
    document.documentElement.style.fontSize = `${percent}%`
  }, size)
  return page
}
/** The texts of the elements that do not show in full: the element cuts them, or they go out of it. */
const cut = (page: Page, selector: string) =>
  page.$$eval(selector, (elements) => {
    if (elements.length === 0) throw new Error('no element')
    return elements.filter((element) => element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1).map((element) => element.textContent)
  })
/** The number of lines of a text. */
const lines = (page: Page, selector: string) =>
  page.$eval(selector, (element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    return new Set([...range.getClientRects()].filter(({ width }) => width > 0).map(({ top }) => Math.round(top))).size
  })
const height = async (page: Page, selector: string) => (await box(page, selector)).height

describe.concurrent('A large text size in the fields in Chrome', () => {
  it('combobox/density: the value on the button of a phone wraps, and the box grows', async () => {
    const page = await open(200, 390)
    const trigger = '#value [data-part="trigger"]'
    expect(await cut(page, trigger)).toEqual([])
    expect(await lines(page, trigger)).toBeGreaterThan(1)
    expect(await height(page, '#value [data-part="box"]')).toBeGreaterThan(await height(page, trigger))
    const usual = await open(100, 390)
    expect([await lines(usual, trigger), await height(usual, '#value [data-part="box"]')]).toEqual([1, 44])
  })

  it('locale-picker/density, combobox/density: a long note goes below the name, and the name does not break', async () => {
    const name = '#list [role="option"]:first-child [data-part="name"]'
    const note = '#list [role="option"]:first-child [data-part="detail"]'
    const page = await open(200, 390)
    expect(await lines(page, name)).toBe(1)
    expect((await box(page, note)).y).toBeGreaterThan((await box(page, name)).y + (await height(page, name)) - 1)
    expect(await cut(page, '#list [data-part="name"], #list [data-part="path"], #list [data-part="detail"], #list [role="option"]')).toEqual([])
    // At the usual size, the note is next to the name.
    const usual = await open(100, 390)
    const [a, b, row] = [await box(usual, name), await box(usual, note), await box(usual, '#list [role="option"]:first-child')]
    expect(b.x).toBeGreaterThan(a.x)
    expect(b.y + b.height / 2).toBeCloseTo(row.y + row.height / 2, 0)
  })

  it('multi-combobox/field: a line has the height of its text, and a narrow field stays in its container', async () => {
    const page = await open(200)
    const input = '#multi [data-part="input"]'
    const line = await page.$eval(input, (element) => Number.parseFloat(getComputedStyle(element).lineHeight))
    expect(await height(page, input)).toBeGreaterThanOrEqual(line)
    expect(await cut(page, '#multi [data-part="chip"]')).toEqual([])
    const usual = await open(100)
    expect(await height(usual, '#multi [data-part="box"]')).toBe(32)
    // The field is narrower than the usual minimum width of its input.
    for (const at of [page, usual]) expect(await cut(at, '#thin [data-part="box"], #thin [data-part="chip"], #thin [data-part="more"]')).toEqual([])
  })

  it('combobox/locked, multi-combobox/locked: in a narrow list, the cause of a lock stays in the option', async () => {
    const page = await open(100)
    await page.click('#thin [data-part="open"]')
    await page.waitForSelector('[data-part="lock"]')
    expect(await cut(page, '[role="option"], [data-part="lock"]')).toEqual([])
    const [lock, option] = [await box(page, '[data-part="lock"]'), await box(page, '[role="option"]:has([data-part="lock"])')]
    expect(lock.x + lock.width).toBeLessThanOrEqual(option.x + option.width)
  })

  it('date-range-picker/field: the two dates stay in view on the button', async () => {
    const page = await open(200, 390)
    expect(await cut(page, '#range [data-part="value"]')).toEqual([])
    expect(await lines(page, '#range [data-part="value"]')).toBe(2)
    const usual = await open(100, 390)
    expect([await lines(usual, '#range [data-part="value"]'), await height(usual, '#range [data-part="trigger"]')]).toEqual([1, 44])
  })

  it('date-picker/month: the title and the names of the days fit, and the height is the same for each month', async () => {
    const page = await open(200)
    await page.click('#date [data-part="open"]')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    const texts = () => page.$$eval('[data-part="weekday"]', (days) => days.map((day) => day.textContent))
    expect(await cut(page, '[data-part="title"], [data-part="weekday"], [data-day]')).toEqual([])
    // The short names do not fit in the columns. Assistive technology reads the full names.
    expect(await texts()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S'])
    expect(await page.getAttribute('[data-part="weekday"]', 'aria-label')).toBe('Monday')
    // November has six weeks, and October has five.
    const heights = new Set([await height(page, '[data-part="calendar"]')])
    for (const month of ['Oct', 'Nov', 'Dec']) {
      await page.keyboard.press('PageDown')
      await page.waitForFunction((text) => document.querySelector('[data-part="title"]')?.textContent?.startsWith(text), month)
      expect(await cut(page, '[data-part="title"]')).toEqual([])
      heights.add(await height(page, '[data-part="calendar"]'))
    }
    expect(heights.size).toBe(1)
    // The full title of August fits, but the one of September does not: each title of the year is short.
    const large = await open(240)
    await large.click('#next [data-part="open"]')
    await large.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    expect(await large.textContent('[data-part="title"]')).toBe('Aug 2026')
    const usual = await open(100)
    await usual.click('#date [data-part="open"]')
    await usual.waitForSelector('[data-part="weekday"]')
    expect(await usual.$$eval('[data-part="weekday"]', (days) => days.map((day) => day.textContent))).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  })

  // In the Islamic calendar, some short titles have one line, and some have two. The short names of the days in Chinese have two
  // signs, and a browser can break a line between them.
  it.each(['islamic', 'chinese'])('date-picker/month: the height is the same for each month of a year (%s)', async (id) => {
    const page = await open(200)
    await page.click(`#${id} [data-part="open"]`)
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    const [heights, count] = [new Set<number>(), new Set<number>()]
    for (let month = 0; month < 13; month += 1) {
      heights.add(await height(page, '[data-part="calendar"]'))
      count.add(await lines(page, '[data-part="title"]'))
      expect(await cut(page, '[data-part="title"], [data-part="weekday"]')).toEqual([])
      const before = await page.textContent('[data-part="title"]')
      await page.keyboard.press('PageDown')
      await page.waitForFunction((text) => document.querySelector('[data-part="title"]')?.textContent !== text, before)
    }
    expect(heights.size).toBe(1)
    expect([...count].sort()).toEqual(id === 'islamic' ? [1, 2] : [1])
    expect(await lines(page, '[data-part="weekday"]')).toBe(1)
  })

  // The popup gets its final width after its first layout.
  it('date-picker/month: in a narrow window, the title fits in the final width of the calendar, and it follows a new width', async () => {
    const page = await open(190, 320)
    await page.click('#phone [data-part="open"]')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    expect(await page.textContent('[data-part="title"]')).toMatch(/^Sept? 2026$/)
    expect(await cut(page, '[data-part="title"], [data-part="weekday"]')).toEqual([])
    await page.setViewportSize({ width: 800, height: 900 })
    await page.waitForFunction(() => document.querySelector('[data-part="title"]')?.textContent === 'September 2026')
    expect(await cut(page, '[data-part="title"], [data-part="weekday"]')).toEqual([])
  })

  it('date-picker/month: a year with longer titles gets the short names when the user comes to it', async () => {
    // At this size, "September 3 Reiwa" fits, but "September 30 Heisei" does not.
    const page = await open(163)
    const title = () => page.textContent('[data-part="title"]')
    await page.click('#era [data-part="open"]')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    expect(await title()).toBe('June 2 Reiwa')
    for (const year of ['1 Reiwa', '30 Heisei', '29 Heisei']) {
      await page.keyboard.press('Shift+PageUp')
      await page.waitForFunction((text) => document.querySelector('[data-part="title"]')?.textContent?.endsWith(text), year)
    }
    expect([await title(), await cut(page, '[data-part="title"]')]).toEqual(['Jun 29 Heisei', []])
    // The short names stay until the calendar closes.
    for (const year of ['30 Heisei', '1 Reiwa', '2 Reiwa']) {
      await page.keyboard.press('Shift+PageDown')
      await page.waitForFunction((text) => document.querySelector('[data-part="title"]')?.textContent?.endsWith(text), year)
    }
    expect(await title()).toBe('Jun 2 Reiwa')
  })

  it('date-range-picker/density: the days of the two months are in line, and each preset shows its full name', async () => {
    const page = await open(200)
    await page.click('#months [data-part="trigger"]')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    expect(await cut(page, '[data-part="title"], [data-part="weekday"], [data-part="presets"] button')).toEqual([])
    // There is more space between two presets than between the two lines of one preset.
    const spaces = await page.$$eval('[data-part="presets"] button', (presets) =>
      presets.slice(1).map((preset, index) => {
        const edges = [presets[index], preset].map((element) => {
          const range = document.createRange()
          range.selectNodeContents(element as Element)
          return range.getBoundingClientRect()
        })
        return (edges[1]?.top ?? 0) - (edges[0]?.bottom ?? 0)
      }),
    )
    expect(Math.min(...spaces)).toBeGreaterThanOrEqual(8)
    // Monday 14 September and Monday 12 October are in the third week of their months.
    expect((await box(page, '[data-day="2026-09-14"]')).y).toBe((await box(page, '[data-day="2026-10-12"]')).y)
  })
})
