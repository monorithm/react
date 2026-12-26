// @vitest-environment node
// The browser test of the App bar in a real Chrome: the heights, the title, the targets, the direction, and the themes.
// Each test name starts with the id of a clause of ir/contracts/app-bar.json.
import type { Browser, Page } from 'playwright-core'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AppBar, AppBarSwitcher } from '@monorithm/react/components/app-bar'
import { Avatar } from '@monorithm/react/components/avatar'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Text } from '@monorithm/react/components/text'
import { TextField } from '@monorithm/react/components/text-field'
import { IconMore, IconSearch, IconSidebar } from '@monorithm/react/icons'
import { misfits } from './fits'
import { box, openPage, style } from './harness'
import { forceColors } from './navigation'
import { startShows, withLargeText } from './text'

let browser: Browser
let page: Page
const search = <IconButton label="Search" icon={<IconSearch />} />
const header = (
  <AppBar start={<IconButton label="Toggle sidebar" icon={<IconSidebar />} />} end={search}>
    <Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Overview' }]} />
  </AppBar>
)
const primary = <AppBar variant="primary" title="Orders" end={search} />
const detail = <AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={() => {}} end={<IconButton label="More" icon={<IconMore />} />} />
const long = <AppBar variant="detail" title={'A long title '.repeat(8)} backLabel="Back" onBack={() => {}} end={<>{search}{search}</>} />
const longPrimary = <AppBar variant="primary" title={'A long title '.repeat(8)} end={search} />
const account = <AppBar variant="account" switcher={<AppBarSwitcher name="Sample shop" />} end={search} />
const longAccount = <AppBar variant="account" switcher={<AppBarSwitcher name={'A long name '.repeat(8)} />} end={<>{search}{search}</>} />
const longBrand = (brand: ReactNode) => (
  <AppBar start={<IconButton label="Toggle sidebar" icon={<IconSidebar />} />} brand={brand} end={<>{search}{search}</>}>
    <Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Overview' }]} />
  </AppBar>
)
const mark = (
  <>
    <Avatar decorative kind="organization" size="xs" name="Sample shop" />
    <Text inline strong lines={1}>
      {'A long name '.repeat(8)}
    </Text>
  </>
)
const plain = <AppBar end={<TextField label="Search" type="search" hint="Ctrl K" />}>Orders <span style={{ fontSize: 12 }}>today</span></AppBar>
const at = (id: string, attrs: string, width: number, node: ReactNode) => `<div id="${id}" ${attrs} style="width:${width}px">${renderToStaticMarkup(node)}</div>`

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      at('header', 'data-density="pointer"', 900, header),
      at('header-rtl', 'data-density="pointer" dir="rtl"', 900, header),
      at('header-light', 'data-density="touch" data-theme="light"', 900, header),
      at('primary', 'data-density="touch"', 360, primary),
      at('detail', 'data-density="touch"', 360, detail),
      at('detail-rtl', 'data-density="touch" dir="rtl"', 360, detail),
      at('long', 'data-density="touch"', 360, long),
      at('long-rtl', 'data-density="touch" dir="rtl"', 360, long),
      at('long-primary-rtl', 'data-density="touch" dir="rtl"', 360, longPrimary),
      at('account', 'data-density="touch"', 360, account),
      at('account-rtl', 'data-density="touch" dir="rtl"', 360, account),
      at('long-account', 'data-density="touch"', 360, longAccount),
      at('long-account-rtl', 'data-density="touch" dir="rtl"', 360, longAccount),
      at('primary-rtl', 'data-density="touch" dir="rtl"', 360, primary),
      at('long-brand', 'data-density="pointer"', 600, longBrand('A long name '.repeat(8))),
      at('long-brand-rtl', 'data-density="touch" dir="rtl"', 600, longBrand('A long name '.repeat(8))),
      at('long-mark', 'data-density="pointer"', 600, longBrand(mark)),
      // The page has the class of the body text, as the README tells.
      at('plain', 'data-density="pointer" class="text-mono-body"', 900, plain),
      at('plain-ja', 'data-density="touch" lang="ja" class="text-mono-body"', 900, plain),
      // The app has a line height of its own between the page and the bar: a multiple of each text, or a length.
      at('own-multiple', 'data-density="pointer" class="text-mono-body"', 900, <div style={{ lineHeight: 1.5 }}>{plain}</div>),
      at('own-length', 'data-density="pointer" class="text-mono-body"', 900, <div style={{ lineHeight: '20px' }}>{plain}</div>),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const bar = (id: string) => `#${id} [data-mono="app-bar"]`
const part = (id: string, name: string) => `#${id} [data-part="${name}"]`
const center = (b: { x: number; width: number }) => b.x + b.width / 2

describe('App bar in Chrome', () => {
  it('app-bar/header: 56 px in each density, on the background fill, with a line of 1 px at the bottom', async () => {
    expect((await box(page, bar('header'))).height).toBe(56)
    expect((await box(page, bar('header-light'))).height).toBe(56)
    expect(await style(page, bar('header'), 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await style(page, bar('header-light'), 'background-color')).toBe('rgb(250, 250, 250)')
    expect(await style(page, bar('header'), 'box-shadow')).toContain('rgb(37, 37, 37) 0px -1px 0px 0px inset')
  })

  it('app-bar/primary: 52 px with no line, and the title-2 size at the start', async () => {
    const b = await box(page, bar('primary'))
    expect(b.height).toBe(52)
    expect(await style(page, bar('primary'), 'box-shadow')).toBe('none')
    expect((await box(page, part('primary', 'title'))).x - b.x).toBe(16)
    expect(await style(page, part('primary', 'title'), 'font-size')).toBe('22px')
    expect(await style(page, part('primary', 'title'), 'font-weight')).toBe('500')
  })

  it('app-bar/detail: 52 px with a line, Back at the start, and the title-3 size at the center', async () => {
    const b = await box(page, bar('detail'))
    expect(b.height).toBe(52)
    expect(await style(page, bar('detail'), 'box-shadow')).toContain('0px -1px 0px 0px inset')
    expect((await box(page, part('detail', 'back'))).x - b.x).toBe(4)
    expect(Math.abs(center(await box(page, part('detail', 'title'))) - center(b))).toBeLessThanOrEqual(2)
    expect(await style(page, part('detail', 'title'), 'font-size')).toBe('17px')
  })

  it('app-bar/target: each action of a phone bar is 44 px with an icon of 24 px', async () => {
    for (const id of ['primary', 'detail']) {
      const button = await box(page, `${part(id, 'end')} button`)
      const icon = await box(page, `${part(id, 'end')} svg`)
      expect([button.width, button.height, icon.width]).toEqual([44, 44, 24])
    }
  })

  it('app-bar/switcher: 52 px with no line, the avatar of 32 px at the margin, the name, then the chevron', async () => {
    const b = await box(page, bar('account'))
    const button = await box(page, part('account', 'switcher'))
    const avatar = await box(page, '#account [data-mono="avatar"]')
    const name = await box(page, part('account', 'switcher-name'))
    const chevron = await box(page, part('account', 'switcher-chevron'))
    expect([b.height, await style(page, bar('account'), 'box-shadow')]).toEqual([52, 'none'])
    expect([button.height, button.x - b.x, avatar.x - b.x, avatar.width]).toEqual([44, 16, 16, 32])
    expect(name.x - (avatar.x + avatar.width)).toBeCloseTo(10, 0)
    expect(chevron.x - (name.x + name.width)).toBeCloseTo(10, 0)
    expect([chevron.width, await style(page, part('account', 'switcher-name'), 'font-size'), await style(page, part('account', 'switcher-name'), 'font-weight')]).toEqual([16, '16px', '500'])
    // The fill of the pressed state goes 6 px out of the button, thus the content has space in it.
    const fill = () => style(page, part('account', 'switcher'), 'background-color', '::before')
    expect([await style(page, part('account', 'switcher'), 'left', '::before'), await fill()]).toEqual(['-6px', 'rgba(0, 0, 0, 0)'])
    await page.locator(part('account', 'switcher')).hover()
    await page.mouse.down()
    await expect.poll(fill, { timeout: 10_000 }).toBe('rgb(46, 46, 46)')
    await page.mouse.up()
    await page.mouse.move(0, 0)
    // With forced colors, the chevron has the system color of the button.
    const { ButtonText } = await forceColors(page)
    expect(await style(page, part('account', 'switcher-chevron'), 'color')).toBe(ButtonText)
    await page.emulateMedia({ forcedColors: 'none' })
  })

  it('app-bar/long-title: a long account name ends with an ellipsis, and the chevron and the actions stay', async () => {
    for (const id of ['long-account', 'long-account-rtl']) {
      expect(await page.locator(part(id, 'switcher-name')).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
      expect(await startShows(page, part(id, 'switcher-name'))).toBe(true)
      expect((await box(page, part(id, 'switcher-chevron'))).width).toBe(16)
      expect(await page.locator(`#${id}`).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
      const [button, end] = [await box(page, part(id, 'switcher')), await box(page, part(id, 'end'))]
      expect(id === 'long-account' ? end.x - (button.x + button.width) : button.x - (end.x + end.width)).toBeGreaterThanOrEqual(0)
    }
    expect((await box(page, part('account-rtl', 'switcher'))).x).toBeGreaterThan((await box(page, part('account-rtl', 'end'))).x)
  })

  it('app-bar/long-title: a long title ends with an ellipsis and does not cover an action', async () => {
    const title = await box(page, part('long', 'title'))
    const back = await box(page, part('long', 'back'))
    const end = await box(page, part('long', 'end'))
    expect(await page.locator(`${part('long', 'title')} bdi`).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    expect(await style(page, `${part('long', 'title')} bdi`, 'text-overflow')).toBe('ellipsis')
    expect(title.x).toBeGreaterThanOrEqual(back.x + 44)
    expect(title.x + title.width).toBeLessThanOrEqual(end.x)
    expect(await page.locator('#long').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('app-bar/long-title: in the header, a long name next to the mark becomes shorter, and the breadcrumb keeps its space', async () => {
    for (const id of ['long-brand', 'long-brand-rtl', 'long-mark']) {
      const row = await box(page, part(id, 'row'))
      const [brand, content, end] = [await box(page, part(id, 'brand')), await box(page, part(id, 'content')), await box(page, part(id, 'end'))]
      expect([id, await page.locator(`#${id}`).evaluate((el) => el.scrollWidth - el.clientWidth), content.width >= (row.width - 24) / 4, end.width >= 64]).toEqual([id, 0, true, true])
      expect(id === 'long-brand-rtl' ? brand.x >= content.x + content.width : brand.x + brand.width <= content.x).toBe(true)
      const name = page.locator(`${part(id, 'brand')} > :last-child`)
      expect([id, await name.evaluate((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight), (await name.boundingBox())!.height < 28]).toEqual([id, true, true])
    }
    expect(await startShows(page, `${part('long-brand-rtl', 'brand')} bdi`)).toBe(true)
  })

  it('app-bar/text-size: with a text of 200 %, each text of the bar stops at 130 %, and the bar keeps its height', async () => {
    // Safari gives a size with a small difference, for example 18.200001px.
    const size = async (selector: string) => Math.round(Number.parseFloat(await style(page, selector, 'font-size')) * 100) / 100
    const all = () => Promise.all([size(part('primary', 'title')), size(part('detail', 'title')), size(part('account', 'switcher-name')), size('#header [data-mono="breadcrumb"] a'), size(`${part('long-brand', 'brand')} bdi`)])
    expect(await all()).toEqual([22, 17, 16, 14, 16])
    await withLargeText(page, async () => {
      expect(await all()).toEqual([28.6, 22.1, 20.8, 18.2, 20.8])
      expect(Number.parseFloat(await style(page, part('primary', 'title'), 'line-height'))).toBeCloseTo(36.4, 2)
      for (const [id, height] of [['header', 56], ['header-light', 56], ['primary', 52], ['detail', 52], ['account', 52]] as const) {
        expect([id, (await box(page, bar(id))).height, await misfits(page, `#${id}`)]).toEqual([id, height, []])
      }
      // app-bar/long-title: assistive technology reads the full title.
      expect(await page.locator('#long').getByRole('heading', { name: 'A long title '.repeat(8).trim(), exact: true }).count()).toBe(1)
    })
  })

  it('app-bar/text-size: a text of the app stops at 130 %, and the key name of a search field stops too', async () => {
    const look = async (id: string) => {
      const all = await Promise.all(['content', 'hint'].map((name) => style(page, part(id, name), 'font-size')))
      return all.map((size) => Math.round(Number.parseFloat(size) * 100) / 100)
    }
    const usual = { plain: [14, 11], 'plain-ja': [16, 11] }
    for (const [id, sizes] of Object.entries(usual)) {
      expect([id, await look(id)]).toEqual([id, sizes])
      for (const [size, growth] of [['115%', 1.15], ['130%', 1.3], ['200%', 1.3], ['400%', 1.3]] as const) {
        await page.evaluate((value) => void (document.documentElement.style.fontSize = value), size)
        const [, hint] = await look(id)
        expect([id, size, await look(id)]).toEqual([id, size, sizes.map((value) => expect.closeTo(value * growth, 1))])
        expect(hint).toBeLessThan(15)
      }
      await page.evaluate(() => void (document.documentElement.style.fontSize = ''))
    }
  })

  it('app-bar/text-size: the bar does not change a line height that the app sets', async () => {
    const look = () => Promise.all(['own-multiple', 'own-length'].map((id) => style(page, `${part(id, 'content')} span`, 'line-height')))
    const all = [await look()]
    await withLargeText(page, async () => void all.push(await look()))
    expect(all).toEqual([['18px', '20px'], ['18px', '20px']])
  })

  it('app-bar/forced-colors: the line next to the control of the sidebar has the color of the system', async () => {
    const { CanvasText } = await forceColors(page)
    expect(await style(page, part('header', 'separator'), 'background-color')).toBe(CanvasText)
    await page.emulateMedia({ forcedColors: 'none' })
  })

  it('app-bar/direction: in right-to-left, the start is at the right, and the icon of Back mirrors', async () => {
    expect((await box(page, part('header-rtl', 'start'))).x).toBeGreaterThan((await box(page, part('header-rtl', 'end'))).x)
    expect((await box(page, part('detail-rtl', 'back'))).x).toBeGreaterThan((await box(page, part('detail-rtl', 'title'))).x)
    expect(await style(page, `${part('detail-rtl', 'back')} svg`, 'scale')).toBe('-1 1')
    // A title keeps the direction of its script: the ellipsis does not take the start of a left-to-right title.
    expect([await startShows(page, part('long-rtl', 'title')), await startShows(page, part('long-primary-rtl', 'title'))]).toEqual([true, true])
    // A short title stays at the start of the bar, which is the right side.
    const [bar1, title] = [await box(page, bar('primary-rtl')), await box(page, `${part('primary-rtl', 'title')} bdi`)]
    expect(bar1.x + bar1.width - (title.x + title.width)).toBeCloseTo(16, 0)
  })
})
