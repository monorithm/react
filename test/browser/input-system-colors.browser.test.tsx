// @vitest-environment node
// The colors of the system in the fields with a list or a calendar, in a real Chrome. With forced colors (the contrast themes
// of Windows), the browser removes each shadow and each fill of the author. Thus the focus, the edges, and the states need the
// colors of the system. Each test name starts with the id of a clause of the contracts.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { style } from './harness'
import { forceColors } from './navigation'

let client: Client

const at = (left: number, top: number) => `data-density="pointer" style="position:absolute;width:300px;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    { combobox: at(20, 20), multi: at(340, 20), date: at(660, 20), range: at(20, 120), phone: at(660, 120), locale: at(20, 260), address: at(660, 220) },
    `
import { AddressField } from '@monorithm/react/components/address-field'
import { Combobox } from '@monorithm/react/components/combobox'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { LocalePicker } from '@monorithm/react/components/locale-picker'
import { MultiCombobox } from '@monorithm/react/components/multi-combobox'
import { PhoneField } from '@monorithm/react/components/phone-field'
const options = ['North', 'East', 'South', 'West', 'Center'].map((label) => ({ value: label, label }))
const formats = [{ country: 'US', parts: [{ part: 'city', label: 'City', suggestions: ['North', 'South'] }], lines: [] }]
const cells = {
  combobox: <Combobox label="Region" options={options} defaultValue="East" />,
  multi: <MultiCombobox label="Regions" options={options} defaultValue={['North', 'East', 'South', 'West']} />,
  date: <DatePicker label="Date" locale="en-GB" today="2026-10-20" defaultValue="2026-10-14" max="2026-10-29" native={false} />,
  range: <DateRangePicker label="Period" locale="en-GB" today="2026-10-20" defaultValue={{ start: '2026-10-06', end: '2026-10-15' }} />,
  phone: <PhoneField label="Phone number" locale="en" defaultCountry="US" />,
  locale: <LocalePicker languages={['en', 'de', 'fr']} regions={['US', 'DE']} systemLocales={['en-US']} defaultValue="de-DE" locale="en" />,
  address: <AddressField label="Address" formats={formats} locale="en-US" />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

/** Opens a page with forced colors. */
async function forced(): Promise<[Page, Awaited<ReturnType<typeof forceColors>>]> {
  const page = await client.open({ reducedMotion: 'reduce' })
  return [page, await forceColors(page)]
}
/** The outline of an element: its width, its style, and its color. */
const outline = async (page: Page, selector: string) => [await style(page, selector, 'outline-width'), await style(page, selector, 'outline-style'), await style(page, selector, 'outline-color')]
/** The fill and the color of a text. */
const look = async (page: Page, selector: string) => [await style(page, selector, 'background-color'), await style(page, selector, 'color')]
const day = (iso: string) => `[data-day="${iso}"]`
const LIST = '[data-side][data-part="list"]'
const RING = (color: string) => ['2px', 'solid', color]
const EDGE = (color: string) => ['1px', 'solid', color]

/** The focus of the box, the edge of the list, and the active option: with a press on the down arrow. */
async function expectList(page: Page, box: string, control: string, system: { Highlight: string; CanvasText: string }) {
  expect((await outline(page, box))[1]).toBe('none')
  await page.focus(control)
  expect(await outline(page, box)).toEqual(RING(system.Highlight))
  await page.keyboard.press('ArrowDown')
  await page.waitForSelector(LIST)
  await page.keyboard.press('ArrowDown')
  await page.waitForSelector('[role="option"][data-highlighted]')
  expect(await outline(page, '[role="option"][data-highlighted]')).toEqual(RING(system.Highlight))
  expect(await outline(page, LIST)).toEqual(EDGE(system.CanvasText))
}

describe.concurrent('Forced colors of the fields in Chrome', () => {
  it('combobox/forced-colors: an outline shows the focus of the box, the edge of the list, and the active option', async () => {
    const [page, system] = await forced()
    await expectList(page, '#combobox [data-part="box"]', '#combobox [data-part="input"]', system)
  })

  it('multi-combobox/forced-colors: the same, and an edge shows each chip and the number of the others', async () => {
    const [page, system] = await forced()
    for (const chip of ['#multi [data-part="chip"]', '#multi [data-part="more"]']) expect(await outline(page, chip), chip).toEqual(EDGE(system.ButtonText))
    await expectList(page, '#multi [data-part="box"]', '#multi [data-part="input"]', system)
    // The mark of the checkbox shows that an option is selected.
    const mark = (selected: boolean) => `[role="option"][aria-selected="${selected}"] [data-part="checkbox"] > svg`
    expect([await style(page, mark(true), 'visibility'), await style(page, mark(false), 'visibility')]).toEqual(['visible', 'hidden'])
    expect(await style(page, mark(true), 'color')).toBe(system.CanvasText)
  })

  it('date-picker/forced-colors: the focus of the box, the edge of the calendar, and the signs of the days', async () => {
    const [page, system] = await forced()
    await page.focus('#date input')
    expect(await outline(page, '#date [data-part="box"]')).toEqual(RING(system.Highlight))
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    // The selected day has the focus: its ring has the color of the text, because its fill has the highlight color.
    expect(await look(page, day('2026-10-14'))).toEqual([system.Highlight, system.HighlightText])
    expect(await outline(page, day('2026-10-14'))).toEqual(RING(system.CanvasText))
    expect(await outline(page, day('2026-10-20'))).toEqual(EDGE(system.CanvasText))
    expect([(await look(page, day('2026-10-13')))[1], (await look(page, day('2026-10-30')))[1]]).toEqual([system.CanvasText, system.GrayText])
    expect(await outline(page, '[data-part="popup"]')).toEqual(EDGE(system.CanvasText))
    // The ring of a different day.
    await page.keyboard.press('ArrowLeft')
    expect(await outline(page, day('2026-10-13'))).toEqual(RING(system.Highlight))
  })

  it('date-range-picker/forced-colors: the focus of the trigger, the two days, the days between them, and the selected preset', async () => {
    const [page, system] = await forced()
    const trigger = '#range [data-part="trigger"]'
    expect((await outline(page, trigger))[1]).toBe('none')
    await page.focus(trigger)
    expect(await outline(page, trigger)).toEqual(RING(system.Highlight))
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    for (const end of ['2026-10-06', '2026-10-15']) expect(await look(page, day(end)), end).toEqual([system.Highlight, system.HighlightText])
    // Two lines show the band behind each day of the range.
    const band = (iso: string) =>
      page.$eval(day(iso), (button) => {
        const { borderTopWidth, borderBottomWidth, borderTopColor } = getComputedStyle(button.closest('[data-band]') ?? button, '::before')
        return [borderTopWidth, borderBottomWidth, borderTopColor]
      })
    for (const iso of ['2026-10-06', '2026-10-10', '2026-10-15']) expect(await band(iso), iso).toEqual(['2px', '2px', system.Highlight])
    expect((await band('2026-10-16'))[0]).toBe('0px')
    const preset = (pressed: boolean) => `[data-part="presets"] [aria-pressed="${pressed}"]`
    expect(await look(page, preset(true))).toEqual([system.Highlight, system.HighlightText])
    expect((await look(page, preset(false)))[1]).toBe(system.CanvasText)
    await page.focus(preset(true))
    expect(await outline(page, preset(true))).toEqual(RING(system.CanvasText))
    expect(await outline(page, '[data-part="popup"]')).toEqual(EDGE(system.CanvasText))
  })

  it('phone-field/forced-colors: the focus of the box, the chevron of the country button, the edge of the country list, and the active country', async () => {
    const [page, system] = await forced()
    await page.focus('#phone input')
    expect(await outline(page, '#phone [data-part="box"]')).toEqual(RING(system.Highlight))
    // An icon with a color of its own does not get the color of the system.
    const [button, chevron] = await Promise.all(['', ' > svg:last-of-type'].map((icon) => page.$eval(`#phone [data-part="country"]${icon}`, (element) => getComputedStyle(element).color)))
    expect(chevron).toBe(button)
    await page.click('#phone [data-part="country"]')
    await page.waitForSelector(LIST)
    await page.keyboard.press('ArrowDown')
    await page.waitForSelector('[role="option"][data-highlighted]')
    expect(await outline(page, '[role="option"][data-highlighted]')).toEqual(RING(system.Highlight))
    expect(await outline(page, LIST)).toEqual(EDGE(system.CanvasText))
  })

  it('locale-picker/forced-colors: the focus of the search and the active language', async () => {
    const [page, system] = await forced()
    await page.focus('#locale [data-part="input"]')
    expect(await outline(page, '#locale [data-part="box"]')).toEqual(RING(system.Highlight))
    await page.keyboard.press('ArrowDown')
    await page.waitForSelector('#locale [role="option"][data-highlighted]')
    expect(await outline(page, '#locale [role="option"][data-highlighted]')).toEqual(RING(system.Highlight))
  })

  it('address-field/forced-colors: an edge shows the button of a suggestion, and the ring takes its place', async () => {
    const [page, system] = await forced()
    const button = '#address [data-part="suggestions"] button'
    expect(await outline(page, button)).toEqual(EDGE(system.ButtonText))
    await page.focus('#address [data-name="city"] input')
    await page.keyboard.press('Tab')
    expect(await outline(page, button)).toEqual(RING(system.Highlight))
  })
})
