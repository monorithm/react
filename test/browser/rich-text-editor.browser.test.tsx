// @vitest-environment node
// The browser test of the Rich text editor: the real keys, the real clipboard, and the real layout in Chrome. Each test
// name starts with the id of a clause of the contract.
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { type Client, openClient } from './bundle'
import { AT_BLUR, atBlurCells, expectOnePress } from './error-at-blur'
import { box, entrance, style } from './harness'
import { forceColors } from './navigation'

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
      error: cell(),
      code: cell('data-density="touch"'),
      wrapped: cell('data-density="touch"'),
      levels: cell('data-density="touch"'),
      arabic: cell('data-density="pointer" lang="ar" dir="rtl"'),
      english: cell(),
      press: cell(),
      counts: cell('data-density="touch"'),
      fixed: cell('data-density="touch"'),
      copy: cell('style="width:480px"'),
      ...atBlurCells('editor', cell()),
    },
    `
import { useState } from 'react'
import { Prose } from '@monorithm/react/components/prose/prose'
import { RichTextEditor } from '@monorithm/react/components/rich-text-editor'
const code = ['\`\`\`', ...Array.from({ length: 60 }, (_, i) => 'row ' + (i + 1)), '\`\`\`'].join('\\n')
const levels = Array.from({ length: 6 }, (_, i) => (i + 1) + '. Step\\n   - part').join('\\n')
const lines = Array.from({ length: 60 }, (_, i) => 'Line ' + (i + 1)).join('\\n\\n')
function Kept(props) {
  const [value, setValue] = useState(props.start ?? '')
  return <><RichTextEditor label="Description" {...props} value={value} onValueChange={setValue} /><output>{value}</output></>
}
${AT_BLUR}
const cells = {
  main: <Kept start="one two" placeholder="Write" />, touch: <Kept start="one two" />, narrow: <Kept start="one" />, light: <Kept start="one two" />,
  rtl: <Kept start={'\\u0648\\u0627\\u062d\\u062f\\n\\nabc'} />, long: <Kept start={lines} />, reduced: <Kept start="one two" />,
  error: <Kept error="Write a description." limit={100} />,
  code: <Kept start={code} />, wrapped: <Kept start={'word '.repeat(200).trim()} />, levels: <><Kept start={levels} /><Prose markdown={levels} /></>,
  arabic: <Kept start={'\\u0648\\u0627\\u062d\\u062f *\\u062d\\u0642\\u064a\\u0628\\u0629* ***\\u062e\\u0641\\u064a\\u0641***'} />, english: <Kept start="one *two* ***three***" />,
  ...atBlur('editor', { of: RichTextEditor }),
  press: <><RichTextEditor label="Description" limit={5} /><button type="button" onClick={() => (window.clicks = (window.clicks ?? 0) + 1)} style={{ height: 20 }}>Next</button></>,
  counts: <form><RichTextEditor label="Message" name="message" limit={5} locale="en" /><button type="reset">Reset</button></form>,
  fixed: <RichTextEditor label="Message" value="abc" limit={5} locale="en" />,
  copy: <><Prose markdown="one *two* **three**" /><div lang="ja"><Prose markdown="one *two* **three**" /></div><p lang="ja">one <em>two</em> <strong>three</strong></p><p>one <em>two <span lang="ar">two</span></em> <strong lang="ja"><i>three</i></strong></p><Kept /></>,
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
/** An on-screen keyboard with this height, in px. The user can move the visual viewport down (offset), and zoom with two fingers. */
const keyboard = (page: Page, height: number, { offset = 0, scale = 1 } = {}) =>
  page.evaluate(
    ([h, top, zoom]) => {
      const value = { height: (innerHeight - h) / zoom, offsetTop: top, scale: zoom }
      for (const [name, v] of Object.entries(value)) Object.defineProperty(window.visualViewport, name, { configurable: true, value: v })
      window.visualViewport?.dispatchEvent(new Event('resize'))
    },
    [height, offset, scale] as const,
  )
/** The line of the caret, and the top of the toolbar of its editor. */
const caret = (page: Page) =>
  page.evaluate(() => {
    const { startContainer: node, startOffset } = getSelection()!.getRangeAt(0)
    const range = document.createRange()
    range.setStart(node, startOffset)
    // An empty line has a line break. At the start of a line that wraps, the last place is the line of the caret.
    const { top, bottom } = [...range.getClientRects()].at(-1) ?? ((node.childNodes[startOffset] ?? node.lastChild) as Element).getBoundingClientRect()
    return { top, bottom, toolbar: document.activeElement!.closest('[data-mono="rich-text-editor"]')!.querySelector('[data-part="toolbar"]')!.getBoundingClientRect().top }
  })
/** Taps on the text box, at the start or at the end of a line that is in the lower part of the window. */
async function tapLine(page: Page, id: string, find: string | number) {
  const at = await text(page, id).evaluate((element, target) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    const boxOf = (node: Node, i: number) => (range.setStart(node, i), range.setEnd(node, i + 1), range.getBoundingClientRect())
    let [node, place] = [walker.nextNode()!, 0]
    if (typeof target === 'string') while (node.textContent !== target) node = walker.nextNode()!
    else for (let line = 0; line < target; place++) if (boxOf(node, place + 1).top > boxOf(node, place).top + 5) line++
    const last = typeof target === 'string' ? target.length - 1 : place
    element.scrollTop += boxOf(node, last).top - element.getBoundingClientRect().top - element.clientHeight / 2
    // The box that scrolls: the page, or the dialog.
    const box = element.closest<HTMLElement>('[data-scrolls]') ?? document.scrollingElement!
    box.scrollTop += boxOf(node, last).top - 700
    const { left, right, top } = boxOf(node, last)
    return { x: typeof target === 'string' ? right - 1 : left + 1, y: top + 8 }
  }, find)
  await page.touchscreen.tap(at.x, at.y)
}
/** The count and the error of a field, and if assistive technology reads it as valid. */
const state = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate((cell) => {
    const [count, error] = ['count', 'error'].map((part) => cell.querySelector(`[data-part="${part}"]`)?.textContent ?? null)
    return [count, error, cell.querySelector('[aria-invalid="true"]') ? 'not valid' : 'valid']
  })
/** The colors of an element: the text and the fill. */
const colors = async (locator: Locator) => locator.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])

// A computer with much other work is slow. The usual limit of one second is then too short.
const SLOW = { timeout: 10_000, interval: 50 }

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Rich text editor in Chrome', () => {
  it('rich-text-editor/escape: Escape directly after a change goes to the toolbar, and the text does not take the focus back', async () => {
    const page = await client.open({ only: ['main'] })
    await text(page).click()
    await page.keyboard.type('a')
    // The two events are in one task: the editor writes the change and its selection to the page after Escape.
    await text(page).evaluate((element) => {
      document.execCommand('insertText', false, 'x')
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    })
    await vi.waitFor(async () => expect(await value(page)).toContain('ax'), SLOW)
    expect(await focused(page)).toBe('button undo')
  })

  it('rich-text-editor/escape: in the full-screen editor, Tab goes past the text one time after Escape, and then the text is a stop again', async () => {
    const page = await client.open({ width: 390, height: 844, only: ['main'] })
    const stops = async (key: string, count: number) => {
      const all: string[] = []
      for (let i = 0; i < count; i += 1) {
        await page.keyboard.press(key)
        all.push(await focused(page))
      }
      return all
    }
    // rich-text-editor/screen-focus: on a slow device, no frame comes between two presses of Tab. The focus stays in the editor.
    await page.evaluate(() => void (window.requestAnimationFrame = () => 0))
    await page.locator('#main [data-part="open"]').click()
    await page.keyboard.type('x')
    await page.keyboard.press('Escape')
    expect(await focused(page)).toBe('button bold')
    expect(await stops('Tab', 5)).toEqual(['cancel', 'done', 'text', 'button bold', 'cancel'])
    await page.locator('[data-part="screen"] [data-part="text"]').focus()
    await page.keyboard.press('Escape')
    expect(await stops('Shift+Tab', 5)).toEqual(['done', 'cancel', 'button bold', 'text', 'done'])
    // A press on the title puts the focus on the editor itself.
    await page.locator('[data-part="screen"] [data-part="title"]').click()
    expect(await stops('Shift+Tab', 3)).toEqual(['button bold', 'text', 'done'])
  })

  it('rich-text-editor/typing: on a slow device, the text after a typed mark does not have its format', async () => {
    const page = await client.open({ only: ['main'] })
    await text(page).click()
    await page.keyboard.press(isMac ? 'Meta+a' : 'Control+a')
    await page.keyboard.press('Backspace')
    /** The event for the new caret comes one second after the change. */
    const late = () =>
      page.evaluate(() => {
        const event = new Event('selectionchange')
        Object.defineProperty(event, 'timeStamp', { value: performance.now() + 1000 })
        document.dispatchEvent(event)
      })
    for (const typed of ['*a*', ' b `c`', ' d **e**', ' f']) {
      await page.keyboard.type(typed)
      await late()
      await vi.waitFor(async () => expect(await page.locator('#main [data-part="toolbar"] [aria-pressed="true"]').count()).toBe(0), SLOW)
    }
    expect(await value(page)).toBe('*a* b `c` d **e** f')
    // Each press on a format changes the format of the caret at the same place.
    for (const format of ['i', 'b', 'i']) {
      await page.keyboard.press(`${command}+${format}`)
      await late()
    }
    await page.keyboard.type('g')
    expect(await value(page)).toBe('*a* b `c` d **e** f**g**')
    // A caret that moves takes the format of its new place.
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    await late()
    await page.keyboard.type('h')
    expect(await value(page)).toBe('*a* b `c` d **e** f**gh**')
    // Undo brings back the format of the caret.
    await page.keyboard.press(`${command}+b`)
    await page.keyboard.type('i')
    await page.keyboard.press(`${command}+z`)
    await late()
    await page.keyboard.type('j')
    expect(await value(page)).toBe('*a* b `c` d **e** f**gh**j')
    // A selection that closes gives the format of the letters before the caret. The bold of "k" is not the same in each browser.
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.type(' *k*')
    await wait(page, 250)
    for (const pressed of ['Shift+ArrowLeft', 'Shift+ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(pressed)
      await late()
    }
    await page.keyboard.type('l')
    expect(await value(page)).toMatch(/\*kl\*/)
  })

  it('rich-text-editor/keys: the keys of the computer set the formats, and typed marks and undo work in the real text', async () => {
    const page = await client.open({ only: ['main'] })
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
    await vi.waitFor(async () => expect(await value(page)).toBe('*a* `b`\n\nc d'), SLOW)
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

  it('rich-text-editor/size: on paper, all the text shows', async () => {
    for (const [part, width, most] of [['text', 1000, 480], ['preview', 390, 422]] as const) {
      const page = await client.open({ width, height: 844, only: ['long'] })
      const height = () => page.locator(`#long [data-part="${part}"]`).evaluate((el) => [el.getBoundingClientRect().height, el.scrollHeight - el.clientHeight] as const)
      expect((await height())[0], part).toBe(most)
      await page.emulateMedia({ media: 'print' })
      const [paper, rest] = await height()
      expect([paper > most, rest], part).toEqual([true, 0])
    }
  })

  it('rich-text-editor/size: after the print, a text that scrolls is at the same place', async () => {
    const page = await client.open({ height: 844, only: ['long'] })
    const place = () => page.locator('#long [data-part="text"]').evaluate((el) => el.scrollTop)
    await page.locator('#long [data-part="text"]').evaluate((el) => (el.scrollTop = 200))
    await page.emulateMedia({ media: 'print' })
    // The page gets its layout for the paper.
    expect(await place()).toBe(0)
    await page.emulateMedia({ media: 'screen' })
    expect(await place()).toBe(200)
  })

  it('rich-text-editor/size: the text grows to 480 px and then scrolls, with the toolbar and the footer in view', async () => {
    const page = await client.open({ height: 1000, only: ['main', 'long'] })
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
    const page = await client.open({ only: ['main', 'touch', 'light'] })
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
      await vi.waitFor(async () => expect(await colors(bold)).toEqual(on), SLOW)
      expect(await style(page, `#${id} [data-format="undo"]`, 'opacity')).toBe('0.4')
      expect(await style(page, `#${id} [data-part="box"]`, 'border-top-color')).toBe(await role('ring'))
    }
  })

  it('rich-text-editor/overflow: a narrow toolbar has a More menu, and it scrolls to the button with the focus', async () => {
    const page = await client.open({ only: ['narrow'] })
    const bar = page.locator('#narrow [data-part="toolbar"]')
    const names = await bar.getByRole('button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))
    expect(names.slice(0, 2)).toEqual(['More', 'Bold'])
    expect(await bar.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
    await text(page, 'narrow').click()
    await page.keyboard.type('x')
    await vi.waitFor(async () => expect(await value(page, 'narrow')).toContain('x'), SLOW)
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    expect(await focused(page)).toBe('button codeBlock')
    await vi.waitFor(async () => {
      const [last, area] = [await box(page, '#narrow [data-format="codeBlock"]'), await box(page, '#narrow [data-part="toolbar"]')]
      expect(right(last)).toBeLessThanOrEqual(right(area))
    }, SLOW)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: 'Undo' }).click()
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-part') === 'text')
    expect(await value(page, 'narrow')).toBe('one')
    // With sufficient width, the two buttons come back.
    await page.locator('#narrow').evaluate((e) => Object.assign((e as HTMLElement).style, { width: '500px' }))
    await page.waitForSelector('#narrow [data-format="undo"]')
  })

  it('rich-text-editor/toolbar-keys: a press between two buttons keeps the focus in the text', async () => {
    for (const isPhone of [false, true]) {
      const page = await client.open({ only: ['main'], ...(isPhone && { width: 390, height: 844, hasTouch: true }) })
      if (isPhone) await page.locator('#main [data-part="open"]').tap()
      else await text(page).click()
      await vi.waitFor(async () => expect(await focused(page)).toBe('text'), SLOW)
      const line = await page.locator('[data-part="toolbar"] [data-part="separator"]').first().boundingBox()
      const at = [line!.x + line!.width / 2, line!.y + line!.height / 2] as const
      if (isPhone) await page.touchscreen.tap(...at)
      else await page.mouse.click(...at)
      expect(await focused(page), `${isPhone}`).toBe('text')
      await page.keyboard.type('x')
      expect(await page.locator('[data-part="text"]').last().textContent()).toContain('x')
    }
  })

  it('rich-text-editor/direction: the toolbar starts at the right, the arrow keys follow it, and each block has its own direction', async () => {
    const page = await client.open({ only: ['main', 'rtl'] })
    const [more, bold, area] = [await box(page, '#rtl [data-part="toolbar"] button'), await box(page, '#rtl [data-format="bold"]'), await box(page, '#rtl [data-part="toolbar"]')]
    expect(right(area) - right(more)).toBe(4)
    expect(bold.x).toBeLessThan(more.x)
    await text(page, 'rtl').click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    expect(await focused(page)).toBe('button bold')
    expect(await page.locator('#rtl [data-part="text"] p').evaluateAll((all) => all.map((p) => getComputedStyle(p).direction))).toEqual(['rtl', 'ltr'])
    // The count starts with a number. In a right-to-left page, the number stays before its words.
    const count = await page.locator('#rtl [data-part="count"]').evaluate((element) => {
      const node = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode() as Text
      const left = (at: number) => {
        const range = document.createRange()
        range.setStart(node, at)
        range.setEnd(node, at + 1)
        return range.getBoundingClientRect().left
      }
      return { text: node.data, isBefore: left(0) < left(node.length - 1) }
    })
    expect(count).toEqual({ text: '7 characters', isBefore: true })
    const undo = page.locator('#main [data-format="undo"] svg')
    await page.locator('#main').evaluate((e) => e.setAttribute('dir', 'rtl'))
    expect(await undo.evaluate((e) => `${getComputedStyle(e).transform} ${getComputedStyle(e).scale}`)).toMatch(/-1/)
  })

  it('rich-text-editor/selection-menu: 150 ms after the selection, in the center above it, and the text keeps the focus', async () => {
    const page = await client.open({ only: ['main'] })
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
    await page.evaluate(() => {
      document.body.style.paddingBottom = '900px'
      document.querySelector('#main')?.scrollIntoView()
      scrollBy(0, 70)
    })
    await selectWord(page)
    await still(page, SELECTION_MENU)
    const [below, word] = [await box(page, SELECTION_MENU), await page.evaluate(() => getSelection()?.getRangeAt(0).getBoundingClientRect().toJSON())]
    // The page is at a part of a pixel, and the menu is at a full pixel.
    expect(Math.abs(below.y - word.bottom - 8)).toBeLessThan(1)
  })

  it('rich-text-editor/forced-colors: system colors show the focus of the field, a format that is on, and the edge of the menu', async () => {
    const page = await client.open({ only: ['main'] })
    const system = await forceColors(page)
    const outline = async (selector: string) => [await style(page, selector, 'outline-width'), await style(page, selector, 'outline-style'), await style(page, selector, 'outline-color')]
    const field = '#main [data-part="box"]'
    expect((await outline(field))[1]).toBe('none')
    await selectWord(page)
    await still(page, SELECTION_MENU)
    expect(await outline(field)).toEqual(['2px', 'solid', system.Highlight])
    expect(await outline(SELECTION_MENU)).toEqual(['1px', 'solid', system.CanvasText])
    expect(await style(page, '#main [data-part="separator"]', 'background-color')).toBe(system.CanvasText)
    // The pointer stays on the button of the menu. The button has the same colors during the next press.
    const bold = menu(page).getByRole('button', { name: 'Bold' })
    await bold.click()
    await page.mouse.down()
    for (const button of [bold, page.locator('#main [data-format="bold"]')]) {
      await vi.waitFor(async () => expect([await button.getAttribute('aria-pressed'), ...(await colors(button))]).toEqual(['true', system.HighlightText, system.Highlight]), SLOW)
    }
    await page.mouse.up()
  })

  it('rich-text-editor/selection-menu-close: typing, Escape, a scroll, and a new focus close it; it does not show in a code block', async () => {
    const page = await client.open({ height: 500, only: ['main', 'touch', 'light', 'reduced'] })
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
    // The selection goes away while the menu waits. A scroll then opens no menu.
    await text(page).click()
    await text(page).evaluate(async (element) => {
      const time = (ms: number) => new Promise((done) => setTimeout(done, ms))
      const word = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()!
      getSelection()?.setBaseAndExtent(word, 0, word, 3)
      await time(50)
      getSelection()?.collapse(word, 3)
      await time(250)
      scrollBy(0, 20)
      await time(250)
    })
    expect([await menu(page).count(), await focused(page), await page.evaluate(() => getSelection()?.isCollapsed)]).toEqual([0, 'text', true])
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
    const page = await client.open({ hasTouch: true, only: ['main'] })
    const { x, y, height } = await box(page, '#main [data-part="text"] p')
    await page.touchscreen.tap(x + 10, y + height / 2)
    expect(await focused(page)).toBe('text')
    // The system changes the selection after a long press. The page gets no key and no press of a mouse.
    await text(page).evaluate((e) => getSelection()?.selectAllChildren(e))
    await wait(page, 300)
    expect(await menu(page).count()).toBe(0)
  })

  it('rich-text-editor/motion: the selection menu and the full-screen editor fade in for 150 ms, and only fade with reduced motion', async () => {
    const page = await client.open({ only: ['main', 'reduced'] })
    const first = await entrance(page, SELECTION_MENU, () => selectWord(page))
    expect(first).toMatchObject({ opacity: '0', scale: '0.98' })
    expect(await style(page, SELECTION_MENU, 'transition-duration')).toBe('0.15s')
    await page.keyboard.press('Escape')
    await menu(page).waitFor({ state: 'detached' })
    const still = await entrance(page, SELECTION_MENU, () => selectWord(page, 'reduced'))
    expect([still.opacity, still.scale ?? '1', Number.parseFloat(String(still.translate ?? 0))]).toEqual(['0', '1', 0])
    const phone = await client.open({ width: 390, height: 844, hasTouch: true, reducedMotion: 'reduce', only: ['main', 'reduced'] })
    const full = await entrance(phone, '[data-part="screen"]', () => phone.locator('#main [data-part="open"]').click())
    expect(Object.keys(full).filter((name) => ['scale', 'translate', 'transform'].includes(name))).toEqual([])
    expect(await style(phone, '[data-part="screen"]', 'transition-duration')).toBe('0.15s')
  })

  it('rich-text-editor/screen: the editor fills the part of the window above the keyboard, with the toolbar at its end', async () => {
    const page = await client.open({ width: 390, height: 844, hasTouch: true, only: ['main'] })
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
    await keyboard(page, 291)
    await vi.waitFor(async () => expect(bottom((await parts())[2] as { y: number; height: number })).toBe(844 - 291), SLOW)
  })

  it('rich-text-editor/count: with a large text on a phone, the count goes to the next line and is not cut', async () => {
    const page = await client.open({ width: 320, hasTouch: true, only: ['error'] })
    await page.locator('#error [data-part="open"]').click()
    const screen = '[data-part="screen"]'
    const parts = async () => Promise.all(['footer', 'formats', 'count'].map((name) => box(page, `${screen} [data-part="${name}"]`)))
    const [, formats, count] = await parts()
    expect(count!.y).toBe(formats!.y)
    await page.evaluate(() => void (document.documentElement.style.fontSize = '32px'))
    const [footer, above, below] = await parts()
    expect(below!.y).toBeGreaterThanOrEqual(bottom(above!))
    expect(right(footer!) - right(below!)).toBe(20)
  })

  it('rich-text-editor/layout-change: a new width keeps the text, the draft, and the focus', async () => {
    const page = await client.open({ width: 800, height: 700, only: ['main'] })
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

  it('rich-text-editor/press: one press on a control below the field operates, also when the error of the field shows', async () => {
    for (const hasTouch of [false, true]) {
      const page = await client.open({ hasTouch, only: ['press'] })
      await text(page, 'press').click()
      await page.keyboard.type('abcdefgh')
      // The end of the first press is a task that waits for the keys.
      await wait(page, 100)
      const button = await box(page, '#press > button')
      const [x, y] = [button.x + button.width / 2, button.y + 4] as const
      if (hasTouch) await page.touchscreen.tap(x, y)
      else {
        await page.mouse.move(x, y)
        await page.mouse.down()
        // The user holds the button for some frames: nothing moves.
        await wait(page, 100)
        expect([(await box(page, '#press > button')).y, await page.locator('#press [data-part="error"]').count()]).toEqual([button.y, 0])
        await page.mouse.up()
      }
      await page.waitForSelector('#press [data-part="error"]')
      expect(await page.locator('#press [data-part="error"]').textContent()).toBe('3 characters over the limit')
      expect([await page.evaluate(() => (window as unknown as { clicks?: number }).clicks), (await box(page, '#press > button')).y > button.y + 10]).toEqual([1, true])
      await page.close()
    }
  })

  it('rich-text-editor/press: an error of the app that comes or goes away at the blur does not move a control during the press', async () => {
    await expectOnePress(client, 'editor', '[data-part="text"]')
  })

  it('rich-text-editor/press: a new layout waits for the end of the press, and one press operates', async () => {
    const page = await client.open({ width: 800, height: 700, only: ['press'] })
    await text(page, 'press').click()
    await page.keyboard.type('abc')
    await wait(page, 100)
    await page.setViewportSize({ width: 700, height: 800 })
    const button = await box(page, '#press > button')
    await page.mouse.move(button.x + button.width / 2, button.y + 4)
    await page.mouse.down()
    await wait(page, 100)
    expect((await box(page, '#press > button')).y).toBe(button.y)
    await page.mouse.up()
    await page.waitForSelector('#press [data-part="open"]')
    expect(await page.evaluate(() => (window as unknown as { clicks?: number }).clicks)).toBe(1)
    await page.close()
  })

  it('rich-text-editor/count, rich-text-editor/limit: after a change to the layout of a phone, a reset gives the count 0 and no error', async () => {
    const page = await client.open({ width: 1024, height: 768, only: ['counts'] })
    await page.setViewportSize({ width: 744, height: 1133 })
    await page.locator('#counts [data-part="open"]').click()
    await still(page, '[data-part="screen"]')
    await page.keyboard.type('abcdefgh')
    await page.locator('[data-part="done"]').click()
    await vi.waitFor(async () => expect(await state(page, 'counts')).toEqual(['8 of 5 characters', '3 characters over the limit', 'not valid']), SLOW)
    // The text after the reset is the last text of the wide layout: it is empty.
    await page.locator('#counts button[type="reset"]').click()
    await vi.waitFor(async () => expect(await state(page, 'counts')).toEqual(['0 of 5 characters', null, 'valid']), SLOW)
    await page.close()
  })

  it('rich-text-editor/count, rich-text-editor/limit: in the layout of a phone, the count is about the text of the app, also when the app did not take the last change', async () => {
    const page = await client.open({ width: 1024, height: 768, only: ['fixed', 'press'] })
    await text(page, 'fixed').click()
    await page.keyboard.type('defgh')
    await vi.waitFor(async () => expect((await state(page, 'fixed'))[0]).toBe('8 of 5 characters'), SLOW)
    await page.locator('#press > button').focus()
    await page.setViewportSize({ width: 744, height: 1133 })
    await page.waitForSelector('#fixed [data-part="open"]')
    expect(await page.locator('#fixed [data-part="preview"]').textContent()).toBe('abc')
    await vi.waitFor(async () => expect(await state(page, 'fixed')).toEqual(['3 of 5 characters', null, 'valid']), SLOW)
    await page.close()
  })

  it('rich-text-editor/keyboard-toolbar: on a tablet, the toolbar is above the keyboard, and with a hardware keyboard at the top of the box', async () => {
    const page = await client.open({ width: 820, height: 900, hasTouch: true, only: ['main', 'touch'] })
    const top = await box(page, '#main [data-part="toolbar"]')
    await text(page).click()
    // The bar of a hardware keyboard is about 70 px high.
    await keyboard(page, 70)
    expect(await box(page, '#main [data-part="toolbar"]')).toEqual(top)
    await keyboard(page, 350)
    await page.waitForSelector('#main [data-place="keyboard"]')
    const bar = await box(page, '#main [data-part="toolbar"]')
    expect([bar.x, bar.width, bar.height, bottom(bar)]).toEqual([0, 820, 52, 900 - 350])
    await page.locator('#main [data-format="bold"]').click()
    expect(await focused(page)).toBe('text')
    await keyboard(page, 0)
    await page.waitForSelector('#main [data-place="field"]')
    // A different field with the focus: the toolbar of the first field is in its box.
    await text(page, 'touch').click()
    await keyboard(page, 350)
    await page.waitForSelector('#touch [data-place="keyboard"]')
    expect(await page.locator('#main [data-part="toolbar"]').getAttribute('data-place')).toBe('field')
  })

  it('rich-text-editor/caret: when the keyboard opens, the line with the caret is above it and above the toolbar', async ({ expect }) => {
    // A phone: the text is longer than the space, and the caret is at its end.
    const phone = await client.open({ width: 390, height: 844, hasTouch: true, only: ['long'] })
    await phone.locator('#long [data-part="open"]').click()
    await still(phone, '[data-part="screen"]')
    const inView = async (page: Page, start: number) => {
      const { top, bottom: end, toolbar } = await caret(page)
      return [top >= start, end <= toolbar]
    }
    await keyboard(phone, 291)
    await expect.poll(async () => (await caret(phone)).toolbar, SLOW).toBe(844 - 291 - 52)
    await expect.poll(() => inView(phone, 52), SLOW).toEqual([true, true])
    // An empty line has no text. The user scrolls to the start: the text stays there until the space becomes smaller again.
    await phone.keyboard.press('Enter')
    const scroller = phone.locator('[data-part="scroller"]')
    await scroller.evaluate((e) => void (e.scrollTop = 0))
    await keyboard(phone, 0)
    await expect.poll(async () => (await caret(phone)).toolbar, SLOW).toBe(844 - 52)
    expect(await scroller.evaluate((e) => e.scrollTop)).toBe(0)
    await keyboard(phone, 400)
    await expect.poll(() => inView(phone, 52), SLOW).toEqual([true, true])
    await phone.keyboard.type('word '.repeat(30))
    await expect.poll(() => inView(phone, 52), SLOW).toEqual([true, true])

    // A tablet: the text scrolls in its box, and then the page scrolls. The app has a scroll padding of its own.
    const tablet = await client.open({ width: 820, height: 900, hasTouch: true, only: ['long'] })
    await tablet.evaluate(() => {
      document.body.style.padding = '900px 0'
      document.documentElement.style.scrollPaddingBottom = '10px'
      document.querySelector('#long')!.scrollIntoView({ block: 'end' })
    })
    const area = await box(tablet, '#long [data-part="text"]')
    await tablet.touchscreen.tap(area.x + 60, bottom(area) - 30)
    const before = await caret(tablet)
    await keyboard(tablet, 350)
    await expect.poll(async () => (await caret(tablet)).toolbar, SLOW).toBe(900 - 350 - 52)
    expect(before.bottom).toBeGreaterThan(900 - 350 - 52)
    await expect.poll(() => inView(tablet, 0), SLOW).toEqual([true, true])
    await tablet.keyboard.press(isMac ? 'Meta+ArrowDown' : 'Control+End')
    for (const line of ['a', 'b', 'c']) {
      await tablet.keyboard.press('Enter')
      await tablet.keyboard.type(line)
      await expect.poll(() => inView(tablet, 0), { ...SLOW, message: line }).toEqual([true, true])
    }
    // The browser itself writes the letters of a long paragraph and moves the caret. It does not know the toolbar.
    await tablet.keyboard.type('word '.repeat(60))
    await expect.poll(() => inView(tablet, 0), SLOW).toEqual([true, true])
    await wait(tablet, 100)
    await tablet.evaluate(() => scrollBy(0, -150))
    expect((await inView(tablet, 0))[1]).toBe(false)
    await tablet.keyboard.press('ArrowLeft')
    await expect.poll(() => inView(tablet, 0), SLOW).toEqual([true, true])
    await keyboard(tablet, 0)
    await tablet.waitForSelector('#long [data-place="field"]')
    expect(await tablet.evaluate(() => document.documentElement.style.scrollPaddingBottom)).toBe('10px')
  })

  const TOP = 900 - 350 - 52
  /** A tablet with a long page. The keyboard opens after a tap on a line at 700 px. */
  const writeAt = async (id: string, line: string | number, { fixed = false } = {}) => {
    const page = await client.open({ width: 820, height: 900, hasTouch: true, only: [id] })
    await page.evaluate(
      ([name, isFixed]) => {
        document.body.style.padding = '900px 0'
        const box = document.getElementById(name)!
        if (isFixed) box.style.cssText = 'position:fixed;inset:60px;overflow:auto;padding:420px 0 900px'
        if (isFixed) box.dataset.scrolls = ''
        scrollTo(0, 300)
      },
      [id, fixed] as const,
    )
    await tapLine(page, id, line)
    await keyboard(page, 350)
    await page.waitForSelector(`#${id} [data-place="keyboard"]`)
    const scrolled = () => page.evaluate(() => scrollY)
    /** The free space between the line of the caret and the toolbar: 0 or more, and less than 400 px. */
    const free = async () => {
      const { top, bottom: end, toolbar } = await caret(page)
      return top >= 0 && end <= toolbar && toolbar === TOP
    }
    return { page, scrolled, free }
  }

  it('rich-text-editor/caret: in a long code block, a new line stays in view, and the text does not jump', async ({ expect }) => {
    const { page, scrolled, free } = await writeAt('code', 'row 30')
    await expect.poll(free, SLOW).toBe(true)
    for (const key of ['Enter', 'x', 'Enter', 'Enter']) {
      const [before, start] = [(await caret(page)).top, await scrolled()]
      await page.keyboard.press(key)
      await wait(page, 60)
      await expect.poll(free, { ...SLOW, message: key }).toBe(true)
      expect([Math.abs((await caret(page)).top - before) <= 30, Math.abs((await scrolled()) - start) <= 30], key).toEqual([true, true])
    }
  })

  it('rich-text-editor/caret: at the start of a line that wraps, the full line is above the toolbar', async ({ expect }) => {
    const { page, free } = await writeAt('wrapped', 7)
    await expect.poll(free, SLOW).toBe(true)
    // The caret is before the first letter of a line, not at the end of the line before it.
    expect(await page.evaluate(() => getSelection()!.focusNode!.textContent!.slice(0, getSelection()!.focusOffset).endsWith(' '))).toBe(true)
  })

  it('rich-text-editor/caret: in a dialog, the line goes above the toolbar, and the page behind does not move', async ({ expect }) => {
    const { page, scrolled, free } = await writeAt('touch', 'one two', { fixed: true })
    await expect.poll(free, SLOW).toBe(true)
    for (const key of ['a', 'Enter', 'b', 'Enter', 'Enter', 'c']) {
      await page.keyboard.press(key)
      await expect.poll(free, { ...SLOW, message: key }).toBe(true)
      expect(await scrolled(), key).toBe(300)
    }
    // A surface that cannot scroll, and a line below the toolbar: the page behind cannot help, and it does not move.
    const small = await client.open({ width: 820, height: 900, hasTouch: true, only: ['touch'] })
    await small.evaluate(() => {
      document.body.style.padding = '900px 0'
      document.getElementById('touch')!.style.cssText = 'position:fixed;inset:400px 60px 0;overflow:hidden'
      scrollTo(0, 300)
    })
    await text(small, 'touch').click()
    await keyboard(small, 350)
    await small.waitForSelector('#touch [data-place="keyboard"]')
    const { top } = await caret(small)
    await small.evaluate((move) => void (document.getElementById('touch')!.style.top = `${400 + move}px`), TOP + 14 - top)
    for (const key of ['a', 'ArrowLeft', 'b']) {
      await small.keyboard.press(key)
      await wait(small, 60)
      expect([(await caret(small)).bottom > TOP, await small.evaluate(() => scrollY)], key).toEqual([true, 300])
    }
  })

  it('rich-text-editor/keyboard-toolbar: when the user moves or zooms the page, the toolbar stays above the keyboard, and the text does not jump', async ({ expect }) => {
    const { page, scrolled } = await writeAt('long', 'Line 30')
    await wait(page, 60)
    await page.evaluate(() => scrollBy(0, 700))
    const start = await scrolled()
    const bar = page.locator('#long [data-part="toolbar"]')
    for (const offset of [100, 60, 0, 350, 300, 0]) {
      await keyboard(page, 350, { offset })
      await expect.poll(async () => (await bar.boundingBox())!.y, { ...SLOW, message: `${offset}` }).toBe(TOP + offset)
    }
    for (const scale of [1.6, 1]) {
      await keyboard(page, 350, { scale })
      await wait(page, 60)
      expect([(await bar.boundingBox())!.y, await scrolled()], `${scale}`).toEqual([TOP, start])
    }
    // The full-screen editor of a phone: the user reads the start of the text and zooms.
    const phone = await client.open({ width: 390, height: 844, hasTouch: true, only: ['long'] })
    await phone.locator('#long [data-part="open"]').click()
    await still(phone, '[data-part="screen"]')
    await keyboard(phone, 291)
    const scroller = phone.locator('[data-part="scroller"]')
    await expect
      .poll(async () => {
        const { bottom: end, toolbar } = await caret(phone)
        return [toolbar, end <= toolbar]
      }, SLOW)
      .toEqual([844 - 291 - 52, true])
    await wait(phone, 60)
    await scroller.evaluate((e) => void (e.scrollTop = 0))
    for (const scale of [1.6, 1]) {
      await keyboard(phone, 291, { scale })
      await wait(phone, 60)
      expect([await scroller.evaluate((e) => e.scrollTop), (await box(phone, '[data-part="screen"]')).height], `${scale}`).toEqual([0, 844 - 291])
    }
  })

  it('rich-text-editor/look: a list with parts has the same indent in the editor and in the text for the reader', async ({ expect }) => {
    const page = await client.open({ width: 820, height: 900, only: ['levels'] })
    const indents = await page.locator('#levels').evaluate((e) => [...e.querySelectorAll('ol')].map((list) => getComputedStyle(list).paddingInlineStart))
    expect(indents).toEqual(['24px', '24px'])
  })

  it('rich-text-editor/look: an italic word has the form of its script: upright with the weight 500 in Arabic, italic in English', async ({ expect }) => {
    const page = await client.open({ only: ['arabic', 'english'] })
    const look = (id: string) => text(page, id).locator('.mono-prose-italic').evaluateAll((all) => all.map((e) => [getComputedStyle(e).fontStyle, getComputedStyle(e).fontWeight].join(' ')))
    expect([await look('arabic'), await look('english')]).toEqual([['normal 500', 'normal 600'], ['italic 400', 'italic 600']])
  })

  it('rich-text-editor/paste: a bold word and an italic word that the user copies from the page keep their format, in each script', async ({ expect }) => {
    const page = await client.open({ only: ['copy'] })
    await page.locator('#copy').evaluate((element) => {
      const range = document.createRange()
      range.setStart(element, 0)
      range.setEndAfter(element.querySelector(':scope > p:last-of-type') as Element)
      getSelection()?.addRange(range)
    })
    await page.keyboard.press(`${command}+c`)
    await text(page, 'copy').click()
    await page.keyboard.press(`${command}+v`)
    // Safari writes a space as a space that does not break.
    await expect.poll(async () => (await value(page, 'copy'))?.replaceAll('\u00a0', ' ')).toBe([...Array(3).fill('one *two* **three**'), 'one *two two* ***three***'].join('\n\n'))
  })

  it('rich-text-editor/name: assistive technology reads the error of the field with the text of the full-screen editor', async () => {
    const page = await client.open({ width: 390, height: 844, only: ['error'] })
    await page.locator('#error [data-part="open"]').click()
    await still(page, '[data-part="screen"]')
    const { nodes } = await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree')
    const box = nodes.find((node) => node.role?.value === 'textbox' && node.name?.value === 'Description')
    expect(box?.description?.value).toBe('Write a description. 0 of 100 characters After a change, Escape goes to the formats, and Tab then goes to the next control. With no change, Escape closes the editor.')
    expect(box?.properties?.find((p) => p.name === 'invalid')?.value.value).toBe('true')
  })
})
