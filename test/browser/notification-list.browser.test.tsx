// @vitest-environment node
// The browser test of the Notification list and its bell: the real CSS in a real Chrome. Each test name starts with the id
// of a clause of the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"', width = '') => `${attrs} style="position:absolute;left:${left}px;top:${top}px;${width}"`

beforeAll(async () => {
  client = await openClient(
    {
      bell: at(700, 20),
      light: at(760, 20, 'data-density="pointer" data-theme="light"'),
      long: at(20, 20, 'data-density="touch"'),
      rtl: at(500, 20, 'data-density="pointer" dir="rtl"'),
      reduced: at(560, 20, 'data-density="pointer" data-motion="reduced"'),
      list: at(20, 80, 'data-density="pointer" data-theme="light"', 'width:400px'),
      touch: at(440, 80, 'data-density="touch"', 'width:400px'),
      page: at(20, 900, 'data-density="pointer"', 'width:300px;height:320px'),
      rtlList: at(860, 80, 'data-density="pointer" dir="rtl"', 'width:400px'),
    },
    `
import { useState } from 'react'
import { NotificationBell, NotificationList } from '@monorithm/react/components/notification-list'
const long = 'photo_from_the_meeting_of_the_team_on_the_first_day_of_the_month.jpg'
const groups = [
  { label: 'Today', items: [
    { id: 'a', title: 'The report is ready', text: 'The file has 12 pages.', time: '10:24', dateTime: '2026-11-15T10:24Z', unread: true },
    { id: 'b', title: 'The storage is almost full', text: long + ' ' + long, time: '09:50', dateTime: '2026-11-15T09:50Z', tone: 'warning', href: '#storage' },
  ] },
  { label: 'Earlier', items: [{ id: 'c', title: '3 new', text: '4 new', time: '5 new', dateTime: '2026-11-12T07:45Z' }] },
]
const many = [{ label: 'Today', items: Array.from({ length: 20 }, (_, n) => ({ id: 'm' + n, title: 'Notification ' + n, text: 'A text', time: '10:' + (10 + n), dateTime: '2026-11-15T10:' + (10 + n) + 'Z', unread: n < 12 })) }]
function Bell({ groups: first = many, ...props }) {
  const [all, setAll] = useState(first)
  const read = (match) => setAll((now) => now.map((g) => ({ ...g, items: g.items.map((i) => (match(i) ? { ...i, unread: false } : i)) })))
  return <NotificationBell groups={all} onItemOpen={({ id }) => read((i) => i.id === id)} onMarkAllRead={() => read(() => true)} seeAll={{ href: '#all' }} {...props} />
}
const list = (props) => <NotificationList groups={groups} onItemOpen={() => {}} onMarkAllRead={() => {}} {...props} />
const cells = {
  bell: <Bell />, long: <Bell messages={{ markAllRead: 'Marquer toutes les notifications comme lues' }} />, light: <Bell groups={groups} />, rtl: <Bell groups={groups} />, reduced: <Bell />,
  list: list(), touch: list(), rtlList: list({ unreadCount: 12, messages: { unreadFilter: (count) => '\\u062c\\u062f\\u064a\\u062f ' + count } }), page: list({ groups: many, className: 'h-full' }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const POPUP = '[data-mono="popover"] [data-part="surface"]'
const SCREEN = '[data-part="screen"]'
async function show(page: Page, id: string, surface = POPUP) {
  await page.click(`#${id} button`)
  await page.waitForSelector(surface)
  await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, surface)
}
/** Changes the width of the window. Chrome tells the page about a new width at the next frame, not at once. */
async function resize(page: Page, width: number) {
  await page.setViewportSize({ width, height: 720 })
  await page.waitForFunction((w) => window.innerWidth === w, width)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
}
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName)

/** The contrast of two colors of Chrome: rgb(r, g, b). */
function contrast(one: string, two: string): number {
  const light = (color: string) => {
    const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).map((part) => {
      const value = Number(part) / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [high = 0, low = 0] = [light(one), light(two)].sort((a, b) => b - a)
  return (high + 0.05) / (low + 0.05)
}

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('NotificationList and NotificationBell in Chrome', () => {
  it('notification-list/count-look: at the top end corner of the bell, with a ring, and a press on it opens the list', async () => {
    const page = await client.open()
    const button = await box(page, '#bell button')
    const count = await box(page, '#bell [data-variant="count"]')
    expect(await page.locator('#bell [data-count]').evaluate((el) => getComputedStyle(el, '::before').content)).toBe('"9+"')
    expect(count.height).toBe(18)
    // The count starts 2 px after the center of the bell, and its bottom edge is at the center.
    const [small, light] = [await box(page, '#light [data-variant="count"]'), await box(page, '#light button')]
    expect(small.x - (light.x + light.width / 2)).toBeCloseTo(2, 0)
    expect(count.y + count.height).toBeCloseTo(button.y + button.height / 2, 0)
    // A wide count goes 6 px or less out of the bell. Thus it stays in the padding of a header.
    expect(count.width).toBeGreaterThan(20)
    const out = count.x + count.width - (button.x + button.width)
    expect(out).toBeGreaterThan(4)
    expect(out).toBeLessThanOrEqual(6)
    expect(await style(page, '#bell [data-variant="count"]', 'box-shadow')).toContain('0px 0px 0px 2px')
    const mirrored = await box(page, '#rtl [data-variant="count"]')
    const other = await box(page, '#rtl button')
    expect(other.x + other.width / 2 - (mirrored.x + mirrored.width)).toBeCloseTo(2, 0)
    await page.mouse.click(count.x + count.width / 2, count.y + 4)
    await page.waitForSelector(POPUP)
  })

  it('notification-list/popover: 400 px wide, 4 px below the bell, at its end edge', async () => {
    const page = await client.open()
    await show(page, 'bell')
    const [popup, button] = [await box(page, POPUP), await box(page, '#bell button')]
    expect(popup.width).toBe(400)
    expect(popup.x + popup.width).toBeCloseTo(button.x + button.width, 0)
    expect(popup.y - (button.y + button.height)).toBeCloseTo(4, 0)
  })

  it('notification-list/focus and notification-list/focus-stays: a long press on Enter marks nothing, and the focus is never on the page', async () => {
    const page = await client.open()
    await page.focus('#bell button')
    // The repeat of the keyboard, while the list opens and after it.
    for (let press = 0; press < 5; press += 1) {
      await page.keyboard.down('Enter')
      await page.waitForTimeout(press === 0 ? 300 : 30)
    }
    await page.keyboard.up('Enter')
    expect(await page.evaluate((s) => document.activeElement === document.querySelector(s), POPUP)).toBe(true)
    expect(await page.getAttribute('#bell button', 'aria-label')).toBe('Notifications, 12 unread')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    expect(await page.getAttribute('#bell button', 'aria-label')).toBe('Notifications')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toContain('Mark all as read')
    await page.keyboard.press('Escape')
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect(await focused(page)).toBe('Notifications')
  })

  it('notification-list/look and notification-list/unread: the padding, the icon, the dot, and the weight of the title', async () => {
    const page = await client.open()
    const [row, icon, dot] = [await box(page, '#list [data-id="a"]'), await box(page, '#list [data-id="a"] [data-part="icon"]'), await box(page, '#list [data-id="a"] [data-part="dot"]')]
    expect([row.width, icon.x - row.x, icon.y - row.y, icon.width, icon.height]).toEqual([400, 16, 10, 36, 36])
    expect((await box(page, '#list [data-id="a"] [data-part="icon"] svg')).width).toBe(18)
    expect([dot.width, dot.height, row.x + row.width - (dot.x + dot.width), dot.y - row.y]).toEqual([8, 8, 16, 16])
    expect(await style(page, '#list [data-id="a"] [data-part="item-title"]', 'font-weight')).toBe('500')
    expect(await style(page, '#list [data-id="b"] [data-part="item-title"]', 'font-weight')).toBe('400')
    // A read notification keeps the space of the dot.
    expect(await style(page, '#list [data-id="b"] [data-part="dot"]', 'visibility')).toBe('hidden')
    expect((await box(page, '#list [data-id="b"] [data-part="texts"]')).width).toBe((await box(page, '#list [data-id="a"] [data-part="texts"]')).width)
    // The system removes the colors of the language, thus the dot has a color of the system.
    await page.emulateMedia({ forcedColors: 'active' })
    const link = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.backgroundColor = 'LinkText'
      return getComputedStyle(probe).backgroundColor
    })
    expect(await style(page, '#list [data-id="a"] [data-part="dot"]', 'background-color')).toBe(link)
  })

  it('notification-list/item-name: the name that Chrome gives has the texts that show, in the same sequence', async () => {
    const page = await client.open()
    const session = await page.context().newCDPSession(page)
    const names = await Promise.all(
      ['a', 'c'].map(async (id) => {
        const { result } = await session.send('Runtime.evaluate', { expression: `document.querySelector('#list [data-id="${id}"]')` })
        const { nodes } = await session.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
        return nodes[0]?.name?.value
      }),
    )
    // Chrome puts a space before a hidden comma. A screen reader makes a pause there, and it does not say the comma.
    expect(names).toEqual(['Unread, The report is ready , The file has 12 pages. 10:24', '3 new , 4 new , 5 new'])
  })

  it('notification-list/density and notification-list/wrap: the text sizes for pointer and for touch, and a long word goes to more lines inside the list', async () => {
    const page = await client.open()
    const sizes = (id: string) => Promise.all(['item-title', 'text', 'time'].map((part) => style(page, `#${id} [data-id="a"] [data-part="${part}"]`, 'font-size')))
    expect(await sizes('list')).toEqual(['14px', '13px', '12px'])
    expect(await sizes('touch')).toEqual(['16px', '14px', '13px'])
    const text = await box(page, '#list [data-id="b"] [data-part="text"]')
    expect(text.height).toBeGreaterThan(3 * 16 - 1)
    expect(await page.evaluate(() => [...document.querySelectorAll('#list *, #touch *, #rtlList *')].filter((e) => !e.closest('.sr-only') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.outerHTML.slice(0, 80)))).toEqual([])
  })

  it('notification-list/scroll: the notifications scroll below the header, 560 px high or less in the popover', async () => {
    const page = await client.open({ height: 1000 })
    await show(page, 'bell')
    expect((await box(page, `${POPUP} [data-part="scroll"]`)).height).toBe(560)
    for (const surface of [POPUP, '#page']) {
      const header = await box(page, `${surface} [data-part="header"]`)
      expect(await page.locator(`${surface} [data-part="scroll"]`).evaluate((e) => (e.scrollTo(0, 200), e.scrollTop))).toBe(200)
      expect(await box(page, `${surface} [data-part="header"]`)).toEqual(header)
    }
    // On a page with a height of 320 px, the list has the same height.
    expect((await box(page, '#page [data-part="page"]')).height).toBe(320)
    // A small window: the list and See all stay in the window.
    const low = await client.open({ height: 400 })
    await show(low, 'bell')
    const footer = await box(low, `${POPUP} [data-part="footer"]`)
    expect(footer.y + footer.height).toBeLessThanOrEqual(400)
  })

  it('notification-list/hover and notification-list/focus-ring: the fills, the contrast of the time, and a ring inside the edge', async () => {
    const page = await client.open()
    // The light theme, and then the dark theme.
    for (const id of ['list', 'rtlList']) {
      const row = `#${id} [data-id="a"]`
      const colors = async () => ({
        row: await style(page, row, 'background-color'),
        circle: await style(page, `${row} [data-part="icon"]`, 'background-color'),
        time: await style(page, `${row} [data-part="time"]`, 'color'),
      })
      const rest = await colors()
      await page.hover(row)
      const hover = await colors()
      // The fill of the circle at rest is the fill of the row at hover.
      expect(hover.row).toBe(rest.circle)
      expect(hover.circle).not.toBe(hover.row)
      expect(contrast(hover.time, hover.row)).toBeGreaterThanOrEqual(4.5)
      await page.mouse.down()
      const pressed = await colors()
      expect(pressed.row).toBe(hover.circle)
      expect(pressed.circle).not.toBe(pressed.row)
      expect(contrast(pressed.time, pressed.row)).toBeGreaterThanOrEqual(4.5)
      await page.mouse.up()
    }
    await page.focus('#list [data-id="a"]')
    await page.keyboard.press('Tab')
    const next = '#list [data-id="b"]'
    expect([await style(page, next, 'outline-style'), await style(page, next, 'outline-width'), await style(page, next, 'outline-offset')]).toEqual(['solid', '2px', '-2px'])
  })

  it('notification-list/phone: the list fills the window, the close button has the touch target, and a link opens its page', async () => {
    // No isMobile: with it, a page with no viewport tag is 980 px wide.
    const page = await client.open({ width: 390, height: 844, hasTouch: true })
    await page.evaluate(() => {
      const cell = document.querySelector('#light') as HTMLElement
      cell.dataset.density = 'touch'
      cell.querySelector('button')?.click()
    })
    await page.waitForSelector(SCREEN)
    await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, SCREEN)
    expect(await box(page, SCREEN)).toEqual({ x: 0, y: 0, width: 390, height: 844 })
    const close = await box(page, `${SCREEN} [aria-label="Close"]`)
    expect([close.width, close.height]).toEqual([44, 44])
    expect(close.x + close.width).toBeCloseTo(390 - 12, 0)
    const [footer, filter] = [await box(page, `${SCREEN} [data-part="footer"]`), await box(page, `${SCREEN} [role="radiogroup"]`)]
    expect(footer.y + footer.height).toBeCloseTo(844, 0)
    expect(filter.width).toBe(390 - 32)
    await page.tap(`${SCREEN} [data-id="b"]`)
    await page.waitForSelector(SCREEN, { state: 'detached' })
    expect(await page.evaluate(() => location.hash)).toBe('#storage')
    expect(await focused(page)).toBe('Notifications, 1 unread')
    // A long text goes to more lines, and the content stays in the safe area of a phone that turned.
    const device = await page.context().newCDPSession(page)
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 20, right: 30 } })
    await resize(page, 320)
    await page.tap('#long button')
    await page.waitForSelector(SCREEN)
    const [cross, first] = [await box(page, `${SCREEN} [aria-label="Close"]`), await box(page, `${SCREEN} [data-part="item"] [data-part="icon"]`)]
    expect([cross.x + cross.width, first.x]).toEqual([320 - 30 - 12, 20 + 16])
    expect((await box(page, `${SCREEN} [data-part="header"] [data-part="label"]`)).x).toBeGreaterThan(20)
  })

  it('notification-list/resize: the filter stays when the window changes, and the next open has the new container', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    await page.click(`${POPUP} [role="radio"]:not([aria-checked="true"])`)
    await resize(page, 700)
    // The same popover is open: it does not close, and no full screen comes.
    expect(await page.locator(SCREEN).count()).toBe(0)
    expect(await page.locator(`${POPUP}[data-open]`).count()).toBe(1)
    expect(await page.textContent(`${POPUP} [role="radio"][aria-checked="true"]`)).toContain('Unread')
    expect(await page.locator(`${POPUP} [data-part="item"]`).count()).toBe(1)
    await page.keyboard.press('Escape')
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect(await focused(page)).toBe('Notifications, 1 unread')
    await page.keyboard.press('Enter')
    await page.waitForSelector(SCREEN)
    expect((await box(page, SCREEN)).width).toBe(700)
  })

  it('notification-list/direction: in right-to-left, the icon is at the right, the dot and the close button are at the left, and a text keeps its direction', async () => {
    const page = await client.open()
    const [row, icon, dot] = [await box(page, '#rtlList [data-id="a"]'), await box(page, '#rtlList [data-id="a"] [data-part="icon"]'), await box(page, '#rtlList [data-id="a"] [data-part="dot"]')]
    expect([row.x + row.width - (icon.x + icon.width), dot.x - row.x]).toEqual([16, 16])
    // "3 new", "4 new", and "5 new": the digit comes first, also in this layout.
    const places = await page.evaluate(() =>
      ['item-title', 'text', 'time'].map((part) => {
        const text = document.querySelector(`#rtlList [data-id="c"] [data-part="${part}"] bdi`)?.firstChild ?? document.querySelector(`#rtlList [data-id="c"] [data-part="${part}"]`)?.firstChild
        const left = (start: number, end: number) => {
          const range = document.createRange()
          range.setStart(text as Node, start)
          range.setEnd(text as Node, end)
          return range.getBoundingClientRect().left
        }
        return left(0, 1) < left(2, 5)
      }),
    )
    expect(places).toEqual([true, true, true])
    // The filter shows 9+ as the bell does: the plus sign is at the right of the digit.
    const signs = await page.evaluate(() => {
      const text = document.querySelectorAll('#rtlList [role="radio"]')[1]?.querySelector('[data-part="label"] > span')?.firstChild as Text
      return ['9', '+'].map((sign) => {
        const range = document.createRange()
        range.setStart(text, text.data.indexOf(sign))
        range.setEnd(text, text.data.indexOf(sign) + 1)
        return range.getBoundingClientRect().left
      })
    })
    expect(signs[1]).toBeGreaterThan(signs[0] ?? Number.NaN)
    await resize(page, 600)
    await page.evaluate(() => document.querySelector<HTMLElement>('#rtl button')?.click())
    await page.waitForSelector(SCREEN)
    expect((await box(page, `${SCREEN} [aria-label="Close"]`)).x).toBeCloseTo(12, 0)
  })

  it('notification-list/motion and notification-list/motion-reduced: the full screen only fades, 150 ms in and 100 ms out', async () => {
    const page = await client.open({ width: 700 })
    for (const id of ['bell', 'reduced']) {
      const first = await entrance(page, SCREEN, () => page.evaluate((s) => document.querySelector<HTMLElement>(`#${s} button`)?.click(), id))
      expect(first.opacity).toBe('0')
      expect([await style(page, SCREEN, 'scale'), await style(page, SCREEN, 'translate'), await style(page, SCREEN, 'transform')]).toEqual(['none', 'none', 'none'])
      expect([await style(page, SCREEN, 'transition-property'), await style(page, SCREEN, 'transition-duration')]).toEqual(['opacity', '0.15s'])
      await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, SCREEN)
      const exit = await page.evaluate((s) => {
        const screen = document.querySelector(s) as HTMLElement
        const seen = new Promise<string>((resolve) => {
          new MutationObserver((_, observer) => {
            if (!screen.hasAttribute('data-ending-style')) return
            observer.disconnect()
            resolve(getComputedStyle(screen).transitionDuration)
          }).observe(screen, { attributes: true })
        })
        screen.querySelector<HTMLElement>('[aria-label="Close"]')?.click()
        return seen
      }, SCREEN)
      expect(exit).toBe('0.1s')
      await page.waitForSelector(SCREEN, { state: 'detached' })
    }
  })
})
