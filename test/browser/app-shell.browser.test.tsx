// @vitest-environment node
// The browser test of the App shell in a real Chrome, with the component live: the container at each width, the focus and
// the scroll with the bars, the content, the safe areas, and the direction. Each test name starts with the id of a clause of
// ir/contracts/app-shell.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

/** The changes of the sample. A test gives them as data, also after the first render. */
interface Options {
  detail?: boolean
  collapsed?: boolean
  width?: 'contained' | 'full'
  labels?: Record<string, string>
  count?: number
  content?: 'rows' | 'head' | 'tools' | 'title'
  /** null: the shell has no app bar in this layout. */
  header?: null
  phoneHeader?: null
  /** The labels of a second shell: during a transition between two screens, the document has two of them. */
  second?: Record<string, string>
  /** The shell is in a frame with a window of its own. */
  frame?: boolean
}
declare global {
  interface Window {
    show: (options: Options) => void
  }
}

const sample = `
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell, AppShellPageHead, AppShellToggle } from '@monorithm/react/components/app-shell'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Popover } from '@monorithm/react/components/popover'
import { IconBox, IconSearch } from '@monorithm/react/icons'

const icon = <IconBox />
const search = <IconButton label="Search" icon={<IconSearch />} />
const share = <Popover trigger={<IconButton label="Share" icon={icon} />} title="Share"><button type="button">Copy</button></Popover>
function Notice() {
  const [open, setOpen] = useState(true)
  return open ? <button type="button" onClick={() => setOpen(false)}>Dismiss</button> : null
}
const rows = Array.from({ length: 60 }, (_, i) => (
  <p key={i} id={'row-' + i} style={{ height: 40, margin: 0 }}><a href={'#row-' + i}>Row {i}</a></p>
))
const head = (
  <AppShellPageHead title="Overview" text="The sales of this period." actions={<><button type="button" style={{ width: 100 }}>One</button><button type="button">Two</button></>} />
)
const tools = <AppShellPageHead title="Overview" text="The sales of this period." actions={[1, 2, 3].map((i) => <button key={i} type="button" style={{ width: 150 }}>{i}</button>)} />
const groupsOf = (labels, count) => {
  const at = (value, more) => ({ value, label: labels[value] ?? value, icon, href: '#' + value, ...more })
  return [{ label: 'Sell', destinations: [at('overview'), at('orders'), at('products'), at('payouts', { tabBar: false })] }, { label: 'Page', destinations: [at('news'), at('me', { count })] }]
}
function Frame({ children }) {
  const [body, setBody] = useState(null)
  const open = (frame) => {
    if (!frame || body) return
    frame.contentDocument.head.append(...[...document.querySelectorAll('style')].map((style) => style.cloneNode(true)))
    setBody(frame.contentDocument.body)
  }
  return <iframe title="Frame" ref={open} style={{ width: 1280, height: 600 }}>{body && createPortal(children, body)}</iframe>
}
function Sample() {
  const [{ labels: own = {}, second, frame, count, content = 'rows', ...props }, show] = useState({})
  window.show = (next) => flushSync(() => show(next))
  const shell = (labels) => (
    <AppShell
      label="Main"
      current="overview"
      groups={groupsOf(labels, count)}
      header={
        <AppBar start={<AppShellToggle />} end={<><input aria-label="Filter" style={{ width: 120 }} />{search}{share}<Notice /></>}>
          <Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Overview' }]} />
        </AppBar>
      }
      phoneHeader={<AppBar variant="primary" title="Overview" end={<>{search}{share}</>} />}
      {...props}
    >
      {{ head, tools, rows, title: <AppShellPageHead title="Overview" /> }[content]}
    </AppShell>
  )
  if (frame) return <Frame>{shell(own)}</Frame>
  return <>{shell(own)}{second ? shell(second) : null}</>
}
const cells = { root: <Sample /> }
`
let client: Client
beforeAll(async () => {
  client = await openClient({ root: '' }, sample, '<style>body{margin:0}</style>')
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

/**
 * Opens a window with the sample. In right-to-left, the browser has the digits of an Arabic locale. The shell has no locale
 * here, thus its digits must not change: a server gives the same HTML to each browser.
 */
async function shell(width: number, options: Options = {}, { height = 700, dir = 'ltr', density = 'pointer' } = {}): Promise<Page> {
  const browser = { width, height, reducedMotion: 'reduce' as const, locale: dir === 'rtl' ? 'ar-EG' : 'en-US' }
  const page = await client.open(browser)
  await page.evaluate(([next, d, size]) => {
    document.documentElement.dir = d
    document.documentElement.dataset.density = size
    window.show(next)
  }, [options, dir, density] as const)
  return page
}
const part = (name: string) => `[data-part="${name}"]`
const visible = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('nav[data-mono]:not([data-mono="breadcrumb"])')].filter((el) => el.checkVisibility()).map((el) => el.dataset.mono))
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const scrolled = (page: Page) => page.evaluate(() => scrollY)
/** The part of the shell with the focus, and the name of the control. */
const focused = (page: Pick<Page, 'evaluate'>) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    return [el.closest<HTMLElement>('[data-mono="app-shell"] > [data-part], [data-part="sidebar"], [data-part="rail"], main')?.dataset.part, el.dataset.value ?? el.getAttribute('aria-label') ?? el.innerText.slice(0, 8)]
  })
/** The space between the element with the focus, with its ring of 4 px, and the bars that show. A negative value is covered. */
const free = (page: Page) =>
  page.evaluate(() => {
    const edge = (names: string[]) => names.map((name) => document.querySelector<HTMLElement>(`[data-part="${name}"]`)).find((el) => el?.checkVisibility())?.getBoundingClientRect()
    const own = document.activeElement!.getBoundingClientRect()
    return Math.round(Math.min(own.top - 4 - (edge(['header', 'phone-header'])?.bottom ?? 0), (edge(['tab-bar'])?.top ?? innerHeight) - own.bottom - 4))
  })

describe.concurrent('App shell in Chrome', () => {
  it('app-shell/layouts: the sidebar from 1024 px, the rail from 768 px or after a collapse, and the tab bar below it', async () => {
    const page = await shell(1280)
    for (const [width, id] of [[1280, 'sidebar'], [1024, 'sidebar'], [1023, 'navigation-rail'], [768, 'navigation-rail'], [767, 'tab-bar'], [320, 'tab-bar']] as const) {
      await page.setViewportSize({ width, height: 700 })
      expect([width, await visible(page)]).toEqual([width, [id]])
      // app-shell/role: one banner, one main region, and one navigation landmark at each width.
      expect([await page.getByRole('banner').count(), await page.getByRole('main').count(), await page.getByRole('navigation', { name: 'Main' }).count()]).toEqual([1, 1, 1])
    }
    // app-shell/detail
    await page.evaluate(() => window.show({ detail: true }))
    expect(await visible(page)).toEqual([])
    await page.setViewportSize({ width: 900, height: 700 })
    expect(await visible(page)).toEqual(['navigation-rail'])
    // app-shell/collapse: below 1024 px, no toggle and no line shows.
    expect([await page.getByRole('button', { name: 'Sidebar' }).count(), await page.locator(`${part('start')} ${part('separator')}`).isVisible()]).toEqual([0, false])
    await page.setViewportSize({ width: 1280, height: 700 })
    await page.evaluate(() => window.show({}))
    await page.getByRole('button', { name: 'Sidebar' }).click()
    expect([await visible(page), await page.getByRole('button', { name: 'Sidebar' }).getAttribute('aria-expanded')]).toEqual([['navigation-rail'], 'false'])
  })

  it('app-shell/keep: a change of the width keeps the scroll position and the current destination', async () => {
    const page = await shell(1280)
    await page.evaluate(() => scrollTo(0, 300))
    for (const width of [900, 700]) {
      await page.setViewportSize({ width, height: 700 })
      expect([await scrolled(page), await page.locator('[aria-current="page"][href="#overview"]:visible').count()]).toEqual([300, 1])
    }
  })

  it('app-shell/focus-stays: the focus goes to the same destination of the bar that shows, or to the content', async ({ expect }) => {
    const page = await shell(1280)
    await page.evaluate(() => scrollTo(0, 300))
    const at = (bar: string, value: string) => page.locator(`${part(bar)} [data-value="${value}"]`).evaluate((el: HTMLElement) => el.focus({ preventScroll: true }))
    const resize = async (width: number, expected: string[]) => {
      await page.setViewportSize({ width, height: 700 })
      await expect.poll(() => focused(page)).toEqual(expected)
    }
    await at('sidebar', 'products')
    for (const [width, bar] of [[900, 'rail'], [700, 'tab-bar'], [900, 'rail'], [1280, 'sidebar'], [700, 'tab-bar'], [1280, 'sidebar']] as const) await resize(width, [bar, 'products'])
    await page.evaluate(() => window.show({ collapsed: true }))
    expect(await focused(page)).toEqual(['rail', 'products'])
    // The tab bar does not have this destination: the current one gets the focus.
    await at('rail', 'payouts')
    await resize(700, ['tab-bar', 'overview'])
    // A control of the app bar: the first control of the app bar that shows.
    await page.locator(`${part('phone-header')} [aria-label="Search"]`).evaluate((el: HTMLElement) => el.focus({ preventScroll: true }))
    await resize(900, ['header', 'Sales'])
    await resize(700, ['phone-header', 'Search'])
    await at('tab-bar', 'me')
    await page.evaluate(() => window.show({ detail: true }))
    expect((await focused(page))[0]).toBe('content')
    expect(await scrolled(page)).toBe(300)
    // An overlay is open during the change. Then its control does not show, and it cannot take the focus back.
    for (const [from, to, bar] of [[900, 700, 'phone-header'], [700, 900, 'header']] as const) {
      await page.evaluate(() => window.show({}))
      await page.setViewportSize({ width: from, height: 700 })
      await page.getByRole('button', { name: 'Share' }).focus()
      await page.keyboard.press('Enter')
      await expect.poll(async () => (await focused(page))[0]).toBe(undefined)
      await page.setViewportSize({ width: to, height: 700 })
      await page.keyboard.press('Escape')
      await expect.poll(async () => (await focused(page))[0]).toBe(bar)
    }
    // A print has the layout of its paper for a moment. This paper has the phone layout.
    await page.getByRole('textbox', { name: 'Filter' }).focus()
    await page.pdf({ width: '600px', height: '800px' })
    expect(await focused(page)).toEqual(['header', 'Filter'])
    // In a frame, the width of the frame sets the layout.
    await page.evaluate(() => window.show({ frame: true }))
    const frame = page.frames()[1]!
    await frame.locator(`${part('sidebar')} [data-value="orders"]`).focus()
    for (const [width, bar] of [[900, 'rail'], [600, 'tab-bar']] as const) {
      await page.locator('iframe').evaluate((el, next) => Object.assign(el.style, { width: `${next}px` }), width)
      await expect.poll(() => focused(frame)).toEqual([bar, 'orders'])
    }
    await page.evaluate(() => window.show({}))
    await page.setViewportSize({ width: 700, height: 700 })
    // A press on an empty place removes the focus. The next change of the layout does not bring it back.
    await page.evaluate(() => window.show({}))
    await at('tab-bar', 'me')
    await page.mouse.click(600, 300)
    await page.setViewportSize({ width: 900, height: 700 })
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
  })

  it('app-shell/sticky: during a scroll, the bars stay at the edges of the window, above the content', async () => {
    const page = await shell(1280)
    // A bar of the content can have a layer of its own.
    await page.addStyleTag({ content: '#row-9{position:relative;z-index:10}' })
    await page.locator('#row-9').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top - 10))
    expect((await box(page, part('header'))).y).toBe(0)
    expect(await page.evaluate(() => document.elementFromPoint(600, 20)?.closest('[data-part]')?.closest('[data-part="header"]') !== null)).toBe(true)
    const side = await box(page, part('sidebar'))
    expect([side.y, side.height]).toEqual([56, 644])
    await page.setViewportSize({ width: 360, height: 700 })
    await page.evaluate(() => scrollTo(0, 400))
    expect((await box(page, part('phone-header'))).y).toBe(0)
    const tabs = await box(page, part('tab-bar'))
    expect(tabs.y + tabs.height).toBe(700)
    await page.locator('#row-9').evaluate((el) => scrollTo(0, scrollY + el.getBoundingClientRect().top - innerHeight + 30))
    expect(await page.evaluate(() => document.elementFromPoint(180, innerHeight - 20)?.closest('[data-part="tab-bar"]') !== null)).toBe(true)
  })

  it('app-shell/focus-hidden: the bars do not cover an element of the content that gets the focus, also with a label on two lines', async ({ expect }) => {
    const page = await shell(360, {}, { height: 560, density: 'touch' })
    const long: Record<string, string> = { news: 'Benachrichtigungen lesen', me: 'Mein Konto und Einstellungen' }
    for (const labels of [{}, long]) {
      await page.evaluate((next) => window.show({ labels: next }), labels)
      const { height } = await box(page, part('tab-bar'))
      expect(labels === long ? height > 70 : height === 56).toBe(true)
      await page.locator('#row-0 a').focus()
      const spaces: number[] = []
      for (const key of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i < 30; i++) {
          await page.keyboard.press(key)
          spaces.push(await free(page))
        }
      }
      expect(Math.min(...spaces)).toBeGreaterThanOrEqual(0)
    }
    // The document knows the height of the tab bar that shows. With two shells, it is the larger one. With no tab bar, it has none.
    const known = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-shell-tab-bar'))
    const { height } = await box(page, part('tab-bar'))
    for (const [options, expected] of [[{ detail: true }, ''], [{ labels: long }, `${height}px`], [{}, '56px'], [{ second: long }, `${height}px`], [{}, '56px']] as const) {
      await page.evaluate((next) => window.show(next), options)
      await expect.poll(known).toBe(expected)
    }
  })

  it('app-shell/scroll-stays: the focus in a bar and a text in a bar do not scroll the page', async ({ expect }) => {
    for (const width of [1280, 900, 360]) {
      const page = await shell(width)
      await page.evaluate(() => {
        scrollTo(0, 1000)
        document.querySelector<HTMLElement>('[data-part="skip"]')!.focus({ preventScroll: true })
      })
      const stops: (string | number | undefined)[][] = []
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab')
        const [name] = await focused(page)
        if (name === 'content') break
        stops.push([name, await scrolled(page)])
      }
      expect(stops.length).toBeGreaterThan(width === 360 ? 0 : 6)
      expect(stops.filter(([, y]) => y !== 1000)).toEqual([])
      if (width === 360) {
        await page.locator(`${part('tab-bar')} [data-value="me"]`).evaluate((el: HTMLElement) => {
          scrollTo(0, 1000)
          el.focus({ preventScroll: true })
        })
        for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+Tab')
        expect([await focused(page), await scrolled(page)]).toEqual([['tab-bar', 'overview'], 1000])
        continue
      }
      await page.getByRole('textbox', { name: 'Filter' }).evaluate((el: HTMLElement) => {
        scrollTo(0, 1000)
        el.focus({ preventScroll: true })
      })
      await page.keyboard.type('text')
      expect(await scrolled(page)).toBe(1000)
      // With the focus in a bar, the app still shows a place of the content below the app bar, also a heading with no id.
      const places = await page.evaluate(() => {
        const [heading, list] = [document.createElement('h2'), document.createElement('div')]
        document.getElementById('row-30')?.before(heading, list)
        // The field controls a list that scrolls by itself. An option that is in view does not move it.
        list.style.cssText = 'height:120px;overflow:auto'
        list.innerHTML = Array.from({ length: 20 }, (_, i) => `<div role="option" id="option-${i}" style="height:40px"></div>`).join('')
        list.scrollTop = 200
        document.getElementById('option-5')?.scrollIntoView({ block: 'nearest' })
        const top = (el: Element | null) => {
          el?.scrollIntoView()
          return Math.round(el?.getBoundingClientRect().top ?? 0)
        }
        return [list.scrollTop, top(heading), top(document.getElementById('row-20')), document.activeElement?.getAttribute('aria-label')]
      })
      expect([width, places]).toEqual([width, [200, 60, 60, 'Filter']])
      // The browser goes to the place of an address, and the focus leaves the bar.
      await page.evaluate(() => {
        location.hash = '#row-40'
      })
      await expect.poll(async () => (await box(page, '#row-40')).y).toBe(60)
    }
  })

  it('app-shell/skip: the link shows only when it has the focus, and a press on an empty place does not go to the start of the content', async () => {
    const page = await shell(1280)
    expect((await box(page, part('skip'))).width).toBe(1)
    await page.keyboard.press('Tab')
    const link = await box(page, part('skip'))
    expect([link.x, link.y, link.width > 80]).toEqual([8, 8, true])
    expect(await page.evaluate(() => document.elementFromPoint(20, 20)?.getAttribute('data-part'))).toBe('skip')
    await page.keyboard.press('Enter')
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('MAIN')
    await page.keyboard.press('Tab')
    expect(await focused(page)).toEqual(['content', 'Row 0'])
    /** Presses an empty place in row 30, then the Tab key. */
    const press = async (between = async () => {}) => {
      await page.evaluate(() => scrollTo(0, 950))
      const row = await box(page, '#row-30')
      await page.mouse.click(row.x + row.width - 20, row.y + 10)
      await between()
      await page.keyboard.press('Tab')
      return [await focused(page), await scrolled(page)]
    }
    expect(await press()).toEqual([['content', 'Row 30'], 950])
    // The content has the focus from the link, or from a control of the app bar that removes itself.
    await page.locator(part('skip')).focus()
    await page.keyboard.press('Enter')
    expect(await press()).toEqual([['content', 'Row 30'], 950])
    await page.getByRole('button', { name: 'Dismiss' }).focus()
    await page.keyboard.press('Enter')
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('MAIN')
    // A later change of the shell does not move the focus again.
    expect(await press(() => page.evaluate(() => window.show({ count: 3 })))).toEqual([['content', 'Row 30'], 950])
  })

  it('app-shell/content: 1200 px or less at the center; the margin comes from the width, not from the density; the full width has no margin', async () => {
    const page = await shell(1800)
    const row = await box(page, '#row-0')
    expect([row.x, row.width]).toEqual([240 + (1560 - 1200) / 2 + 40, 1120])
    const last = await box(page, '#row-59')
    const main = await box(page, 'main')
    expect([row.y - main.y, main.y + main.height - (last.y + last.height)]).toEqual([28, 48])
    for (const density of ['pointer', 'touch']) {
      await page.evaluate((size) => Object.assign(document.documentElement.dataset, { density: size }), density)
      for (const [width, start, margin] of [[360, 0, 16], [767, 0, 16], [768, 72, 24], [1023, 72, 24], [1024, 240, 40]] as const) {
        await page.setViewportSize({ width, height: 700 })
        const [first, area] = [await box(page, '#row-0'), await box(page, 'main')]
        expect([density, width, first.x, first.y - area.y]).toEqual([density, width, start + margin, width < 768 ? 16 : 28])
      }
    }
    // With one app bar for each width, the space above the content is the same in each width.
    await page.setViewportSize({ width: 360, height: 700 })
    await page.evaluate(() => window.show({ phoneHeader: null }))
    expect((await box(page, '#row-0')).y - (await box(page, 'main')).y).toBe(28)
    await page.evaluate(() => window.show({ width: 'full' }))
    expect((await box(page, '#row-0')).x).toBe(0)
  })

  it('app-shell/page-head: the actions are at the end side, and below 768 px they are below the text; a line of 1 px is below the head', async () => {
    for (const [width, dir] of [[1280, 'ltr'], [1280, 'rtl'], [390, 'ltr'], [320, 'rtl']] as const) {
      // With no app bar in the phone layout, the head shows its title there too.
      const page = await shell(width, { content: 'head', ...(width < 768 ? { header: null, phoneHeader: null } : {}) }, { dir })
      const root = await box(page, part('page-head'))
      const [title, text, actions] = [await box(page, `${part('page-head')} h1`), await box(page, `${part('page-head')} p`), await box(page, part('page-actions'))]
      expect([width, text.y - (title.y + title.height)]).toEqual([width, 8])
      const [one, two] = [await box(page, `${part('page-actions')} button:nth-child(1)`), await box(page, `${part('page-actions')} button:nth-child(2)`)]
      expect(dir === 'ltr' ? two.x - (one.x + one.width) : one.x - (two.x + two.width)).toBe(12)
      const last = width < 768 ? actions : text
      expect([width, root.y + root.height - (last.y + last.height)]).toEqual([width, 21])
      expect([await style(page, part('page-head'), 'border-bottom-width'), await style(page, part('page-head'), 'border-bottom-color')]).toEqual(['1px', 'rgb(37, 37, 37)'])
      if (width < 768) expect([actions.y - (text.y + text.height), await sideways(page)]).toEqual([16, 0])
      else expect([actions.y, dir === 'ltr' ? root.x + root.width - (actions.x + actions.width) : actions.x - root.x]).toEqual([root.y, 0])
    }
    // Each layout has one main heading. In the phone layout, the app bar has it, and the text and the actions stay in the head.
    for (const [width, place] of [[1280, 'page-head'], [900, 'page-head'], [390, 'phone-header']] as const) {
      const page = await shell(width, { content: 'head' })
      const shows = (selector: string) => page.locator(selector).evaluateAll((all) => all.filter((el) => el.checkVisibility()).map((el) => el.closest<HTMLElement>('[data-part=page-head], [data-part=phone-header]')?.dataset.part))
      expect([width, await shows('h1'), (await shows(`${part('page-head')} :is(p, button)`)).length]).toEqual([width, [place], 3])
      // A head with only a title goes away with it.
      await page.evaluate(() => window.show({ content: 'title' }))
      expect([width, await shows('h1'), (await shows(part('page-head'))).length]).toEqual([width, [place], width < 768 ? 0 : 1])
    }
    // Wide actions leave less than one third of the width for the title. Then they are below the text.
    const page = await shell(768, { content: 'tools' })
    const parts = async () => {
      const [text, actions] = [await box(page, `${part('page-head')} p`), await box(page, part('page-actions'))]
      return [actions.x - text.x, actions.y - (text.y + text.height), await sideways(page)]
    }
    expect(await parts()).toEqual([0, 16, 0])
    await page.setViewportSize({ width: 1280, height: 700 })
    expect((await parts())[1]).toBeLessThan(0)
  })

  it('app-shell/narrow: at 320 px and at each breakpoint, the screen does not scroll sideways, also with a large count', async () => {
    for (const dir of ['ltr', 'rtl']) {
      const page = await shell(320, { count: 1200 }, { dir, density: 'touch' })
      for (const width of [320, 360, 390, 767, 768, 1024]) {
        await page.setViewportSize({ width, height: 700 })
        expect([dir, width, await sideways(page)]).toEqual([dir, width, 0])
        const count = await page.locator('[data-value="me"] [data-part="count"]:visible').last().evaluate((el) => [el.textContent, el.getBoundingClientRect().left >= 0, el.getBoundingClientRect().right <= innerWidth])
        expect([dir, width, count]).toEqual([dir, width, ['99+', true, true]])
      }
    }
  })

  it('app-shell/direction: in right-to-left, the navigation is at the right', async () => {
    const page = await shell(1280, {}, { dir: 'rtl' })
    expect((await box(page, part('sidebar'))).x).toBe(1280 - 240)
    await page.setViewportSize({ width: 900, height: 700 })
    expect([(await box(page, part('rail'))).x, await sideways(page)]).toEqual([900 - 72, 0])
  })

  it('app-shell/safe-area: the bars, the skip link, and the content stay out of the safe areas of the device', async ({ expect }) => {
    const insets = { top: 30, left: 47, right: 47, bottom: 21 }
    for (const [width, height] of [[1100, 390], [844, 390], [390, 700]] as const) {
      const page = await shell(width, {}, { height, density: 'touch' })
      const device = await page.context().newCDPSession(page)
      await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { ...insets, topMax: 30, leftMax: 47, rightMax: 47, bottomMax: 21 } })
      await expect.poll(async () => (await box(page, '#row-0')).x).toBeGreaterThanOrEqual(47)
      await page.locator(part('skip')).focus()
      const skip = await box(page, part('skip'))
      expect([width, skip.x, skip.y]).toEqual([width, 47 + 8, 30 + 8])
      const last = page.locator('[data-value="me"]:visible')
      await last.focus()
      const link = await last.evaluate((el) => el.querySelector('[data-part="label"]')!.getBoundingClientRect().toJSON())
      expect([width, link.bottom <= height - 21, link.left >= 47, link.right <= width - 47]).toEqual([width, true, true, true])
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      const row = await box(page, '#row-59')
      expect(row.y + row.height).toBeLessThanOrEqual(height - 21)
      // The full space has no padding of its own: on a detail screen, only the safe area is below the last row.
      await page.evaluate(() => {
        window.show({ width: 'full', detail: true })
        scrollTo(0, document.documentElement.scrollHeight)
      })
      const end = await box(page, '#row-59')
      expect([width, end.y + end.height]).toEqual([width, height - 21])
      if (width >= 768) {
        // The last destination, at the end of the scroll of the sidebar or of the rail.
        const bar = page.locator('nav[data-mono]:not([data-mono="breadcrumb"]):visible')
        await bar.evaluate((el) => el.scrollTo(0, el.scrollHeight))
        expect(await bar.evaluate((el) => [...el.querySelectorAll('a')].at(-1)!.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height - 21)
      }
      // With no app bar in this layout, the shell itself stays below the top safe area.
      await page.evaluate(() => scrollTo(0, 0))
      for (const props of [{ header: null }, { header: null, phoneHeader: null }] as const) {
        await page.evaluate((next) => window.show({ width: 'full', ...next }), props)
        const phone = width < 768 && props.phoneHeader !== null ? await box(page, part('phone-header')) : undefined
        expect([width, props, (await box(page, '#row-0')).y]).toEqual([width, props, phone?.height ?? 30])
        if (width >= 768) expect((await box(page, `${part('sidebar')}:visible, ${part('rail')}:visible`)).y).toBe(30)
      }
    }
  })
})
