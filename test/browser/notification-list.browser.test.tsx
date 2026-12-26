// @vitest-environment node
// The browser test of the Notification list and its bell: the real CSS in a real Chrome. Each test name starts with the id
// of a clause of the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { transitionTime } from '@monorithm/react/lib/timing'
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
      moves: at(20, 20, 'data-density="pointer"', 'width:400px'),
      still: at(440, 20, 'data-density="pointer" data-motion="reduced"', 'width:400px'),
      low: at(860, 20, 'data-density="pointer"', 'width:400px'),
      lowStill: at(20, 20, 'data-density="pointer" data-motion="reduced"', 'width:400px'),
      high: 'data-density="pointer" style="width:400px;padding-top:300px"',
      movingBell: at(700, 20),
      below: 'data-density="pointer" style="width:400px"',
      card: 'data-density="pointer" style="width:400px"',
      beside: 'data-density="pointer"',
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
// The lists for the tests of the motion. change() gives a list the names of its notifications in each group, for example
// { Today: 'a b' }. A name with a minus sign is a read one. change() stops each motion in the same task, and look() sets its
// time. Thus a slow computer changes nothing.
const lists = {}
const stopped = new Set()
const toItem = (name) => ({ id: name[0], title: name[0], time: '10:24', dateTime: '2026-11-15T10:24Z', unread: !name.endsWith('-') })
const toGroups = (names) => names && Object.entries(names).map(([label, items]) => ({ label, items: items.split(' ').map(toItem) }))
const areaOf = (id) => document.querySelector(id === 'movingBell' ? '[role="dialog"] [data-part="scroll"]' : '#' + id + ' [data-part="scroll"]')
window.change = (id, names) => {
  flushSync(() => lists[id](toGroups(names)))
  const motions = areaOf(id).getAnimations({ subtree: true }).filter((motion) => !stopped.has(motion))
  for (const motion of motions) {
    motion.pause()
    stopped.add(motion)
  }
  return motions.length
}
// Each notification from the top to the bottom, also the picture of one that went away.
window.look = (id, time) => {
  for (const motion of stopped) motion.currentTime = time
  return [...areaOf(id).querySelectorAll('li')].map((row) => {
    const styles = [row, row.parentElement.closest('[data-part="group"], [data-leaving]')].map((box) => getComputedStyle(box))
    const shift = Math.max(...styles.map(({ translate }) => Number.parseFloat(translate.split(' ')[1] ?? 0)))
    const { top, height } = row.getBoundingClientRect()
    return { name: row.querySelector('bdi').textContent, gone: row.closest('[inert]') !== null, top: Math.round(top - shift), height: Math.round(height), opacity: styles[0].opacity * styles[1].opacity, shift }
  })
}
// The clock of the browser goes on. The motion ends by itself.
window.play = () => {
  for (const motion of stopped) motion.play()
  stopped.clear()
}
window.end = async () => {
  await Promise.all([...stopped].map((motion) => (motion.finish(), motion.finished)))
  stopped.clear()
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
}
function Moving({ id, first, as: Shown = NotificationList, ...props }) {
  const [groups, setGroups] = useState(() => toGroups(first))
  lists[id] = setGroups
  return <Shown groups={groups} onItemOpen={(item) => (window.opened = item.title)} onMarkAllRead={() => {}} {...props} />
}
const groupNames = { Today: 'a b', Earlier: 'c', Older: 'd' }
const eight = { Today: 'a b c d e f g h' }
const moving = {
  moves: <Moving id="moves" first={groupNames} />,
  still: <Moving id="still" first={groupNames} />,
  low: <div style={{ height: 400 }}><Moving id="low" first={eight} /></div>,
  lowStill: <div style={{ height: 400 }}><Moving id="lowStill" first={eight} /></div>,
  high: <Moving id="high" first={{ ...eight, Earlier: 'i j k l m o p q' }} />,
  movingBell: <Moving id="movingBell" as={NotificationBell} first={groupNames} />,
  // A list below the content that the user reads.
  below: <div style={{ padding: '2000px 0 1000px' }}><Moving id="below" first={groupNames} /></div>,
  // The list scrolls in a card, and the page scrolls around the card.
  card: <div style={{ height: 600, padding: '200px 0 2000px', boxSizing: 'content-box' }}><Moving id="card" className="h-full" first={{ Today: 'a b c d e f g h i j k l m o p q' }} /></div>,
  // The list is next to the content that the user reads.
  beside: (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', alignItems: 'start' }}>
      <div>{Array.from({ length: 60 }, (_, n) => <p key={n} style={{ height: 40, margin: 0 }}>Line {n}</p>)}</div>
      <Moving id="beside" first={eight} />
    </div>
  ),
}
const cells = {
  // These lists cover the other cells. Thus they show only in a page that asks for them.
  ...(window.only && moving),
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

/** A notification in a list that has a motion. */
interface Look {
  name: string
  /** It went away, and only its picture shows. */
  gone: boolean
  /** The top edge of its place, and its height. */
  top: number
  height: number
  opacity: number
  /** The distance below its place. */
  shift: number
}
type Names = Record<string, string>
interface MotionPage {
  change: (id: string, names: Names | undefined) => number
  look: (id: string, time: number) => Look[]
  end: () => Promise<void>
  play: () => void
  opened?: string
}
/** The controls of a list that has a motion: see the client code. */
const motionOf = (page: Page, id: string) => ({
  /** Changes the list, and gives the number of its new animations. */
  change: (names?: Names) => page.evaluate(([to, next]) => (window as unknown as MotionPage).change(to, next), [id, names] as const),
  look: (time = 0) => page.evaluate(([of, at]) => (window as unknown as MotionPage).look(of, at), [id, time] as const),
  /** Goes to the end of each motion. Then no picture, no animation, and no style is in the list. */
  end: async () => {
    await page.evaluate(() => (window as unknown as MotionPage).end())
    const rest = () => {
      const areas = [...document.querySelectorAll('[data-part="scroll"]')]
      return areas.map((area) => [area.getAnimations({ subtree: true }).length, area.querySelectorAll('[style], [inert], [data-leaving]').length])
    }
    expect(new Set((await page.evaluate(rest)).flat())).toEqual(new Set([0]))
  },
})
/** The places of the notifications that did not go away. */
const places = (rows: Look[]) => Object.fromEntries(rows.filter((row) => !row.gone).map((row) => [row.name, row.top]))
const only = (rows: Look[], name: string) => rows.find((row) => row.name === name) as Look
const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Opens a page with one cell. An empty cell can be the content that the browser keeps in its place. */
async function openOne(id: string, height = 720) {
  const page = await client.open({ only: [id], height })
  await page.addStyleTag({ content: 'body > :empty { display: none }' })
  return page
}

/**
 * Examines the changes above the visible part of a list that is scrolled. The others stay in their place. With the names
 * `both`, the notification n arrives above the visible part, and x arrives in it.
 */
async function expectPlaces(page: Page, list: ReturnType<typeof motionOf>, rest: Names, both: Names) {
  await frames(page)
  const start = places(await list.look())
  expect(await list.change({ Today: 'n a b c d e f g h', ...rest })).toBe(0)
  await frames(page)
  expect(places(await list.look())).toMatchObject(start)
  expect(await list.change({ Today: 'b c d e f g h', ...rest })).toBe(0)
  await frames(page)
  const { a: _, ...others } = start
  expect(places(await list.look())).toEqual(others)
  expect(await list.change(both)).toBe(2)
  await frames(page)
  expect(places(await list.look(0))).toMatchObject(others)
  await list.end()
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

  it('notification-list/arrival-motion: the room of a new notification opens over T(h), then the notification comes in from below', async () => {
    const page = await client.open({ only: ['moves'] })
    const list = motionOf(page, 'moves')
    const start = await list.look()
    const { height, top } = only(start, 'a')
    const time = transitionTime(height)
    await list.change({ Today: 'n a b', Earlier: 'c', Older: 'd' })
    /** The distance of the other notifications from their old places. */
    const pushed = (rows: Look[]) => ['a', 'b', 'c', 'd'].map((name) => only(rows, name).top - only(start, name).top)
    const first = await list.look(0)
    expect(only(first, 'n')).toEqual({ name: 'n', gone: false, top, height: 0, opacity: 0, shift: 16 })
    expect(pushed(first)).toEqual([0, 0, 0, 0])
    // With ease-in-out, half of the time is half of the travel.
    const half = await list.look(time / 2)
    expect(half.slice(0, 2).map(({ opacity }) => opacity)).toEqual([0, 1])
    for (const distance of pushed(half)) expect(Math.abs(distance - height / 2)).toBeLessThanOrEqual(1)
    const open = await list.look(time)
    expect(only(open, 'n')).toMatchObject({ height, opacity: 0, shift: 16 })
    expect(pushed(open)).toEqual([height, height, height, height])
    // With ease-out, half of the time is more than half of the change.
    const late = only(await list.look(time + 100), 'n')
    expect([late.opacity > 0.5, late.opacity < 1, late.shift < 8, late.shift > 0]).toEqual([true, true, true, true])
    expect(only(await list.look(time + 200), 'n')).toMatchObject({ height, opacity: 1, shift: 0 })
    await list.end()
    // A new group comes in with its name.
    const before = await list.look()
    await list.change({ Now: 'm', Today: 'n a b', Earlier: 'c', Older: 'd' })
    expect(places(await list.look(0))).toMatchObject(places(before))
    expect(await page.locator('#moves h3').first().textContent()).toBe('Now')
    const group = await page.locator('#moves [data-part="group"]').first().evaluate((el) => el.scrollHeight)
    expect(group).toBeGreaterThan(height)
    expect(only(await list.look(transitionTime(group)), 'n').top - only(before, 'n').top).toBe(group)
    await list.end()
  })

  it('notification-list/arrival-motion: a notification that goes away fades out, then its room closes over T(h), and the last one of a group takes the name of the group', async () => {
    const page = await client.open({ only: ['moves'] })
    const list = motionOf(page, 'moves')
    const start = await list.look()
    const { height, top } = only(start, 'a')
    await list.change({ Today: 'b', Earlier: 'c', Older: 'd' })
    const { a: _, ...others } = places(start)
    for (const [time, opacity] of [[0, 1], [100, 0]] as const) {
      const rows = await list.look(time)
      expect(only(rows, 'a')).toEqual({ name: 'a', gone: true, top, height, opacity, shift: 0 })
      expect(places(rows)).toEqual(others)
    }
    // With ease-in, half of the time is less than half of the change.
    expect(only(await list.look(50), 'a').opacity).toBeGreaterThan(0.5)
    const half = await list.look(100 + transitionTime(height) / 2)
    for (const name of ['b', 'c', 'd']) expect(Math.abs(only(start, name).top - only(half, name).top - height / 2)).toBeLessThanOrEqual(1)
    const closed = await list.look(100 + transitionTime(height))
    expect(['b', 'c', 'd'].map((name) => only(start, name).top - only(closed, name).top)).toEqual([height, height, height])
    await list.end()
    expect((await list.look()).map(({ name }) => name)).toEqual(['b', 'c', 'd'])

    const before = await list.look()
    await list.change({ Today: 'b', Older: 'd' })
    // The picture has the name of the group, and the list does not.
    expect(await page.locator('#moves [data-leaving]').allTextContents()).toEqual([expect.stringMatching(/^Earlier.*c/)])
    const names = () => [...document.querySelectorAll('#moves [data-part="group"] ul')].map((ul) => document.getElementById(ul.getAttribute('aria-labelledby') ?? '')?.textContent)
    expect(await page.evaluate(names)).toEqual(['Today', 'Older'])
    const group = await page.locator('#moves [data-leaving]').evaluate((el) => (el as HTMLElement).offsetHeight)
    expect(group).toBeGreaterThan(height)
    expect(places(await list.look(100)).d).toBe(only(before, 'd').top)
    expect(places(await list.look(100 + transitionTime(group))).d).toBe(only(before, 'd').top - group)
    await list.end()
    // The room of the last one cuts its content. Thus no scroll bar shows.
    await list.change({ Today: 'b' })
    await list.look(100 + transitionTime(group) / 2)
    expect(await page.locator('#moves [data-part="scroll"]').evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
    await list.end()
  })

  it('notification-list/arrival-motion: at the top edge of the list, a notification that shows fades out, and only the part of its room that shows closes', async () => {
    const page = await client.open({ only: ['low', 'lowStill'] })
    // The second list has reduced motion.
    await page.addStyleTag({ content: '* { overflow-anchor: none }' })
    for (const id of ['low', 'lowStill']) {
      const list = motionOf(page, id)
      const scroll = page.locator(`#${id} [data-part="scroll"]`)
      const eight = 'a b c d e f g h'
      // The edge cuts the name of a group, and its one notification shows fully. Then the edge cuts a notification.
      for (const [first, top, name, next] of [
        [{ New: 'n', Today: eight }, 20, 'n', { Today: eight }],
        [{ Today: eight }, 100, 'b', { Today: 'a c d e f g h' }],
      ] as const) {
        await list.change(first)
        await list.end()
        await scroll.evaluate((el, to) => (el.scrollTop = to), top)
        await frames(page)
        const before = await list.look()
        const group = await page.locator(`#${id} [data-part="group"]`).first().evaluate((el) => (el as HTMLElement).offsetHeight)
        const edge = await scroll.evaluate((el) => el.getBoundingClientRect().top + el.clientTop)
        const gone = only(before, name)
        const { [name]: _, ...others } = places(before)
        const seen = Object.keys(others).filter((other) => Number(others[other]) > gone.top)
        expect(await list.change(next)).toBe(id === 'low' ? 2 : 1)
        await frames(page)
        const start = await list.look(0)
        expect(only(start, name)).toEqual({ ...gone, gone: true })
        expect(places(start)).toMatchObject(Object.fromEntries(seen.map((other) => [other, others[other]])))
        await list.end()
        // The room of the group is from its top edge to the next group. The part above the edge of the list did not move the others.
        const shown = name === 'n' ? group - top : gone.top + gone.height - edge
        const end = places(await list.look())
        for (const other of seen) expect(Math.abs(Number(others[other]) - Number(end[other]) - shown)).toBeLessThanOrEqual(1)
      }
    }
  })

  it('notification-list/arrival-motion: T(h) is the time of the full room, and at the top edge of a scrolled list only of the part that shows', async () => {
    // 20 px of a notification show: at the bottom edge of the list, at its top edge, and at the top edge of the window.
    for (const [id, name, isTop, isFull] of [['low', 'g', false, true], ['low', 'b', true, false], ['high', 'b', true, true]] as const) {
      const page = await openOne(id)
      const list = motionOf(page, id)
      const { height } = only(await list.look(), name)
      await page.evaluate(([cell, item, top]) => {
        const area = document.querySelector(`#${cell} [data-part="scroll"]`) as HTMLElement
        const row = (area.querySelector(`[data-id="${item}"]`)?.closest('li') as HTMLElement).getBoundingClientRect()
        const view = area.getBoundingClientRect()
        if (cell === 'high') window.scrollBy(0, row.bottom - 20)
        else area.scrollBy(0, top ? row.bottom - 20 - view.top - area.clientTop : row.top + 20 - view.bottom)
      }, [id, name, isTop] as const)
      await frames(page)
      expect(await list.change({ Today: 'a b c d e f g h'.replace(`${name} `, ''), ...(id === 'high' ? { Earlier: 'i j k l m o p q' } : {}) })).toBe(2)
      const times = await page.locator(`#${id} [data-part="scroll"]`).evaluate((area) => area.getAnimations({ subtree: true }).map((motion) => Number(motion.effect?.getTiming().duration)))
      expect(Math.abs(Math.max(...times) - transitionTime(isFull ? height : 20)), `${id} ${name} ${times}`).toBeLessThanOrEqual(1)
      await list.end()
    }
  })

  it('notification-list/arrival-together: the rooms open and close together, and the new notifications come in one after the other', async () => {
    const page = await client.open({ only: ['moves'] })
    const list = motionOf(page, 'moves')
    const start = await list.look()
    const { height } = only(start, 'a')
    const rooms = (rows: Look[]) => rows.map((row) => [row.name, row.height, row.opacity])
    await list.change({ Today: 'n m a', Earlier: 'c', Older: 'd' })
    const fades = await list.look(100)
    expect(rooms(fades)).toEqual([['n', 0, 0], ['m', 0, 0], ['a', height, 1], ['b', height, 0], ['c', height, 1], ['d', height, 1]])
    expect(places(fades)).toMatchObject({ a: only(start, 'a').top, c: only(start, 'c').top })
    // The largest movement of an edge is the height of the two new notifications.
    const time = transitionTime(2 * height)
    const half = await list.look(100 + time / 2)
    for (const name of ['n', 'm', 'b']) expect(Math.abs(only(half, name).height - height / 2)).toBeLessThanOrEqual(1)
    expect(rooms(await list.look(100 + time))).toEqual([['n', height, 0], ['m', height, 0], ['a', height, 1], ['b', 0, 0], ['c', height, 1], ['d', height, 1]])
    // The second one starts 25 ms after the first one.
    const second = await list.look(100 + time + 25)
    expect([only(second, 'n').opacity > 0, only(second, 'm').opacity]).toEqual([true, 0])
    const [n, m] = [only(second, 'n'), only(await list.look(100 + time + 50), 'm')]
    expect(m.opacity).toBeCloseTo(n.opacity, 3)
    expect(places(await list.look(100 + time + 225)).c).toBe(only(start, 'c').top + height)
    await list.end()
    // Neighbors at the end of a group, and the groups after it, go away together. The pictures keep the sequence of the list.
    const before = await list.look()
    await list.change({ Today: 'n' })
    expect(await list.look(0)).toEqual(before.map((row) => ({ ...row, gone: row.name !== 'n' })))
    await list.end()

    // With 20 new notifications, the time has its maximum, and the last one starts 100 ms after the first one.
    const many = 'ABCDEFGHIJKLMNOPQRST'
    await list.change({ Today: `${[...many].join(' ')} n` })
    const open = await list.look(400)
    expect(rooms(open)).toEqual([...many, 'n'].map((name) => [name, height, name === 'n' ? 1 : 0]))
    const last = await list.look(500)
    expect([...many].map((name) => only(last, name).opacity > 0)).toEqual([...many].map((_name, index) => index < 4))
    expect((await list.look(700)).every((row) => row.opacity === 1)).toBe(true)
    await list.end()
  })

  it('notification-list/arrival-place: a change above the visible part has no motion, and the notifications that the user reads stay in their place', async () => {
    const page = await client.open({ only: ['low'] })
    const list = motionOf(page, 'low')
    await page.locator('#low [data-part="scroll"]').evaluate((el) => (el.scrollTop = 200))
    await expectPlaces(page, list, {}, { Today: 'n b c d e f x g h' })
  })

  it('notification-list/arrival-place: when the page scrolls around the list, the browser keeps the place of the notifications', async () => {
    const page = await openOne('high', 600)
    // WebKit does not keep the place at the end of the page.
    await page.addStyleTag({ content: '#high { padding-bottom: 1000px }' })
    const list = motionOf(page, 'high')
    const rest = { Earlier: 'i j k l m o p q' }
    // At the top of the page, the second group is below the visible part.
    expect(await list.change({ Today: 'a b c d e f g h', Earlier: 'i j x k l m o p q' })).toBe(0)
    await list.change({ Today: 'a b c d e f g h', ...rest })
    await page.evaluate(() => window.scrollTo(0, 700))
    await expectPlaces(page, list, rest, { Today: 'n b c d e f g h', Earlier: 'i j x k l m o p q' })
  })

  it('notification-list/arrival-place: the list scrolls no page, also when the body scrolls, or the window in place of the body', async () => {
    for (const [scroller, css] of [['html', ''], ['body', 'html { overflow: hidden } body { overflow: auto }'], ['html', 'body { overflow-x: hidden }']] as const) {
      const page = await openOne('high', 600)
      // A browser that does not keep the place of the content.
      await page.addStyleTag({ content: `${css} html, body { height: 100%; margin: 0 } * { overflow-anchor: none }` })
      const scrolled = () => page.locator(scroller).evaluate((el) => el.scrollTop)
      await page.locator(scroller).evaluate((el) => (el.scrollTop = 700))
      const list = motionOf(page, 'high')
      const start = await list.look()
      const { height } = only(start, 'a')
      expect(await list.change({ Today: 'n a b c d e f g h', Earlier: 'i j k l m o p q' })).toBe(0)
      expect(places(await list.look())).toMatchObject(Object.fromEntries(start.map(({ name, top }) => [name, top + height])))
      // Only the new one in the visible part has a motion.
      expect(await list.change({ Today: 'b c d e f g h', Earlier: 'i j x k l m o p q' })).toBe(2)
      expect(await scrolled()).toBe(700)
      await list.end()
      expect(await scrolled()).toBe(700)
    }
  })

  it('notification-list/arrival-place: the content next to the list stays in its place', async () => {
    const page = await openOne('beside')
    const list = motionOf(page, 'beside')
    // A browser that keeps the place of the content, and one that does not.
    for (const css of ['* { overflow-anchor: auto }', '* { overflow-anchor: none }']) {
      await page.addStyleTag({ content: css })
      await list.change({ Today: 'a b c d e f g h' })
      await list.end()
      // The top edge of the window cuts the notification d.
      await page.evaluate(() => window.scrollBy(0, (document.querySelector('#beside [data-id="d"]') as HTMLElement).getBoundingClientRect().top + 20))
      await frames(page)
      const line = () => page.locator('#beside p', { hasText: /^Line 12$/ }).evaluate((el) => el.getBoundingClientRect().top)
      const start = await line()
      for (const Today of ['n a b c d e f g h', 'm n a b c d e f g h', 'a b c d e f g h', 'a b c e f g h', 'e a b c f g h']) {
        await list.change({ Today })
        await frames(page)
        expect(await line(), `${css} ${Today}`).toBe(start)
        await list.end()
        expect(await line(), `${css} ${Today}`).toBe(start)
      }
    }
  })

  it('notification-list/arrival-place: a list that scrolls in a card, at its start, in a page that is scrolled', async () => {
    const page = await openOne('card')
    // A browser that keeps the place of the content, and one that does not.
    for (const css of ['* { overflow-anchor: auto }', '* { overflow-anchor: none }']) {
      await page.addStyleTag({ content: css })
      const list = motionOf(page, 'card')
      await list.change({ Today: 'a b c d e f g h i j k l m o p q' })
      await page.evaluate(() => {
        const area = document.querySelector('#card [data-part="scroll"]') as HTMLElement
        area.scrollTop = 0
        // Three notifications are above the window.
        window.scrollBy(0, area.getBoundingClientRect().top + 200)
      })
      await frames(page)
      const { a, b, c, ...seen } = places(await list.look())
      expect([a, b, c].map((top) => Number(top) < 0)).toEqual([true, true, true])
      const names = ['n a b c d e f g h i j k l m o p q', 'a b c d e f g h i j k l m o p q']
      // At its start, the list cannot scroll for one that goes away. The page then keeps the place.
      if (css.includes('auto')) names.push('b c d e f g h i j k l m o p q', 'c d e f g h i j k l m o p q')
      for (const Today of names) {
        expect(await list.change({ Today })).toBe(0)
        await frames(page)
        expect(places(await list.look())).toMatchObject(seen)
      }
    }
  })

  it('notification-list/arrival-place: the page does not scroll for a list out of view, in a hidden window, or in a popover', async () => {
    const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
    const below = await client.open({ only: ['below'] })
    await below.evaluate(() => window.scrollTo(0, 500))
    const list = motionOf(below, 'below')
    for (const Today of ['n a b', 'm n a b', 'a b']) {
      expect(await list.change({ Today, Earlier: 'c', Older: 'd' })).toBe(0)
      await frames(below)
      expect(await scrolled(below)).toBe(500)
    }
    // The first notification is at the top edge of the window, and the name of its group is above it.
    const edge = await below.evaluate(() => {
      window.scrollBy(0, (document.querySelector('#below li') as HTMLElement).getBoundingClientRect().top - 4)
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      return Math.round(window.scrollY)
    })
    await below.addStyleTag({ content: '* { overflow-anchor: none }' })
    expect(await list.change({ Today: 'n a b', Earlier: 'c', Older: 'd' })).toBe(0)
    await frames(below)
    expect(await scrolled(below)).toBe(edge)

    const page = await client.open({ only: ['movingBell'] })
    await page.evaluate(() => {
      document.body.style.height = '3000px'
      ;(document.querySelector('#movingBell') as HTMLElement).style.position = 'fixed'
      window.scrollTo(0, 500)
    })
    await show(page, 'movingBell')
    const bell = motionOf(page, 'movingBell')
    // A notification goes to a different group while a new one arrives. Then more of them arrive, and the list scrolls.
    await bell.change({ Today: 'n b', Earlier: 'a c', Older: 'd' })
    await bell.end()
    await bell.change({ Today: 'n b e f g h i j k l', Earlier: 'a c', Older: 'd' })
    await bell.end()
    await page.locator('[role="dialog"] [data-part="scroll"]').evaluate((el) => (el.scrollTop = 90))
    await frames(page)
    await bell.change({ Today: 'e f g h i j k l', Earlier: 'a c b', Older: 'd' })
    await bell.end()
    expect(await scrolled(page)).toBe(500)
    // The bell scrolls with the page, and the top edge of the window cuts the list in the popover, below its first notification.
    const cut = await openOne('movingBell')
    await cut.evaluate(() => {
      document.body.style.height = '3000px'
      ;(document.querySelector('#movingBell') as HTMLElement).style.top = '300px'
    })
    await show(cut, 'movingBell')
    const bottomOf = (id: string) => (document.querySelector(`[role="dialog"] [data-id="${id}"]`) as HTMLElement).getBoundingClientRect().bottom
    await cut.evaluate(`window.scrollBy(0, (${bottomOf})('a') + 5)`)
    await cut.waitForFunction(`(${bottomOf})('a') < 0 && (${bottomOf})('b') > 0`)
    const before = await scrolled(cut)
    const open = motionOf(cut, 'movingBell')
    for (const Today of ['n a b', 'm n a b', 'a b', 'b']) {
      await open.change({ Today, Earlier: 'c', Older: 'd' })
      await open.end()
      expect(await scrolled(cut), Today).toBe(before)
    }
  })

  it('notification-list/arrival-place: a notification that goes to a different place does not take the list with it', async () => {
    const page = await client.open({ only: ['low', 'high'] })
    // Without the help of the browser.
    await page.addStyleTag({ content: '* { overflow-anchor: none }' })
    // The list is fully in the window. The first notification goes to the second group while a new one arrives.
    const long = motionOf(page, 'high')
    await page.evaluate(() => window.scrollTo(0, 100))
    await long.change({ Today: 'n b c d e f g h', Earlier: 'i j a k l m o p q' })
    expect(await page.evaluate(() => window.scrollY)).toBe(100)
    // With a change above the visible part, the others stay. The first one of the visible part goes to a different group.
    const list = motionOf(page, 'low')
    const scroll = page.locator('#low [data-part="scroll"]')
    await scroll.evaluate((el) => (el.scrollTop = 200))
    await frames(page)
    const { f, g, h } = places(await list.look())
    expect(await list.change({ Today: 'n m a b c d f g h', Earlier: 'e' })).toBe(0)
    await frames(page)
    expect(places(await list.look())).toMatchObject({ f, g, h })
    // With no change above the visible part, the list does not scroll. The new one takes the place of the first one.
    await list.change({ Today: 'a b c d e f g h', Yesterday: 'i j' })
    await scroll.evaluate((el) => (el.scrollTop = 27))
    await frames(page)
    const { a, ...others } = places(await list.look())
    expect(await list.change({ Today: 'n b c d e f g h', Yesterday: 'a i j' })).toBe(2)
    await list.end()
    expect(await scroll.evaluate((el) => el.scrollTop)).toBe(27)
    expect(places(await list.look())).toMatchObject({ n: a, b: others.b, h: others.h })
    // On a new day, each notification goes to a different group. All of them stay.
    await list.change({ Today: 'a b c d e f g h', Yesterday: 'i j' })
    await scroll.evaluate((el) => (el.scrollTop = 200))
    await frames(page)
    const { a: _a, b: _b, c: _c, ...day } = places(await list.look())
    expect(await list.change({ Today: 'n', Yesterday: 'a b c d e f g h', Earlier: 'i j' })).toBe(0)
    await frames(page)
    expect(places(await list.look())).toMatchObject({ d: day.d, e: day.e, f: day.f, g: day.g, h: day.h })
  })

  it('notification-list/arrival-place: a notification that goes back to the start of the list does not take the list with it', async () => {
    const page = await openOne('card', 900)
    const list = motionOf(page, 'card')
    const scroll = page.locator('#card [data-part="scroll"]')
    const [above, below] = ['a b c d e f g h', 'k l m o p q r s t u v w x y z']
    // A browser that keeps the place of the content, and one that does not.
    for (const css of ['* { overflow-anchor: auto }', '* { overflow-anchor: none }']) {
      await page.addStyleTag({ content: css })
      // The first visible one goes to the start, also with its neighbor, and while a new one arrives.
      for (const [first, next] of [
        [{ Today: `${above} i j ${below}` }, { Today: `i ${above} j ${below}` }],
        [{ Today: `${above} i j ${below}` }, { Today: `n i ${above} j ${below}` }],
        [{ Today: `${above} i j ${below}` }, { Today: `n i j ${above} ${below}` }],
        [{ Today: 'a b c', Earlier: `d e f g h i j ${below}` }, { Today: 'n i a b c', Earlier: `d e f g h j ${below}` }],
      ]) {
        await list.change(first)
        await list.end()
        await scroll.evaluate((el) => (el.scrollTop = 28 + (el.querySelector('[data-id="i"]') as HTMLElement).getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 57))
        await frames(page)
        const { k, l, m, o } = places(await list.look())
        expect(await list.change(next)).toBe(0)
        await frames(page)
        expect(places(await list.look()), `${css} ${next?.Today}`).toMatchObject({ k, l, m, o })
      }
    }
  })

  it('notification-list/arrival-place: at the end of the scroll, the notification with the focus goes away, and the others do not jump', async () => {
    const page = await client.open({ only: ['low'] })
    const list = motionOf(page, 'low')
    await page.focus('#low [data-id="g"]')
    await page.locator('#low [data-part="scroll"]').evaluate((el) => (el.scrollTop = el.scrollHeight))
    const { g: _, ...others } = places(await list.look())
    expect(await list.change({ Today: 'a b c d e f h' })).toBe(2)
    expect(places(await list.look(100))).toEqual(others)
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.id)).toBe('h')
    await list.end()
    expect(places(await list.look()).h).toBe(others.h)
  })

  it('notification-list/arrival-immediate: a notification that goes away gets no focus and no press, and a new one gets a press when its room is open', async () => {
    const page = await client.open({ only: ['moves'] })
    const list = motionOf(page, 'moves')
    const { height } = only(await list.look(), 'a')
    const active = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.id)
    const opened = () => page.evaluate(() => (window as unknown as MotionPage).opened)
    const press = (row: Look) => page.mouse.click(100, row.top + row.height / 2)
    await page.focus('#moves [data-id="a"]')
    await list.change({ Today: 'n b', Earlier: 'c', Older: 'd' })
    expect(await active()).toBe('b')
    // The picture is not in the list of a screen reader, and the filter has the new number.
    expect(await page.getByRole('list', { name: 'Today' }).getByRole('button').count()).toBe(2)
    expect(await page.textContent('#moves [data-part="filter"]')).toContain('Unread 4')
    // At the start of the motion, the picture has its full height. Its place and the room of the new one take no press.
    await press(only(await list.look(0), 'a'))
    await press(only(await list.look(100 + transitionTime(height) - 20), 'n'))
    expect([await opened(), await active()]).toEqual([undefined, undefined])
    await press(only(await list.look(100 + transitionTime(height) + 1), 'n'))
    expect(await opened()).toBe('n')
    // The picture is between the new one and the next one. The keyboard goes past it.
    await page.focus('#moves [data-id="n"]')
    await page.keyboard.press('Tab')
    expect(await active()).toBe('b')
    await list.end()
    expect(await active()).toBe('b')
  })

  it('notification-list/arrival-immediate: older notifications, the first list, a filter, an empty list, a different group, and a read notification have no motion', async () => {
    const page = await client.open({ only: ['moves'] })
    const list = motionOf(page, 'moves')
    const pictures = () => page.locator('#moves [data-leaving]').count()
    const motions = () => page.evaluate(() => document.querySelector('#moves [data-part="scroll"]')?.getAnimations({ subtree: true }).length)
    expect(await motions()).toBe(0)
    expect(await list.change({ Today: 'a b', Earlier: 'c', Older: 'd e', Last: 'f' })).toBe(0)
    // The notification b moves to a different group, and a is read.
    expect(await list.change({ Today: 'a-', Earlier: 'b c', Older: 'd e', Last: 'f' })).toBe(0)
    // In the filter Unread, a does not show.
    for (const [filter, count] of [['Unread 5', 5], ['All', 6]] as const) {
      await page.click(`#moves [role="radio"]:has-text("${filter}")`)
      expect([await page.locator('#moves [data-part="item"]').count(), await motions(), await pictures()]).toEqual([count, 0, 0])
    }
    // The empty state shows immediately, also during a motion. The next list also does.
    await list.change({ Today: 'a', Older: 'd' })
    expect(await pictures()).toBeGreaterThan(0)
    expect(await list.change({})).toBe(0)
    expect([await page.locator('#moves [data-mono="empty-state"]').count(), await pictures()]).toEqual([1, 0])
    expect(await list.change({ Today: 'a b' })).toBe(0)
    await list.change()
    expect(await page.locator('#moves [data-part="item"]').count()).toBe(0)
    expect(await list.change({ Today: 'a b' })).toBe(0)
    // All the notifications change at the same time.
    expect(await list.change({ Today: 'x y' })).toBe(0)
    expect((await list.look()).map(({ name }) => name)).toEqual(['x', 'y'])
    await list.change({ Today: 'a b' })
    // The page hides the list, for example because a different tab shows.
    await page.evaluate(() => ((document.querySelector('#moves') as HTMLElement).hidden = true))
    expect([await list.change({ Today: 'n b' }), await pictures()]).toEqual([0, 0])
  })

  it('notification-list/arrival-immediate: a change during a motion continues from the look of that time, and it leaves nothing', async () => {
    const page = await client.open({ only: ['moves'] })
    const list = motionOf(page, 'moves')
    const start = await list.look()
    const { height } = only(start, 'a')
    const marked = (rows: Look[]) => rows.map(({ name, gone }) => name + (gone ? '*' : ''))
    // The new one goes away before the user sees it: its room closes from the height of that time, and it never shows.
    await list.change({ Today: 'n a b', Earlier: 'c', Older: 'd' })
    const half = await list.look(transitionTime(height) / 2)
    await list.change({ Today: 'a b', Earlier: 'c', Older: 'd' })
    const next = await list.look(0)
    expect(marked(next)).toEqual(['n*', 'a', 'b', 'c', 'd'])
    expect(only(next, 'n')).toMatchObject({ height: only(half, 'n').height, opacity: 0 })
    expect(only(next, 'a').top).toBe(only(half, 'a').top)
    await list.end()
    expect(await list.look()).toEqual(start)
    // The pictures stay in their sequence, and a notification can come back.
    await list.change({ Today: 'a', Earlier: 'c', Older: 'd' })
    await list.look(150)
    await list.change({ Earlier: 'c', Older: 'd' })
    expect(marked(await list.look(150))).toEqual(['a*', 'c', 'd'])
    await list.change({ Today: 'b', Earlier: 'c' })
    expect(marked(await list.look(150))).toEqual(['a*', 'b', 'c', 'd*'])
    await list.change({ Today: 'a b', Earlier: 'c', Older: 'd' })
    await list.end()
    expect(await list.look()).toEqual(start)
  })

  it('notification-list/arrival-motion: in the popover, the surface moves with the rooms', async () => {
    const page = await client.open({ only: ['movingBell'] })
    await show(page, 'movingBell')
    const list = motionOf(page, 'movingBell')
    const { height, top } = only(await list.look(), 'a')
    const shell = await box(page, POPUP)
    await list.change({ Today: 'n b', Earlier: 'c', Older: 'd' })
    const rows = await list.look(100 + transitionTime(height) / 2)
    expect(rows.map((row) => row.name + (row.gone ? '*' : ''))).toEqual(['n', 'a*', 'b', 'c', 'd'])
    // One room opens while the other one closes. Thus the surface keeps its size.
    expect(only(rows, 'n').top).toBe(top)
    expect(Math.abs((await box(page, POPUP)).height - shell.height)).toBeLessThanOrEqual(1)
    await list.end()
    expect(places(await list.look())).toMatchObject({ n: top, b: top + height })
    // The room of a new one makes the popover higher. Its top edge stays at the bell.
    await list.change({ Today: 'n m b', Earlier: 'c', Older: 'd' })
    await list.look(transitionTime(height) / 2)
    const grown = await box(page, POPUP)
    // Firefox rounds the place of an open popover in two ways.
    expect(Math.abs(grown.y - shell.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(grown.height - shell.height - height / 2)).toBeLessThanOrEqual(1)
    await list.end()
    // With no help from the test, the picture goes away at the end of its motion.
    await list.change({ Today: 'm b', Earlier: 'c', Older: 'd' })
    expect(await page.locator('[data-leaving]').count()).toBe(1)
    await page.evaluate(() => (window as unknown as MotionPage).play())
    await page.waitForSelector('[data-leaving]', { state: 'detached' })
    expect(places(await list.look())).toMatchObject({ m: top, b: top + height })
  })

  it('notification-list/arrival-motion: in the full screen, the list moves below its header', async () => {
    const page = await client.open({ only: ['movingBell'], width: 390 })
    await show(page, 'movingBell', SCREEN)
    const list = motionOf(page, 'movingBell')
    const { height, top } = only(await list.look(), 'a')
    const edges = () => Promise.all([SCREEN, `${SCREEN} [data-part="header"]`].map((selector) => box(page, selector)))
    const before = await edges()
    await list.change({ Today: 'n a b', Earlier: 'c', Older: 'd' })
    const half = await list.look(transitionTime(height) / 2)
    expect(only(half, 'n').top).toBe(top)
    expect(Math.abs(only(half, 'a').top - top - height / 2)).toBeLessThanOrEqual(1)
    expect(await edges()).toEqual(before)
    await list.end()
  })

  it('notification-list/motion-reduced: a room opens and closes in one step, and a notification only fades, with the option of the system and with the attribute', async () => {
    for (const [id, reducedMotion] of [['still', 'no-preference'], ['moves', 'reduce']] as const) {
      const page = await client.open({ only: [id], reducedMotion })
      const list = motionOf(page, id)
      const { height, top } = only(await list.look(), 'a')
      await list.change({ Today: 'n b', Earlier: 'c', Older: 'd' })
      const looks = [await list.look(0), await list.look(50), await list.look(100), await list.look(149), await list.look(150)]
      expect(looks.map((rows) => only(rows, 'a').opacity > 0)).toEqual([true, true, false, false, false])
      expect(looks.map((rows) => only(rows, 'n').opacity < 1)).toEqual([true, true, true, true, false])
      // No height and no place changes over the time. The two rooms are fully open.
      for (const rows of looks) {
        expect(rows.slice(0, 3).map((row) => [row.name, row.top - top, row.height, row.shift])).toEqual([['n', 0, height, 0], ['a', height, height, 0], ['b', 2 * height, height, 0]])
      }
      await list.end()
      expect(only(await list.look(), 'b').top).toBe(top + height)
    }
  })

  it('notification-list/motion-reduced and notification-list/arrival-place: only a new notification in the visible part moves the others', async () => {
    const page = await client.open({ only: ['lowStill'] })
    const list = motionOf(page, 'lowStill')
    // With a scroll of 10 px, the place of the first notification is in the visible part. With 200 px, it is above.
    for (const [scroll, names, moved] of [[10, 'n a b c d e f g h', 'abcdefgh'], [200, 'm n a b c d e x f g h', 'fgh']] as const) {
      await page.locator('#lowStill [data-part="scroll"]').evaluate((el, top) => (el.scrollTop = top), scroll)
      await frames(page)
      const start = await list.look()
      expect(await list.change({ Today: names })).toBe(1)
      await frames(page)
      expect(places(await list.look(0))).toMatchObject(Object.fromEntries(start.map(({ name, top, height }) => [name, top + (moved.includes(name) ? height : 0)])))
      await list.end()
    }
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
