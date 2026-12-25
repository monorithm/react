// @vitest-environment node
// The browser test of the App bar in a real Chrome: the heights, the title, the targets, the direction, and the themes.
// Each test name starts with the id of a clause of ir/contracts/app-bar.json.
import type { Browser, Page } from 'playwright-core'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AppBar } from '@monorithm/react/components/app-bar'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IconMore, IconSearch, IconSidebar } from '@monorithm/react/icons'
import { box, openPage, style } from './harness'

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

  it('app-bar/long-title: a long title ends with an ellipsis and does not cover an action', async () => {
    const title = await box(page, part('long', 'title'))
    const back = await box(page, part('long', 'back'))
    const end = await box(page, part('long', 'end'))
    expect(await page.locator(part('long', 'title')).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    expect(await style(page, part('long', 'title'), 'text-overflow')).toBe('ellipsis')
    expect(title.x).toBeGreaterThanOrEqual(back.x + 44)
    expect(title.x + title.width).toBeLessThanOrEqual(end.x)
    expect(await page.locator('#long').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('app-bar/direction: in right-to-left, the start is at the right, and the icon of Back mirrors', async () => {
    expect((await box(page, part('header-rtl', 'start'))).x).toBeGreaterThan((await box(page, part('header-rtl', 'end'))).x)
    expect((await box(page, part('detail-rtl', 'back'))).x).toBeGreaterThan((await box(page, part('detail-rtl', 'title'))).x)
    expect(await style(page, `${part('detail-rtl', 'back')} svg`, 'scale')).toBe('-1 1')
  })
})
