// @vitest-environment node
// The browser test of the Command menu: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { misfits } from './fits'
import { box, style } from './harness'
import { forceColors } from './navigation'
import { withLargeText } from './text'

let client: Client

const at = (left: number, attrs = '') => `data-density="pointer" ${attrs} style="position:absolute;left:${left}px;top:20px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(0),
      touch: 'data-density="touch" style="position:absolute;left:100px;top:20px"',
      light: at(200, 'data-theme="light"'),
      rtl: at(300, 'dir="rtl"'),
      reduced: at(400, 'data-motion="reduced"'),
      long: at(500),
      details: at(550),
      dialog: at(600),
      server: at(650),
    },
    `
import { useState } from 'react'
import { CommandMenu } from '@monorithm/react/components/command-menu'
import { Dialog } from '@monorithm/react/components/dialog'
import { IconBox } from '@monorithm/react/icons'
window.log = []
const go = (id) => () => window.log.push(id)
const pages = [
  { id: 'orders', label: 'Orders', icon: <IconBox />, detail: '3 new', onSelect: go('orders') },
  { id: 'profile', label: 'Profile', icon: <IconBox />, shortcut: 'P', onSelect: () => document.getElementById('field').focus() },
]
const actions = [
  { id: 'create', label: 'Create a report', onSelect: go('create') },
  { id: 'delete', label: 'Delete the report', onSelect: () => window.ask(true) },
]
const groups = [{ label: 'Pages', commands: pages }, { label: 'Actions', commands: actions }]
const many = [{ label: 'All', commands: Array.from({ length: 30 }, (_, i) => ({ id: String(i), label: i === 0 ? 'A long name '.repeat(12) + 'end' : 'Command ' + i, detail: 'Detail', onSelect: go(i) })) }]
const details = [{ label: 'Pages', commands: [
  { id: 'long', label: 'Members of the workspace, of its groups, of its shared folders, and of the projects that each group has', detail: 'Settings of the workspace and of its members and more', onSelect: go('long') },
  { id: 'word', label: 'Members', detail: 'Settings/'.repeat(8), onSelect: go('word') },
  { id: 'short', label: 'Members', detail: 'Settings / Members', onSelect: go('short') },
  { id: 'key', label: 'Members of the workspace', icon: <IconBox />, detail: 'Settings / Workspace', shortcut: 'Ctrl+Shift+M', onSelect: go('key') },
] }]
// The answer of a server comes above the commands of the menu.
function Server() {
  const [more, setMore] = useState([])
  window.answer = () => setMore([{ label: 'Orders', commands: [1, 2, 3, 4, 5, 6].map((n) => ({ id: 'n' + n, label: 'Order ' + n, onSelect: go('n' + n) })) }])
  return one({ groups: [...more, ...groups] })
}
const one = (props) => <CommandMenu groups={groups} openKeys="none" trigger={<button type="button">Open</button>} {...props} />
function Confirm() {
  const [open, setOpen] = useState(false)
  window.ask = setOpen
  return <Dialog open={open} onOpenChange={setOpen} title="Delete the report?" description="You cannot get it back." confirmLabel="Delete report" cancelLabel="Keep report" />
}
const cells = {
  pointer: <>{one({ openKeys: 'all', onOpenChange: (open) => window.log.push(open) })}<input id="field" aria-label="Field" /></>,
  touch: one(), light: one(), rtl: one(), reduced: one(), long: one({ groups: many }), details: one({ groups: details }), dialog: <Confirm />, server: <Server />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const MENU = '[data-mono="command-menu"] [data-part="surface"]'
const part = (name: string) => `${MENU} [data-part="${name}"]`
/** The end of the movement. Before the first frame, the menu has the styles of the start, and it does not move. */
const still = (page: Page) =>
  page.waitForFunction((s) => document.querySelector(s)?.matches(':not([data-starting-style])') && document.querySelector(s)?.getAnimations().length === 0, MENU)
async function show(page: Page, id: string) {
  await page.click(`#${id} button`)
  await page.waitForSelector(MENU)
  await still(page)
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox')
}
const visible = (page: Page, names: string[]) => Promise.all(names.map((name) => page.locator(part(name)).isVisible()))
const log = (page: Page) => page.evaluate(() => (window as unknown as { log: unknown[] }).log)

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('CommandMenu in Chrome', () => {
  it('command-menu/position and command-menu/look: 560 px wide in the center, 96 px from the top, with an input of 48 px', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const menu = await box(page, MENU)
    expect([menu.x, menu.y, menu.width]).toEqual([360, 96, 560])
    expect((await box(page, part('header'))).height).toBe(48)
    expect(await Promise.all(['border-radius', 'background-color'].map((name) => style(page, MENU, name)))).toEqual(['12px', 'rgb(30, 30, 30)'])
    expect([await style(page, part('header'), 'border-bottom-width'), await style(page, part('footer'), 'border-top-width')]).toEqual(['1px', '1px'])
    // The top edge does not move when the list becomes shorter.
    await page.keyboard.type('orders')
    const less = await box(page, MENU)
    expect([less.y, less.height < menu.height]).toEqual([96, true])
  })

  it('command-menu/position: a long list scrolls below its input, and the menu stays in a low window', async () => {
    const page = await client.open({ height: 400 })
    await show(page, 'long')
    const menu = await box(page, MENU)
    expect(menu.y + menu.height).toBe(384)
    const header = await box(page, part('header'))
    await page.keyboard.press('ArrowUp')
    await page.waitForFunction((s) => (document.querySelector(s)?.scrollTop ?? 0) > 100, part('list'))
    expect((await box(page, part('header'))).y).toBe(header.y)
    // The active command is in view.
    const [list, active] = [await box(page, part('list')), await box(page, '[aria-selected="true"]')]
    expect(active.y + active.height).toBeLessThanOrEqual(list.y + list.height)
  })

  it('command-menu/active and command-menu/forced-colors: the selected fill and a line of 1 px, and a command at hover becomes active', async () => {
    const look = async (page: Page, n: number) => {
      const item = page.locator(part('item')).nth(n)
      return item.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).boxShadow.includes('inset') && /0px 0px 0px 1px inset/.test(getComputedStyle(el).boxShadow)])
    }
    const page = await client.open()
    await show(page, 'pointer')
    expect(await look(page, 0)).toEqual(['rgb(37, 37, 37)', true])
    expect(await look(page, 2)).toEqual(['rgba(0, 0, 0, 0)', false])
    await page.locator(part('item')).nth(2).hover()
    expect([await look(page, 0), await look(page, 2)]).toEqual([['rgba(0, 0, 0, 0)', false], ['rgb(37, 37, 37)', true]])
    // The focus stays in the input, and Enter does the command at hover.
    await page.keyboard.press('Enter')
    expect(await log(page)).toEqual([true, false, 'create'])
    const light = await client.open()
    await show(light, 'light')
    expect(await style(light, MENU, 'background-color')).toBe('rgb(255, 255, 255)')
    // The detail of the active command has a contrast of 4.5:1 or more on the fill. At rest it is muted.
    const detail = () => style(light, part('detail'), 'color')
    expect(await detail()).toBe('rgb(82, 82, 82)')
    await light.keyboard.press('ArrowDown')
    expect(await detail()).toBe('rgb(107, 107, 107)')
    // A pressed command that is not the active one, as below a finger.
    await light.hover(part('item'))
    await light.mouse.down()
    await light.keyboard.press('ArrowDown')
    expect(await light.$eval(part('item'), (el) => el.matches(':active:not([data-highlighted])'))).toBe(true)
    expect([await detail(), await style(light, part('item'), 'background-color')]).toEqual(['rgb(82, 82, 82)', 'rgb(224, 224, 224)'])
    // The browser removes the fills and the shadows: an outline shows the menu, and the one active command.
    const forced = await client.open()
    await show(forced, 'light')
    const outlines = (selector: string) => forced.$$eval(selector, (all) => all.map((el) => getComputedStyle(el)).map((css) => (css.outlineStyle === 'none' ? '' : `${css.outlineWidth} ${css.outlineColor}`)))
    expect([...(await outlines(MENU)), ...(await outlines(part('item')))].filter(Boolean)).toEqual([])
    const { CanvasText, Highlight } = await forceColors(forced)
    expect(await outlines(MENU)).toEqual([`1px ${CanvasText}`])
    expect((await outlines(part('item'))).filter(Boolean)).toEqual([`2px ${Highlight}`])
    expect(await outlines(`${part('item')}[data-highlighted]`)).toEqual([`2px ${Highlight}`])
  })

  it('command-menu/keyboard: the active command stays active and in view when a group comes above it', async () => {
    const page = await client.open({ height: 360 })
    await show(page, 'server')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const active = () => page.$eval('[aria-selected="true"]', (el) => [el.querySelector('[data-part="label"]')?.textContent, (el.closest('[data-part="list"]') as HTMLElement).getBoundingClientRect().bottom - el.getBoundingClientRect().bottom >= 0])
    expect(await active()).toEqual(['Create a report', true])
    await page.evaluate(() => (window as unknown as { answer: () => void }).answer())
    await page.waitForFunction((s) => document.querySelectorAll(s).length === 10, part('item'))
    expect(await active()).toEqual(['Create a report', true])
    await page.keyboard.press('Enter')
    expect((await log(page)).at(-1)).toBe('create')
  })

  it('command-menu/density: the input is 15 px and 16 px, and a command has the medium height', async () => {
    const sizes = await Promise.all(
      ['pointer', 'touch'].map(async (id) => {
        const page = await client.open()
        await show(page, id)
        return [await style(page, part('input'), 'font-size'), (await box(page, part('item'))).height, await style(page, part('label'), 'font-size')]
      }),
    )
    expect(sizes).toEqual([['15px', 32, '14px'], ['16px', 44, '16px']])
  })

  it('command-menu/hints: the keys show with a pointer, and a close button of 44 px shows with touch', async () => {
    const [pointer, tablet] = await Promise.all([client.open(), client.open({ width: 1024, height: 768, hasTouch: true, isMobile: true })])
    await Promise.all([show(pointer, 'pointer'), show(tablet, 'touch')])
    expect(await visible(pointer, ['footer', 'key', 'close-icon'])).toEqual([true, true, false])
    expect(await visible(tablet, ['footer', 'key', 'close-icon'])).toEqual([false, false, true])
    const target = (page: Page) =>
      page.locator(part('close')).evaluate((el) => {
        const after = getComputedStyle(el, '::after')
        return [Number.parseFloat(after.width), Number.parseFloat(after.height)]
      })
    for (const size of await target(pointer)) expect(size).toBeGreaterThanOrEqual(24)
    // The key caps follow the text size of the user, and they grow with their text.
    expect(await style(pointer, part('key'), 'font-size')).toBe('10.5px')
    await withLargeText(pointer, async () => expect([await style(pointer, part('key'), 'font-size'), await misfits(pointer, MENU)]).toEqual(['21px', []]))
    expect(await target(tablet)).toEqual([44, 44])
    await tablet.tap(part('close'))
    await tablet.waitForSelector(MENU, { state: 'detached' })
  })

  it('command-menu/phone: at 390 px, the menu fills the window, and its content stays above the keyboard of the screen', async () => {
    const page = await client.open({ width: 390, height: 800 })
    await show(page, 'long')
    expect(await box(page, MENU)).toEqual({ x: 0, y: 0, width: 390, height: 800 })
    expect(await style(page, MENU, 'border-radius')).toBe('0px')
    await page.evaluate(() => {
      const viewport = window.visualViewport as VisualViewport
      Object.defineProperty(viewport, 'height', { value: 500, configurable: true })
      viewport.dispatchEvent(new Event('resize'))
    })
    await page.waitForFunction((s) => document.querySelector(s)?.getBoundingClientRect().bottom === 500, part('list'))
    // The surface goes on behind the keyboard: the page does not show at its round corners.
    expect(await box(page, MENU)).toEqual({ x: 0, y: 0, width: 390, height: 800 })
    await page.locator(part('item')).last().scrollIntoViewIfNeeded()
    const last = await page.locator(part('item')).last().boundingBox()
    expect((last?.y ?? 999) + (last?.height ?? 0)).toBeLessThanOrEqual(500)
  })

  it('command-menu/open-keys and command-menu/escape: Ctrl K, the / key, and Escape in a real browser', async () => {
    const page = await client.open()
    await page.keyboard.press('Control+k')
    await page.waitForSelector(MENU)
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox')
    await page.keyboard.type('ord')
    // command-menu/reset: the menu opens again before the end of its exit.
    // The focus is still in the input: there, Control K on a Mac is a key of the text, and Command K is not.
    await page.keyboard.press('Escape')
    await page.keyboard.press('Meta+k')
    await still(page)
    expect(await page.locator(part('input')).inputValue()).toBe('')
    await page.keyboard.press('Escape')
    await page.waitForSelector(MENU, { state: 'detached' })
    await page.keyboard.press('/')
    await page.waitForSelector(MENU)
    await page.keyboard.press('Escape')
    await page.waitForSelector(MENU, { state: 'detached' })
    await page.focus('#field')
    await page.keyboard.press('/')
    expect(await page.locator('#field').inputValue()).toBe('/')
    // Each close tells the app one time, also with the CloseWatcher of the browser.
    expect(await log(page)).toEqual([true, false, true, false, true, false])
  })

  it('command-menu/focus: a command moves the focus, and a dialog from a command gives it back to the first place', async () => {
    const page = await client.open()
    const focused = () => page.evaluate(() => document.activeElement?.textContent || document.activeElement?.id)
    await show(page, 'pointer')
    await page.keyboard.type('profile')
    await page.keyboard.press('Enter')
    await page.waitForSelector(MENU, { state: 'detached' })
    await page.waitForTimeout(100)
    expect(await focused()).toBe('field')
    await page.focus('#pointer button')
    await page.keyboard.press('Control+k')
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox')
    await page.keyboard.type('delete')
    await page.keyboard.press('Enter')
    await page.waitForSelector(MENU, { state: 'detached' })
    await page.waitForFunction(() => document.activeElement?.textContent === 'Keep report')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role="alertdialog"]', { state: 'detached' })
    await page.waitForTimeout(100)
    expect(await focused()).toBe('Open')
  })

  it('command-menu/end: a long label and a long detail go to more lines, and the label keeps half of the row or more', async () => {
    const page = await client.open()
    await show(page, 'long')
    const label = page.locator(part('label')).first()
    expect(await label.evaluate((el) => [el.scrollWidth <= el.clientWidth + 1, el.getBoundingClientRect().height >= 40])).toEqual([true, true])
    const [text, detail, item] = [await label.boundingBox(), await box(page, part('detail')), await box(page, part('item'))]
    expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThanOrEqual(detail.x)
    expect(item.x + item.width - (detail.x + detail.width)).toBeCloseTo(8, 0)
    for (const width of [320, 1280]) {
      const other = await client.open({ width, height: 700 })
      await show(other, 'details')
      const rows = await other.locator(part('item')).evaluateAll((items) =>
        items.map((item) => {
          const [label, detail] = ['label', 'detail'].map((name) => (item.querySelector(`[data-part="${name}"]`) as HTMLElement).getBoundingClientRect()) as [DOMRect, DOMRect]
          const row = item.getBoundingClientRect()
          const part = item.querySelector('[data-part="detail"]') as HTMLElement
          return { label: label.width / row.width, height: row.height, gap: detail.left - label.right, end: Math.round(row.right - detail.right), cut: part.scrollWidth > part.clientWidth + 1 }
        }),
      )
      expect(rows.slice(0, 3).map(({ label, gap, end, cut }) => [label >= 0.5, gap >= 0, end, cut])).toEqual(Array(3).fill([true, true, 8, false]))
      // A short detail stays on one line.
      expect(rows[2]?.height).toBe(32)
      // A detail and a key: in a small window, the key does not show. The label does not divide a word.
      const [key] = await other.locator(part('shortcut')).evaluateAll((all) => all.map((el) => (el as HTMLElement).checkVisibility()))
      const words = await other.locator(part('label')).nth(3).evaluate((el) => {
        const [text, range] = [(el.firstElementChild as Element).firstChild as Text, document.createRange()]
        return text.data.split(' ').map((word) => {
          range.setStart(text, text.data.indexOf(word))
          range.setEnd(text, text.data.indexOf(word) + word.length)
          return range.getClientRects().length
        })
      })
      expect([key, words]).toEqual([width === 1280, [1, 1, 1, 1]])
      await other.close()
    }
  })

  it('command-menu/direction: in right-to-left, the icons are at the right, and the details at the left', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    const [item, icon, detail, search, close] = await Promise.all(['item', 'icon', 'detail', 'search-icon', 'close'].map((name) => box(page, part(name))))
    if (!item || !icon || !detail || !search || !close) throw new Error('A part is missing')
    expect(item.x + item.width - (icon.x + icon.width)).toBe(8)
    expect(detail.x - item.x).toBe(8)
    expect(search.x).toBeGreaterThan(close.x)
    // "3 new" stays "3 new": the number is at the left of the word.
    const order = await page.locator(`${part('detail')} bdi`).evaluate((el) => {
      const range = document.createRange()
      const left = (from: number, to: number) => {
        range.setStart(el.firstChild as Node, from)
        range.setEnd(el.firstChild as Node, to)
        return range.getBoundingClientRect().left
      }
      return left(0, 1) < left(2, 5)
    })
    expect(order).toBe(true)
  })

  it('command-menu/motion and command-menu/motion-reduced: the start of the entrance, with and without motion', async () => {
    const start = (page: Page) =>
      page.locator(MENU).evaluate((el) => {
        const durations = [getComputedStyle(el).transitionDuration]
        el.setAttribute('data-ending-style', '')
        durations.push(getComputedStyle(el).transitionDuration)
        el.removeAttribute('data-ending-style')
        el.style.transition = 'none'
        el.setAttribute('data-starting-style', '')
        return [getComputedStyle(el).scale, getComputedStyle(el).opacity, ...durations]
      })
    const [page, reduced, system] = await Promise.all([client.open(), client.open(), client.open({ reducedMotion: 'reduce' })])
    await Promise.all([show(page, 'pointer'), show(reduced, 'reduced'), show(system, 'pointer')])
    expect(await start(page)).toEqual(['0.98', '0', '0.15s', '0.1s'])
    expect(await start(reduced)).toEqual(['1', '0', '0.15s', '0.1s'])
    expect(await start(system)).toEqual(['1', '0', '0.15s', '0.1s'])
  })
})
