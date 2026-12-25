// @vitest-environment node
// The browser test of the Action bar: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract. The bar has no motion, thus there is no test of the reduced motion.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'
import { forceColors, styles } from './navigation'

let client: Client
/** A page of the App shell, with its tab bar. The tab bar changes the bar in each page that has one. */
let shell: Client
/** A Chrome with no screen has no keyboard. The page gives the change of the visual viewport that a phone gives. */
const KEYBOARD = `<script>
const viewport = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 })
Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
window.keyboard = (height) => { viewport.height = innerHeight - height; viewport.dispatchEvent(new Event('resize')) }
</script>`
const keyboard = (page: Page, height: number) => page.evaluate((px) => (window as unknown as { keyboard: (px: number) => void }).keyboard(px), height)
const wide = 'style="width:600px"'

beforeAll(async () => {
  const opened = openClient(
    {
      auto: `data-density="pointer"`,
      row: `data-density="pointer" ${wide}`,
      rtl: `data-density="pointer" dir="rtl" ${wide}`,
      stack: `data-density="touch" style="width:320px"`,
      narrow: `data-density="pointer" style="width:240px"`,
      longrow: `data-density="touch" style="width:288px"`,
      longstack: `data-density="touch" style="width:288px"`,
      words: `data-density="touch" style="width:160px"`,
      bottom: `data-density="pointer" data-theme="dark" style="width:320px;height:200px;overflow:auto"`,
      light: `data-density="pointer" data-theme="light" style="width:320px;height:200px;overflow:auto"`,
      flush: `data-density="touch" data-theme="dark" style="width:390px;height:260px;overflow:auto;padding:0 16px"`,
    },
    `
import { ActionBar } from '@monorithm/react/components/action-bar/action-bar'
import { Button } from '@monorithm/react/components/button/button'
const one = (props) => <ActionBar secondary={<Button variant="ghost">Cancel</Button>} primary={<Button variant="primary">Save</Button>} start="Saved" {...props} />
const long = one({ layout: 'row', start: undefined, secondary: <Button variant="ghost">Go back to the list</Button>, primary: <Button variant="primary">Save the account</Button> })
const small = { start: <>quarterly_report_of_the_last_year_and_the_next_one.pdf <Button size="sm">Undo</Button></>, primary: <Button variant="primary">Save the changes of the year and publish the_report_of_the_last_year_and_the_next_one</Button> }
const page = (props) => <><div style={{ height: 600 }}>Content</div>{one({ placement: 'bottom', layout: 'row', ...props })}</>
const cells = { auto: one(), row: one({ layout: 'row' }), rtl: one({ layout: 'row' }), stack: one({ layout: 'stack' }), narrow: long, longrow: one({ layout: 'row', ...small }), longstack: one({ layout: 'stack', ...small }), words: one({ start: <>Saved 2 minutes ago <Button size="sm">Undo</Button></> }), bottom: page(), light: page(), flush: page({ layout: 'stack', flush: true }) }
`,
  )
  shell = await openClient(
    { shell: `data-density="touch" data-theme="light"` },
    `
import { ActionBar } from '@monorithm/react/components/action-bar/action-bar'
import { AppShell } from '@monorithm/react/components/app-shell/app-shell'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
import { Button } from '@monorithm/react/components/button/button'
import { IconSearch } from '@monorithm/react/icons'
// The label of the last destination has two lines at 360 px: the tab bar is higher than its token.
const destinations = ['Home', 'Orders', 'Reports of the last month and of the year'].map((label) => ({ value: label, label, icon: <IconSearch />, href: '#' + label }))
const fields = Array.from({ length: 14 }, (_, i) => <input key={i} aria-label={'Field ' + i} style={{ display: 'block', height: 44, marginBottom: 40 }} />)
const bar = <ActionBar id="bar" placement="bottom" flush secondary={<Button variant="ghost">Cancel</Button>} primary={<Button variant="primary">Save</Button>} />
const small = (id) => <ActionBar id={id} placement="bottom" layout="row" primary={<Button>Apply</Button>} />
const panel = <div id="panel" style={{ height: 200, overflow: 'auto', position: 'relative', marginBottom: 40 }}><div style={{ height: 400 }} />{small('panel-bar')}</div>
const sheet = <BottomSheet title="Filter" trigger={<Button>Filter</Button>}><div style={{ height: 1200 }}><input aria-label="Name" /></div>{small('sheet-bar')}</BottomSheet>
const editor = <div role="textbox" aria-label="Text" contentEditable suppressContentEditableWarning style={{ minHeight: 44, marginBottom: 40 }} />
const cells = { shell: <AppShell label="Main" current="Home" groups={[{ destinations }]}><div>{sheet}{fields}{editor}{panel}{bar}</div></AppShell> }
`,
    KEYBOARD,
  )
  client = await opened
}, 60_000)

afterAll(async () => {
  await Promise.all([client?.browser.close(), shell?.browser.close()])
})

const BAR = '[data-mono="action-bar"]'
/** The time limit of a poll on a slow computer. */
const SLOW = { timeout: 10_000 }
const parts = async (page: Page, id: string) => ({
  bar: await box(page, `#${id} ${BAR}`),
  start: await box(page, `#${id} [data-part="start"]`),
  cancel: await box(page, `#${id} [data-variant="ghost"]`),
  save: await box(page, `#${id} [data-variant="primary"]`),
})

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('ActionBar in Chrome', () => {
  it('action-bar/row and action-bar/start: at the end side, with the primary action last and a gap of 8 px', async () => {
    const p = await parts(await client.open(), 'auto')
    expect(p.save.x + p.save.width).toBeCloseTo(p.bar.x + p.bar.width, 0)
    expect(p.save.x - (p.cancel.x + p.cancel.width)).toBeCloseTo(8, 0)
    expect(p.start.x).toBeCloseTo(p.bar.x, 0)
    expect(p.save.height).toBe(32)
  })

  it('action-bar/direction: in right-to-left, the primary action is the leftmost action', async () => {
    const p = await parts(await client.open(), 'rtl')
    expect(p.save.x).toBeCloseTo(p.bar.x, 0)
    expect(p.cancel.x - (p.save.x + p.save.width)).toBeCloseTo(8, 0)
    expect(p.start.x + p.start.width).toBeCloseTo(p.bar.x + p.bar.width, 0)
  })

  it('action-bar/stack: at 390 px, one column at the full width, the primary action at the top, a gap of 12 px', async () => {
    const page = await client.open({ width: 390, height: 800 })
    const p = await parts(page, 'auto')
    expect([p.save.width, p.cancel.width]).toEqual([p.bar.width, p.bar.width])
    expect(p.cancel.y - (p.save.y + p.save.height)).toBeCloseTo(12, 0)
    expect(p.start.y).toBeGreaterThan(p.cancel.y)
    expect(p.save.height).toBe(40)
  })

  it('action-bar/container and action-bar/density: a row stays a row at 390 px, and a column has 52 px for touch', async () => {
    const small = await parts(await client.open({ width: 390, height: 800 }), 'row')
    expect(small.save.y).toBe(small.cancel.y)
    const p = await parts(await client.open(), 'stack')
    expect([p.save.height, p.cancel.height, p.save.width]).toEqual([52, 52, 320])
  })

  it('action-bar/wrap: actions that do not fit go to a second row at the end side', async () => {
    const page = await client.open()
    const bar = await box(page, `#narrow ${BAR}`)
    const back = await box(page, '#narrow [data-variant="ghost"]')
    const save = await box(page, '#narrow [data-variant="primary"]')
    expect(save.y).toBeGreaterThan(back.y)
    expect(save.x + save.width).toBeCloseTo(bar.x + bar.width, 0)
    expect(back.x + back.width).toBeLessThanOrEqual(bar.x + bar.width + 1)
    // A label, or a text at the start side, that is longer than the bar goes to more lines. An action next to a text is small.
    for (const id of ['longrow', 'longstack']) {
      const long = await parts(page, id)
      expect([long.save.x >= long.bar.x, long.save.x + long.save.width <= long.bar.x + long.bar.width]).toEqual([true, true])
      const [label, undo] = [await box(page, `#${id} [data-variant="primary"] [data-part="label"]`), await box(page, `#${id} [data-size="sm"]`)]
      expect([label.x > long.save.x, label.x + label.width < long.save.x + long.save.width, label.height < long.save.height]).toEqual([true, true, true])
      expect([undo.height, undo.width < 100, undo.x + undo.width <= long.bar.x + long.bar.width]).toEqual([36, true, true])
      expect(await page.locator(`#${id}`).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    }
    // The user makes the text larger. The action goes below the text, thus each line of the text ends between two words.
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    const broken = await page.locator('#words [data-part="start"]').evaluate((el) => {
      const text = el.firstChild as Text
      const range = document.createRange()
      return [...text.data.matchAll(/\S+/g)].flatMap(({ 0: word, index }) => {
        range.setStart(text, index)
        range.setEnd(text, index + word.length)
        return range.getClientRects().length > 1 ? word : []
      })
    })
    expect([broken, await page.locator('#words').evaluate((el) => el.scrollWidth - el.clientWidth)]).toEqual([[], 0])
  })

  it('action-bar/bottom and action-bar/forced-colors: the bar stays at the bottom edge, with the fill and the line of the two themes', async () => {
    const page = await client.open()
    for (const [id, fill, line] of [['bottom', 'rgb(20, 20, 20)', 'rgb(37, 37, 37)'], ['light', 'rgb(255, 255, 255)', 'rgb(235, 235, 235)']] as const) {
      const cell = await box(page, `#${id}`)
      const bar = await box(page, `#${id} ${BAR}`)
      expect(bar.y + bar.height).toBeCloseTo(cell.y + cell.height, 0)
      expect(await style(page, `#${id} ${BAR}`, 'background-color')).toBe(fill)
      expect(await style(page, `#${id} ${BAR}`, 'border-top-color')).toBe(line)
      expect([await style(page, `#${id} ${BAR}`, 'border-top-width'), await style(page, `#${id} ${BAR}`, 'padding')]).toEqual(['1px', '16px'])
    }
    const { CanvasText } = await forceColors(page)
    expect(await styles(page, [`#bottom ${BAR}`, 'border-top-color'], [`#bottom ${BAR}`, 'border-top-width'])).toEqual([CanvasText, '1px'])
  })

  it('action-bar/flush: the actions align with the content, and the fill and the line go over the margin with no scroll to the side', async () => {
    const page = await client.open({ width: 600, height: 2000 })
    const cell = await box(page, '#flush')
    const { bar, save } = await parts(page, 'flush')
    expect([bar.x - cell.x, bar.width, save.x - cell.x, save.width]).toEqual([16, 358, 16, 358])
    expect(await page.locator('#flush').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    // The two margins, and the box between them, have the same line and the same fill.
    for (const x of [cell.x + 4, cell.x + 200, cell.x + 385]) {
      expect(await pixel(page, x, bar.y)).toBe('rgb(37, 37, 37)')
      expect(await pixel(page, x, bar.y + 8)).toBe('rgb(20, 20, 20)')
      expect(await pixel(page, x, bar.y - 2)).not.toBe('rgb(20, 20, 20)')
    }
    // The margin of the App shell: the width of the window sets it, not the density.
    for (const [width, margin] of [[600, 16], [800, 24], [1100, 40]] as const) {
      await page.setViewportSize({ width, height: 2000 })
      expect(await style(page, `#flush ${BAR}`, 'border-image-outset')).toBe(`0 ${margin}px`)
    }
  })

  it('action-bar/bottom: in a window that is less than 320 px high, the bar stays at the end of the content', async () => {
    expect(await style(await client.open({ height: 320 }), `#light ${BAR}`, 'position')).toBe('sticky')
    const page = await client.open({ height: 319 })
    const cell = await box(page, '#light')
    expect((await box(page, `#light ${BAR}`)).y).toBeGreaterThan(cell.y + cell.height)
  })

  it('action-bar/tab-bar: on a phone, the bar stays above the tab bar, also above a tab bar with a label on two lines', async ({ expect }) => {
    const page = await shell.open({ width: 360, height: 640, hasTouch: true })
    const tabs = await box(page, '[data-mono="tab-bar"]')
    const bar = await box(page, '#bar')
    expect(tabs.height).toBeGreaterThan(56)
    expect(bar.y + bar.height).toBeCloseTo(tabs.y, 0)
    // Each action is on the screen, and nothing covers it.
    for (const name of ['Save', 'Cancel']) await page.getByRole('button', { name }).click({ trial: true, timeout: 2000 })
    // A tab bar that is not in the App shell has the height of its token.
    await page.evaluate(() => document.documentElement.style.removeProperty('--app-shell-tab-bar'))
    const second = await box(page, '#bar')
    expect(second.y + second.height).toBe(640 - 56)
    // A dialog covers the tab bar, thus its bar stays at the bottom edge.
    await page.locator('#bar').evaluate((el) => el.parentElement?.setAttribute('role', 'dialog'))
    const third = await box(page, '#bar')
    expect(third.y + third.height).toBe(640)
    await page.locator('#bar').evaluate((el) => el.parentElement?.removeAttribute('role'))
    // The panel comes into the window with a scroll of the page. The tab bar does not cover it, thus its bar is at its bottom edge.
    await page.evaluate(() => scrollTo(0, 9999))
    await expect.poll(async () => (await box(page, '#panel')).y, SLOW).toBeLessThan(400)
    const free = async () => (await box(page, '#panel')).y + 200 - (await box(page, '#panel-bar')).y - (await box(page, '#panel-bar')).height
    await expect.poll(async () => Math.round(await free()), SLOW).toBe(0)
    // From 768 px, no tab bar shows, and the bar is at the bottom edge.
    const wideBar = await box(await shell.open({ width: 800, height: 640 }), '#bar')
    expect(wideBar.y + wideBar.height).toBe(640)
  })

  it('action-bar/keyboard-inset: the bar is above the keyboard in the page, and at the bottom edge of a panel or a sheet above the keyboard', async ({ expect }) => {
    const page = await shell.open({ width: 360, height: 640, hasTouch: true })
    await page.evaluate(() => scrollTo(0, 9999))
    const bottom = (selector: string) => page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().bottom))
    await keyboard(page, 300)
    await expect.poll(() => bottom('#bar'), SLOW).toBe(640 - 300)
    // The keyboard covers only a small part of the panel.
    await expect.poll(async () => (await bottom('#panel-bar')) - Math.min(await bottom('#panel'), 640 - 300), SLOW).toBe(0)
    expect(await bottom('#panel')).toBeGreaterThan(640 - 300)
    // The keyboard leaves less than 320 px, for example on a phone in landscape: the bar does not cover the fields (action-bar/bottom).
    await keyboard(page, 321)
    await expect.poll(() => style(page, '#bar', 'position'), SLOW).toBe('static')
    await keyboard(page, 320)
    await expect.poll(() => bottom('#bar'), SLOW).toBe(640 - 320)
    await keyboard(page, 0)
    await page.getByRole('button', { name: 'Filter' }).click()
    // The sheet itself moves above the keyboard (bottom-sheet/keyboard-order), and it opens at its full height for a field.
    await page.getByLabel('Name').focus()
    await expect(page.locator('[role="dialog"][data-snap="full"]').count()).resolves.toBe(1)
    await keyboard(page, 300)
    const free = () => page.locator('#sheet-bar').evaluate((el) => Math.round((el.closest('[role="dialog"]')?.getBoundingClientRect().bottom ?? 0) - el.getBoundingClientRect().bottom))
    await page.waitForTimeout(300)
    await expect.poll(free, SLOW).toBe(0)
  })

  // A poll finds its test only with the expect of the test, because the tests run at the same time.
  it('action-bar/focus-hidden: the bar does not cover the control that gets the focus, and a press ends before the page scrolls', async ({ expect }) => {
    const page = await shell.open({ width: 360, height: 640, hasTouch: true })
    const read = (name: string) =>
      page.getByLabel(name, { exact: true }).evaluate((field, bar) => {
        const edge = document.querySelector(bar)?.getBoundingClientRect().top ?? 0
        const { top, bottom } = field.getBoundingClientRect()
        return { focus: field === document.activeElement, top, free: Math.round(edge - bottom), scroll: Math.round(scrollY) }
      }, '#bar')
    // The bar covers 24 px of a field, and a press is on the part that shows.
    const first = await read('Field 6')
    await page.evaluate((distance) => scrollBy(0, distance), -first.free - 24)
    const before = await read('Field 6')
    expect(before.free).toBe(-24)
    await page.mouse.move(60, before.top + 4)
    await page.mouse.down()
    await page.waitForTimeout(100)
    expect(await read('Field 6')).toEqual({ ...before, focus: true })
    await page.mouse.up()
    await expect.poll(async () => (await read('Field 6')).free, SLOW).toBeGreaterThanOrEqual(8)
    for (const name of Array.from({ length: 7 }, (_, i) => `Field ${i + 7}`)) {
      await page.keyboard.press('Tab')
      await expect.poll(() => read(name), SLOW).toMatchObject({ focus: true })
      await expect.poll(async () => (await read(name)).free, SLOW).toBeGreaterThanOrEqual(8)
    }
    // The line that the user writes stays above the bar.
    await page.keyboard.press('Tab')
    for (let line = 0; line < 12; line += 1) {
      await page.keyboard.type(`Line ${line}`)
      await page.waitForTimeout(50)
      const free = await page.evaluate(() => {
        const range = getSelection()?.getRangeAt(0).cloneRange()
        range?.setStart(range.startContainer, 0)
        return (document.querySelector('#bar')?.getBoundingClientRect().top ?? 0) - (range?.getBoundingClientRect().bottom ?? 9999)
      })
      expect(free, `Line ${line}`).toBeGreaterThan(0)
      await page.keyboard.press('Enter')
    }
  })

  it('action-bar/order: the keyboard focus shows the ring on each action', async () => {
    const page = await client.open()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Cancel')
    expect(await style(page, '#auto [data-variant="ghost"]', 'outline-width')).toBe('2px')
  })
})

/** The color of one pixel of the page, as the text of a computed color. */
async function pixel(page: Page, x: number, y: number): Promise<string> {
  const image = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } })
  return page.evaluate(async (data) => {
    const picture = new Image()
    picture.src = `data:image/png;base64,${data}`
    await picture.decode()
    const context = document.createElement('canvas').getContext('2d')
    if (!context) throw new Error('No 2D context')
    context.drawImage(picture, 0, 0)
    return `rgb(${[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ')})`
  }, image.toString('base64'))
}
