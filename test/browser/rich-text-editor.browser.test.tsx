// @vitest-environment node
// The browser test of the Rich text editor: the real keys, the real clipboard, and the real layout in Chrome. Each test
// name starts with the id of a clause of the contract.
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'

let client: Client

const cell = (attrs = 'data-density="pointer"', width = 640) => `${attrs} style="width:${width}px;margin-bottom:24px"`

beforeAll(async () => {
  client = await openClient(
    {
      main: `${cell()} class="ms-30"`,
      touch: cell('data-density="touch"'),
      narrow: cell('data-density="pointer"', 240),
      rtl: cell('data-density="pointer" dir="rtl"', 240),
      light: cell('data-density="pointer" data-theme="light"'),
      long: cell(),
      reduced: cell('data-density="pointer" data-motion="reduced"'),
    },
    `
import { useState } from 'react'
import { RichTextEditor } from '@monorithm/react/components/rich-text-editor'
const lines = Array.from({ length: 60 }, (_, i) => 'Line ' + (i + 1)).join('\\n\\n')
function Kept(props) {
  const [value, setValue] = useState(props.start ?? '')
  return <><RichTextEditor label="Description" {...props} value={value} onValueChange={setValue} /><output>{value}</output></>
}
const cells = {
  main: <Kept start="one two" placeholder="Write" />, touch: <Kept start="one two" />, narrow: <Kept start="one" />, light: <Kept start="one two" />,
  rtl: <Kept start={'\\u0648\\u0627\\u062d\\u062f\\n\\nabc'} />, long: <Kept start={lines} />, reduced: <Kept start="one two" />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const bottom = (b: { y: number; height: number }) => b.y + b.height
const right = (b: { x: number; width: number }) => b.x + b.width
const text = (page: Page, id = 'main') => page.locator(`#${id} [data-part="text"]`)
const value = (page: Page, id = 'main') => page.locator(`#${id} output`).textContent()
const menu = (page: Page) => page.locator(SELECTION_MENU)
const wait = (page: Page, time: number) => page.waitForTimeout(time)
const SELECTION_MENU = '[data-part="selection-menu"]'
/** Waits for the end look of a surface: it is there, and it does not move. */
const still = (page: Page, selector: string) =>
  page.waitForFunction((s) => {
    const element = document.querySelector(s)
    return element && !element.hasAttribute('data-starting-style') && element.getAnimations().length === 0
  }, selector)
/** What has the focus: the part, and the format of a button. */
const focused = (page: Page) => page.evaluate(() => [document.activeElement?.getAttribute('data-part'), document.activeElement?.getAttribute('data-format')].filter(Boolean).join(' '))
const isMac = process.platform === 'darwin'
const command = isMac ? 'Meta' : 'Control'
/** Selects the last word of the text with a double click. */
async function selectWord(page: Page, id = 'main', word = 'two') {
  await text(page, id).evaluate((element, w) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent?.indexOf(w) ?? -1
      if (at < 0) continue
      const range = document.createRange()
      range.setStart(node, at)
      range.setEnd(node, at + w.length)
      node.parentElement?.scrollIntoView({ block: 'nearest' })
      const { left, top, width, height } = range.getBoundingClientRect()
      Object.assign(window, { place: [left + width / 2, top + height / 2] })
    }
  }, word)
  const [x, y] = await page.evaluate(() => (window as unknown as { place: [number, number] }).place)
  await page.mouse.dblclick(x, y)
  return { x, y }
}
/** The colors of an element: the text and the fill. */
const colors = async (locator: Locator) => locator.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Rich text editor in Chrome', () => {
  it('rich-text-editor/escape: Escape directly after a change goes to the toolbar, and the text does not take the focus back', async () => {
    const page = await client.open()
    await text(page).click()
    await page.keyboard.type('a')
    // The two events are in one task: the editor writes the change and its selection to the page after Escape.
    await text(page).evaluate((element) => {
      document.execCommand('insertText', false, 'x')
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    })
    await vi.waitFor(async () => expect(await value(page)).toContain('ax'))
    expect(await focused(page)).toBe('button undo')
  })

  it('rich-text-editor/keys: the keys of the computer set the formats, and typed marks and undo work in the real text', async () => {
    const page = await client.open()
    await text(page).click()
    await page.keyboard.press(isMac ? 'Meta+a' : 'Control+a')
    await page.keyboard.press(`${command}+b`)
    expect(await value(page)).toBe('**one two**')
    await page.keyboard.press(`${command}+Shift+Digit7`)
    expect(await value(page)).toBe('1. **one two**')
    // A new text in place of all the text has no format.
    await page.keyboard.press('Backspace')
    await page.keyboard.type('*a* `b`')
    expect(await value(page)).toBe('*a* `b`')
    await page.keyboard.press(`${command}+z`)
    expect(await value(page)).toBe('*a* \\`b\\`')
    await page.keyboard.press(isMac ? 'Meta+Shift+z' : 'Control+y')
    expect(await value(page)).toBe('*a* `b`')
    // The keyboard only: Escape closes the selection menu, and the next Escape goes to the toolbar. The selection stays.
    await page.keyboard.press('Enter')
    await page.keyboard.type('c d')
    await vi.waitFor(async () => expect(await value(page)).toBe('*a* `b`\n\nc d'))
    await page.keyboard.press(isMac ? 'Alt+Shift+ArrowLeft' : 'Control+Shift+ArrowLeft')
    await menu(page).waitFor()
    await page.keyboard.press('Escape')
    await menu(page).waitFor({ state: 'detached' })
    expect(await focused(page)).toBe('text')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    expect(await focused(page)).toBe('button bold')
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('text')
    expect(await page.evaluate(() => getSelection()?.toString())).toBe('d')
    await page.keyboard.type('e')
    expect(await value(page)).toBe('*a* `b`\n\nc **e**')
  })

  it('rich-text-editor/size: the text grows to 480 px and then scrolls, with the toolbar and the footer in view', async () => {
    const page = await client.open({ height: 1000 })
    const area = await box(page, '#long [data-part="text"]')
    expect(area.height).toBe(480)
    expect((await box(page, '#main [data-part="text"]')).height).toBe(96)
    await text(page, 'long').click()
    await page.keyboard.press(isMac ? 'Meta+ArrowDown' : 'Control+End')
    await page.keyboard.type(' end')
    await page.waitForFunction(() => (document.querySelector('#long [data-part="text"]')?.scrollTop ?? 0) > 500)
    // rich-text-editor/toolbar
    const parts = [await box(page, '#long [data-part="toolbar"]'), await box(page, '#long [data-part="text"]'), await box(page, '#long [data-part="footer"]')]
    expect(parts.map((part) => part.height)).toEqual([41, 480, 32])
    expect(parts[1]?.y).toBe(bottom(parts[0] as { y: number; height: number }))
    expect(await page.locator('#long [data-part="formats"]').textContent()).toBe('Paragraph')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  it('rich-text-editor/target: 32 px for pointer, 44 px for touch; rich-text-editor/density: the text is 14 px and 16 px', async () => {
    const page = await client.open()
    for (const [id, size, icon, font] of [['main', 32, 16, '14px'], ['touch', 44, 20, '16px']] as const) {
      const button = await box(page, `#${id} [data-format="bold"]`)
      expect([button.width, button.height]).toEqual([size, size])
      expect((await box(page, `#${id} [data-format="bold"] svg`)).width).toBe(icon)
      expect(await style(page, `#${id} [data-part="text"] p`, 'font-size')).toBe(font)
      expect((await box(page, `#${id} [data-format="italic"]`)).x - right(button)).toBe(2)
      const line = await box(page, `#${id} [data-part="separator"]`)
      expect([line.width, line.height]).toEqual([1, 20])
    }
    // The states of a button, in the two themes.
    for (const id of ['main', 'light']) {
      const root = page.locator(`#${id} [data-part="box"]`)
      const role = (name: string) => root.evaluate((e, n) => {
        const probe = e.appendChild(document.createElement('i'))
        probe.style.color = `var(--mono-color-role-${n})`
        const color = getComputedStyle(probe).color
        probe.remove()
        return color
      }, name)
      const bold = page.locator(`#${id} [data-format="bold"]`)
      expect(await colors(bold)).toEqual([await role('fg-2'), 'rgba(0, 0, 0, 0)'])
      await text(page, id).click()
      await page.keyboard.press(`${command}+b`)
      const on = [await role('fg-strong'), await role('selected')]
      await vi.waitFor(async () => expect(await colors(bold)).toEqual(on))
      expect(await style(page, `#${id} [data-format="undo"]`, 'opacity')).toBe('0.4')
      expect(await style(page, `#${id} [data-part="box"]`, 'border-top-color')).toBe(await role('ring'))
    }
  })

  it('rich-text-editor/overflow: a narrow toolbar has a More menu, and it scrolls to the button with the focus', async () => {
    const page = await client.open()
    const bar = page.locator('#narrow [data-part="toolbar"]')
    const names = await bar.getByRole('button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))
    expect(names.slice(0, 2)).toEqual(['More', 'Bold'])
    expect(await bar.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
    await text(page, 'narrow').click()
    await page.keyboard.type('x')
    await vi.waitFor(async () => expect(await value(page, 'narrow')).toContain('x'))
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    expect(await focused(page)).toBe('button codeBlock')
    await vi.waitFor(async () => {
      const [last, area] = [await box(page, '#narrow [data-format="codeBlock"]'), await box(page, '#narrow [data-part="toolbar"]')]
      expect(right(last)).toBeLessThanOrEqual(right(area))
    })
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: 'Undo' }).click()
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-part') === 'text')
    expect(await value(page, 'narrow')).toBe('one')
    // With sufficient width, the two buttons come back.
    await page.locator('#narrow').evaluate((e) => Object.assign((e as HTMLElement).style, { width: '500px' }))
    await page.waitForSelector('#narrow [data-format="undo"]')
  })

  it('rich-text-editor/direction: the toolbar starts at the right, the arrow keys follow it, and each block has its own direction', async () => {
    const page = await client.open()
    const [more, bold, area] = [await box(page, '#rtl [data-part="toolbar"] button'), await box(page, '#rtl [data-format="bold"]'), await box(page, '#rtl [data-part="toolbar"]')]
    expect(right(area) - right(more)).toBe(4)
    expect(bold.x).toBeLessThan(more.x)
    await text(page, 'rtl').click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    expect(await focused(page)).toBe('button bold')
    expect(await page.locator('#rtl [data-part="text"] p').evaluateAll((all) => all.map((p) => getComputedStyle(p).direction))).toEqual(['rtl', 'ltr'])
    const undo = page.locator('#main [data-format="undo"] svg')
    await page.locator('#main').evaluate((e) => e.setAttribute('dir', 'rtl'))
    expect(await undo.evaluate((e) => `${getComputedStyle(e).transform} ${getComputedStyle(e).scale}`)).toMatch(/-1/)
  })

  it('rich-text-editor/selection-menu: 150 ms after the selection, in the center above it, and the text keeps the focus', async () => {
    const page = await client.open()
    // The page measures the time itself. Thus a slow computer does not change the result.
    await page.evaluate((s) => {
      const times = { changed: 0, shown: 0 }
      document.addEventListener('selectionchange', () => {
        if (!times.shown) times.changed = performance.now()
      })
      new MutationObserver(() => {
        if (!times.shown && document.querySelector(s)) times.shown = performance.now()
      }).observe(document.body, { childList: true, subtree: true })
      Object.assign(window, { times })
    }, SELECTION_MENU)
    const at = await selectWord(page)
    await still(page, SELECTION_MENU)
    const times = await page.evaluate(() => (window as unknown as { times: { changed: number; shown: number } }).times)
    // The two clocks of the browser differ by 1 ms or less.
    expect(times.shown - times.changed).toBeGreaterThanOrEqual(149)
    const place = await box(page, SELECTION_MENU)
    expect([place.width, place.height]).toEqual([4 * 32 + 3 * 2 + 8, 40])
    const selected = await page.evaluate(() => getSelection()?.getRangeAt(0).getBoundingClientRect().toJSON())
    expect(place.x + place.width / 2).toBeCloseTo(selected.left + selected.width / 2, 0)
    expect(selected.top - bottom(place)).toBeCloseTo(8, 0)
    expect(await menu(page).getByRole('button').evaluateAll((all) => all.map((b) => [b.getAttribute('aria-label'), (b as HTMLElement).tabIndex]))).toEqual([['Bold', -1], ['Italic', -1], ['Strikethrough', -1], ['Inline code', -1]])
    await menu(page).getByRole('button', { name: 'Bold' }).click()
    expect(await value(page)).toBe('one **two**')
    expect([await menu(page).count(), await focused(page)]).toEqual([1, 'text'])
    expect(await menu(page).getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('true')
    // With no space above, it shows below the selection.
    await page.mouse.click(at.x + 200, at.y)
    await menu(page).waitFor({ state: 'detached' })
    await page.evaluate(() => document.querySelector('#main')?.scrollIntoView())
    await page.evaluate(() => scrollBy(0, 70))
    await selectWord(page)
    await still(page, SELECTION_MENU)
    const [below, word] = [await box(page, SELECTION_MENU), await page.evaluate(() => getSelection()?.getRangeAt(0).getBoundingClientRect().toJSON())]
    // The page is at a part of a pixel, and the menu is at a full pixel.
    expect(Math.abs(below.y - word.bottom - 8)).toBeLessThan(1)
  })

  it('rich-text-editor/selection-menu-close: typing, Escape, a scroll, and a new focus close it; it does not show in a code block', async () => {
    const page = await client.open({ height: 500 })
    const gone = () => menu(page).waitFor({ state: 'detached' })
    const show = async () => {
      await selectWord(page)
      await menu(page).waitFor()
    }
    // The menu stays away, also when the page scrolls again and the text keeps its selection and the focus.
    const staysAway = async () => {
      await gone()
      await page.evaluate(() => scrollBy(0, 20))
      await wait(page, 300)
      expect([await menu(page).count(), await focused(page), await page.evaluate(() => getSelection()?.toString())]).toEqual([0, 'text', 'two'])
    }
    await show()
    await page.keyboard.press('Escape')
    await staysAway()
    await show()
    await page.mouse.wheel(0, 60)
    await staysAway()
    await show()
    await page.locator('#touch [data-part="text"]').focus()
    await gone()
    await show()
    await page.keyboard.type('two')
    await gone()
    await page.keyboard.press(`${command}+Alt+KeyC`)
    await selectWord(page)
    await wait(page, 300)
    expect(await menu(page).count()).toBe(0)
  })

  it('rich-text-editor/selection-menu-touch: a selection by touch shows no menu', async () => {
    const page = await client.open({ hasTouch: true })
    const { x, y, height } = await box(page, '#main [data-part="text"] p')
    await page.touchscreen.tap(x + 10, y + height / 2)
    expect(await focused(page)).toBe('text')
    // The system changes the selection after a long press. The page gets no key and no press of a mouse.
    await text(page).evaluate((e) => getSelection()?.selectAllChildren(e))
    await wait(page, 300)
    expect(await menu(page).count()).toBe(0)
  })

  it('rich-text-editor/motion: the selection menu and the full-screen editor fade in for 150 ms, and only fade with reduced motion', async () => {
    const page = await client.open()
    const first = await entrance(page, SELECTION_MENU, () => selectWord(page))
    expect(first).toMatchObject({ opacity: '0', scale: '0.98' })
    expect(await style(page, SELECTION_MENU, 'transition-duration')).toBe('0.15s')
    await page.keyboard.press('Escape')
    await menu(page).waitFor({ state: 'detached' })
    const still = await entrance(page, SELECTION_MENU, () => selectWord(page, 'reduced'))
    expect([still.opacity, still.scale ?? '1', Number.parseFloat(String(still.translate ?? 0))]).toEqual(['0', '1', 0])
    const phone = await client.open({ width: 390, height: 844, hasTouch: true, reducedMotion: 'reduce' })
    const full = await entrance(phone, '[data-part="screen"]', () => phone.locator('#main [data-part="open"]').click())
    expect(Object.keys(full).filter((name) => ['scale', 'translate', 'transform'].includes(name))).toEqual([])
    expect(await style(phone, '[data-part="screen"]', 'transition-duration')).toBe('0.15s')
  })

  it('rich-text-editor/screen: the editor fills the part of the window above the keyboard, with the toolbar at its end', async () => {
    const page = await client.open({ width: 390, height: 844, hasTouch: true })
    // rich-text-editor/screen-focus: the focus is in the text at the end of the tap itself. If not, a phone opens no keyboard.
    const active = await page.locator('#main [data-part="open"]').evaluate((e) => ((e as HTMLElement).click(), document.activeElement?.getAttribute('data-part')))
    expect(active).toBe('text')
    await still(page, '[data-part="screen"]')
    const parts = async () => Promise.all(['screen', 'header', 'toolbar'].map((name) => box(page, `[data-part="screen"]${name === 'screen' ? '' : ` [data-part="${name}"]`}`)))
    const [screen, header, bar] = await parts()
    expect(screen).toEqual({ x: 0, y: 0, width: 390, height: 844 })
    expect([header?.height, bar?.height, bottom(bar as { y: number; height: number })]).toEqual([52, 52, 844])
    for (const name of ['cancel', 'done']) {
      const button = await box(page, `[data-part="${name}"]`)
      expect([button.height, button.width >= 44]).toEqual([44, true])
    }
    expect(await style(page, '[data-part="screen"] [data-part="text"] p', 'font-size')).toBe('16px')
    expect(await page.locator('[data-part="screen"] [data-part="toolbar"]').evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
    // Above the keyboard, the icons have the text color. In a field, they have the secondary text color.
    const icon = '[data-part="toolbar"] button[aria-pressed="false"]'
    expect(await style(page, `[data-part="screen"] ${icon}`, 'color')).toBe(await style(page, '[data-part="screen"] [data-part="text"]', 'color'))
    await page.keyboard.type(' x')
    expect(await page.locator('[data-part="screen"] [data-part="text"]').textContent()).toBe('one two x')
    // The on-screen keyboard: 291 px of the window.
    await page.evaluate(() => {
      Object.defineProperties(window.visualViewport, { height: { configurable: true, value: innerHeight - 291 }, offsetTop: { configurable: true, value: 0 } })
      window.visualViewport?.dispatchEvent(new Event('resize'))
    })
    await vi.waitFor(async () => expect(bottom((await parts())[2] as { y: number; height: number })).toBe(844 - 291))
  })

  it('rich-text-editor/layout-change: a new width keeps the text, the draft, and the focus', async () => {
    const page = await client.open({ width: 800, height: 700 })
    await text(page).click()
    await page.keyboard.type('!')
    await page.setViewportSize({ width: 500, height: 700 })
    await page.keyboard.type('?')
    expect([await value(page), await focused(page)]).toEqual(['one two!?', 'text'])
    await text(page).evaluate((e) => (e as HTMLElement).blur())
    await page.locator('#main [data-part="open"]').click()
    await page.keyboard.type(' draft')
    await page.setViewportSize({ width: 900, height: 700 })
    expect(await page.locator('[data-part="screen"] [data-part="text"]').textContent()).toBe('one two!? draft')
    await page.locator('[data-part="done"]').click()
    await page.locator('[data-part="screen"]').waitFor({ state: 'detached' })
    expect([await value(page), await focused(page)]).toEqual(['one two!? draft', 'text'])
  })

  it('rich-text-editor/keyboard-toolbar: on a tablet, the toolbar is above the keyboard, and with a hardware keyboard at the top of the box', async () => {
    const page = await client.open({ width: 820, height: 900, hasTouch: true })
    const keyboard = (height: number) =>
      page.evaluate((h) => {
        Object.defineProperties(window.visualViewport, { height: { configurable: true, value: innerHeight - h }, offsetTop: { configurable: true, value: 0 } })
        window.visualViewport?.dispatchEvent(new Event('resize'))
      }, height)
    const top = await box(page, '#main [data-part="toolbar"]')
    await text(page).click()
    // The bar of a hardware keyboard is about 70 px high.
    await keyboard(70)
    expect(await box(page, '#main [data-part="toolbar"]')).toEqual(top)
    await keyboard(350)
    await page.waitForSelector('#main [data-place="keyboard"]')
    const bar = await box(page, '#main [data-part="toolbar"]')
    expect([bar.x, bar.width, bar.height, bottom(bar)]).toEqual([0, 820, 52, 900 - 350])
    await page.locator('#main [data-format="bold"]').click()
    expect(await focused(page)).toBe('text')
    await keyboard(0)
    await page.waitForSelector('#main [data-place="field"]')
    // A different field with the focus: the toolbar of the first field is in its box.
    await text(page, 'touch').click()
    await keyboard(350)
    await page.waitForSelector('#touch [data-place="keyboard"]')
    expect(await page.locator('#main [data-part="toolbar"]').getAttribute('data-place')).toBe('field')
  })
})
