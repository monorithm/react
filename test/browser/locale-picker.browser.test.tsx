// @vitest-environment node
// The browser test of the Locale picker: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { contrast } from './contrast'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, width: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;width:${width}px;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      wide: at(20, 20, 640),
      narrow: at(700, 20, 300),
      touch: at(20, 700, 640, 'data-density="touch"'),
      rtl: at(20, 1400, 640, 'data-density="pointer" dir="rtl"'),
      light: at(20, 2100, 640, 'data-density="pointer" data-theme="light"'),
      other: at(700, 2100, 300),
      app: at(20, 2800, 640),
    },
    `
import { useState } from 'react'
import { LocalePicker } from '@monorithm/react/components/locale-picker'
const languages = ['en', 'de', 'fr', 'es', 'pt', 'ar', 'hi', 'ja', 'zh-Hans', 'sw', 'ha', 'it', 'nl', 'sv']
const one = (value) => <LocalePicker languages={languages} regions={['US', 'DE', 'GH']} systemLocales={['en-US']} defaultValue={value} locale="en" />
// An app that keeps the value and the languages.
const App = () => {
  const [value, setValue] = useState('de-DE')
  const [list, setList] = useState(languages)
  Object.assign(window, { setValue, setList })
  return <form><LocalePicker languages={list} regions={['US', 'DE', 'GH']} systemLocales={['en-US']} value={value} onValueChange={setValue} locale="en" /><button type="reset">Reset</button></form>
}
const cells = { wide: one('sv-DE'), narrow: one('en-US'), touch: one('de-DE'), rtl: one('ar-DE'), light: one('en-US'), other: one('en-GB'), app: <App /> }
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const part = (id: string, name: string) => `#${id} [data-part="${name}"]`
const option = (id: string) => `#${id} [role="option"]`
/** True when the selected language is in the part of the list that the user sees. */
async function inView(page: Page, id: string) {
  await page.waitForTimeout(100)
  const [area, selected] = [await box(page, part(id, 'options')), await box(page, `${option(id)}[aria-selected="true"]`)]
  return selected.y >= area.y && selected.y + selected.height <= area.y + area.height
}
interface App {
  setValue: (value: string) => void
  setList: (languages: string[]) => void
}

describe.concurrent('LocalePicker in Chrome', () => {
  it('locale-picker/layout: two columns when there is space, else one', async () => {
    const page = await client.open()
    const [list, preview] = [await box(page, part('wide', 'list')), await box(page, part('wide', 'preview'))]
    expect(preview.x).toBeGreaterThan(list.x + list.width)
    const [first, second] = [await box(page, part('narrow', 'list')), await box(page, part('narrow', 'preview'))]
    expect(second.x).toBe(first.x)
    expect(second.y).toBeGreaterThan(first.y + first.height)
    expect(first.width).toBe(300)
  })

  it('locale-picker/list: 330 px or less, the selected language is in view at the start, and the page does not scroll', async () => {
    const page = await client.open()
    for (const id of ['wide', 'touch']) expect((await box(page, part(id, 'list'))).height).toBe(330)
    const [list, options, last] = [await box(page, part('wide', 'list')), await box(page, part('wide', 'options')), await box(page, `${option('wide')}[aria-selected="true"]`)]
    // The list, less its line of 1 px, has the number of the languages and the options.
    expect(options.y + options.height).toBeLessThanOrEqual(list.y + list.height - 1)
    expect([last.y >= options.y, last.y + last.height <= options.y + options.height]).toEqual([true, true])
    expect(await page.locator(part('wide', 'options')).evaluate((e) => e.scrollTop > 0 && e.scrollHeight > e.clientHeight)).toBe(true)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    // After a query, the selected language comes back into view.
    for (const key of ['Backspace', 'Escape']) {
      await page.fill(part('wide', 'input'), 'e')
      await page.press(part('wide', 'input'), key)
      await page.waitForTimeout(100)
      const back = await box(page, `${option('wide')}[aria-selected="true"]`)
      expect([key, back.y >= options.y, back.y + back.height <= options.y + options.height]).toEqual([key, true, true])
    }
  })

  it('locale-picker/list: the names and the code of the active option have a contrast of 4.5 to 1 or more', async () => {
    const page = await client.open()
    await page.click(part('light', 'input'))
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const active = `${option('light')}[data-highlighted]`
    for (const name of ['name', 'path', 'detail']) expect(await contrast(page, `${active} [data-part="${name}"]`)).toBeGreaterThanOrEqual(4.5)
  })

  it('locale-picker/list: a selection does not scroll the page or change the size of the list', async () => {
    const page = await client.open()
    const before = await box(page, part('wide', 'list'))
    await page.locator(option('wide')).nth(2).click()
    expect(await box(page, part('wide', 'list'))).toEqual(before)
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  it('locale-picker/list: after a press, a reset, and a change by the app, the selected language is in view', async () => {
    const page = await client.open()
    // The second language is selected. The user scrolls to the end of the list and selects the last language.
    await page.locator(option('app')).last().click()
    expect(await inView(page, 'app')).toBe(true)
    // The first value comes back.
    await page.click('#app button[type="reset"]')
    expect(await inView(page, 'app')).toBe(true)
    await page.evaluate(() => (window as unknown as App).setValue('sv-DE'))
    expect(await inView(page, 'app')).toBe(true)
  })

  it('locale-picker/list: when the app gives more languages, the selected language stays in view', async () => {
    const page = await client.open()
    // The selected language is the second one, and then the tenth one.
    expect(await inView(page, 'app')).toBe(true)
    await page.evaluate(() => (window as unknown as App).setList(['af', 'am', 'az', 'be', 'bg', 'bn', 'cs', 'da', 'de', 'el', 'en', 'eo', 'es', 'et', 'fi', 'fr', 'ga', 'gl', 'sv']))
    expect(await inView(page, 'app')).toBe(true)
  })

  it('locale-picker/keyboard: the arrow keys keep the active option in view, and Tab goes to the region', async () => {
    const page = await client.open()
    await page.click(part('wide', 'input'))
    for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowDown')
    const [active, options] = [await box(page, `${option('wide')}[data-highlighted]`), await box(page, part('wide', 'options'))]
    expect(active.y).toBeGreaterThanOrEqual(options.y)
    expect(active.y + active.height).toBeLessThanOrEqual(options.y + options.height)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.closest('[data-mono="select"]') !== null)).toBe(true)
  })

  it('locale-picker/density: 14 px for pointer and 16 px for touch, and a language is 44 px high or more', async () => {
    const page = await client.open()
    for (const [id, size] of [['wide', '14px'], ['touch', '16px']] as const) {
      expect(await style(page, part(id, 'name'), 'font-size')).toBe(size)
      expect((await box(page, option(id))).height).toBeGreaterThanOrEqual(44)
    }
  })

  it('locale-picker/value: on a phone, the control of the phone also shows a region that the app does not have', async () => {
    const page = await client.open({ width: 390, height: 700, hasTouch: true })
    const region = page.locator('#other select')
    expect(await region.evaluate((select) => (select as HTMLSelectElement).selectedOptions[0]?.textContent)).toBe('United Kingdom')
    await region.selectOption({ label: 'Germany' })
    expect(await region.evaluate((select) => (select as HTMLSelectElement).selectedOptions[0]?.textContent)).toBe('Germany')
  })

  it('locale-picker/direction: in a right-to-left layout, the names start at the right', async () => {
    const page = await client.open()
    const [name, detail] = [await box(page, part('rtl', 'name')), await box(page, part('rtl', 'detail'))]
    expect(name.x).toBeGreaterThan(detail.x)
    expect((await box(page, part('rtl', 'list'))).x).toBeGreaterThan((await box(page, part('rtl', 'preview'))).x)
    // An own name in a left-to-right language also starts at the right.
    expect(await page.locator(`${part('rtl', 'name')} bdi`).first().evaluate((e) => getComputedStyle(e).direction)).toBe('ltr')
    const text = await page.locator(part('rtl', 'name')).first().evaluate((e) => {
      const range = document.createRange()
      range.selectNodeContents(e)
      return e.getBoundingClientRect().right - range.getBoundingClientRect().right
    })
    expect(Math.abs(text)).toBeLessThan(1)
  })

  it('locale-picker/keyboard: the focus shows the focus border of the box', async () => {
    const page = await client.open()
    const rest = await style(page, part('light', 'box'), 'border-top-color')
    await page.focus(part('light', 'input'))
    await page.waitForTimeout(250)
    expect(await style(page, part('light', 'box'), 'border-top-color')).not.toBe(rest)
    expect(await style(page, part('light', 'list'), 'background-color')).toBe('rgb(255, 255, 255)')
  })
})
