// @vitest-environment node
// The browser test of the Sidebar in a real Chrome, with the component live. It examines the sizes, the states, the focus ring,
// the scroll, the direction, the themes, and the forced colors. Each test name starts with the id of a clause of
// ir/contracts/sidebar.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { misfits } from './fits'
import { box, style } from './harness'
import { expectOwnScroll, forceColors, styles } from './navigation'
import { dividedWords, withLargeText } from './text'

const sample = `
import { Sidebar } from '@monorithm/react/components/sidebar'
import { Heading, Text } from '@monorithm/react/components/text'
import { TextField } from '@monorithm/react/components/text-field'
import { IconBox } from '@monorithm/react/icons'

const icon = <IconBox />
const at = (label = 'Sell', current = 'overview') => (
  <>
    <Sidebar
      label="Main"
      current={current}
      groups={[
        {
          label,
          destinations: [
            { value: 'overview', label: 'Overview', icon, href: '#a' },
            { value: 'orders', label: 'Orders', icon, href: '#b', count: 12 },
            { value: 'long', label: 'A destination with a very long name', icon, href: '#c', dot: 'New items' },
            { value: 'off', label: 'Off', icon, disabled: true, disabledReason: 'Verify your account first' },
          ],
        },
      ]}
    />
    <div className="content" style={{ flex: 1 }} />
  </>
)
const words = (
  <Sidebar label="Main" current="news" groups={[{ destinations: [{ value: 'news', label: 'Notifications', icon, href: '#a', count: 12 }, { value: 'settings', label: 'Preferences and rules', icon, href: '#b' }] }]} />
)
const large = (
  <Sidebar
    label="Main"
    current="long"
    groups={[{ label: 'Sell', destinations: [{ value: 'long', label: 'A destination with a very long name', icon, href: '#a', count: 1200 }] }]}
    footer={<><Text lang="ar">\u0627\u0644\u0637\u0644\u0628\u0627\u062a</Text><div data-density="touch"><Text variant="small">Help</Text><Heading level={2} variant="title-2">News</Heading></div><span className="plain">Version 2</span></>}
  />
)
const note = <Sidebar label="Main" current="a" groups={[{ destinations: [{ value: 'a', label: 'Orders', icon, href: '#a' }] }]} footer={<><TextField label="Search" type="search" hint="Ctrl K" /><p className="note">Version 2 of the shop, for the team</p><p className="small-note" style={{ fontSize: 12 }}>Version 2</p></>} />
const cells = { note, 'own-multiple': <div style={{ lineHeight: 1.5 }}>{note}</div>, 'own-length': <div style={{ lineHeight: '20px' }}>{note}</div>, words, 'words-touch': words, pointer: at(), touch: at(), rtl: at(), light: at(), dark: at(), news: at('Sell', 'long'), off: at('Sell', 'off'), orders: at('Sell', 'orders'), low: at(), large: large, long: at('Donaudampfschifffahrtsgesellschaftskapitaen Donaudampfschifffahrtsgesellschaft') }
`
const attrs = (more: string, height = 400) => `${more} style="display:flex;height:${height}px;width:600px"`
let client: Client
let page: Page
beforeAll(async () => {
  client = await openClient(
    {
      pointer: attrs('data-density="pointer"'),
      touch: attrs('data-density="touch"'),
      rtl: attrs('data-density="pointer" dir="rtl"'),
      light: attrs('data-theme="light"'),
      dark: attrs('data-theme="dark"'),
      // The current destination has a dot or a count, or it is disabled.
      news: attrs(''),
      off: attrs(''),
      orders: attrs(''),
      low: attrs('data-density="touch"', 150),
      long: attrs('data-density="pointer"'),
      words: attrs('data-density="pointer"', 200),
      large: attrs('data-density="pointer"', 300),
      note: attrs('data-density="pointer" class="text-mono-body"', 300),
      // The app has a line height of its own between the page and the sidebar: a multiple of each text, or a length.
      'own-multiple': attrs('data-density="pointer" class="text-mono-body"', 300),
      'own-length': attrs('data-density="pointer" class="text-mono-body"', 300),
      'words-touch': attrs('data-density="touch"', 200),
    },
    sample,
  )
  page = await client.open()
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

const bar = (id: string) => `#${id} nav`
const item = (id: string, n: number) => `#${id} li:nth-child(${n}) a`
const inside = (id: string, n: number, name: string) => `${item(id, n)} [data-part="${name}"]`

describe('Sidebar in Chrome', () => {
  // The first test: the first link of the page gets the focus.
  it('sidebar/keyboard: the focus ring shows on the row, inside the edges of the sidebar, also on a disabled destination', async () => {
    const [b, a] = [await box(page, bar('pointer')), await box(page, item('pointer', 1))]
    expect(a.x - b.x).toBeGreaterThanOrEqual(4)
    expect(b.x + b.width - 1 - (a.x + a.width)).toBeGreaterThanOrEqual(4)
    for (const n of [1, 2, 3, 4]) {
      await page.keyboard.press('Tab')
      const row = item('pointer', n)
      expect([n, ...(await styles(page, [row, 'outline-width'], [row, 'outline-color'], [row, 'opacity']))]).toEqual([n, '2px', 'rgb(92, 163, 255)', '1'])
    }
    // sidebar/disabled: the content has the disabled opacity, not the ring.
    expect(await styles(page, [inside('pointer', 4, 'icon'), 'opacity'], [inside('pointer', 4, 'label'), 'opacity'])).toEqual(['0.4', '0.4'])
  })

  it('sidebar/bar: 240 px wide on the background fill, with a line of 1 px at the end side', async () => {
    expect((await box(page, bar('pointer'))).width).toBe(240)
    expect(await style(page, bar('dark'), 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await style(page, bar('light'), 'background-color')).toBe('rgb(250, 250, 250)')
    expect([await style(page, bar('dark'), 'border-right-width'), await style(page, bar('dark'), 'border-left-width')]).toEqual(['1px', '0px'])
    expect(await style(page, bar('dark'), 'border-right-color')).toBe('rgb(37, 37, 37)')
  })

  it('sidebar/group-label: 30 px high, in the caption size and the muted text color', async () => {
    expect((await box(page, '#pointer [data-part="group-label"]')).height).toBe(30)
    expect(await style(page, '#pointer [data-part="group-label"]', 'font-size')).toBe('12px')
    expect(await style(page, '#dark [data-part="group-label"]', 'color')).toBe('rgb(158, 158, 158)')
  })

  it('sidebar/destination: the full width, 36 px high for pointer and 48 px for touch', async () => {
    const a = await box(page, item('pointer', 1))
    expect([a.width, a.height]).toEqual([240 - 32 - 1, 36])
    expect((await box(page, item('touch', 1))).height).toBe(48)
    expect((await box(page, item('pointer', 2))).y - (a.y + a.height)).toBe(4)
  })

  it('sidebar/icon: the icon size of the density, 8 px before the label', async () => {
    const i = await box(page, inside('pointer', 1, 'icon'))
    expect([i.width, (await box(page, inside('pointer', 1, 'label'))).x - (i.x + i.width)]).toEqual([16, 8])
    expect((await box(page, inside('touch', 1, 'icon'))).width).toBe(20)
    for (const n of [1, 2]) expect(await style(page, inside('dark', n, 'icon'), 'color')).toBe(await style(page, inside('dark', n, 'label'), 'color'))
  })

  it('sidebar/label-long: a long label of a destination or of a group wraps, and nothing is cut', async () => {
    // A label on one line, then a label on two lines: the height of the row, and the space above and below the label.
    for (const [id, one, two, space] of [['pointer', 36, 56, 8], ['touch', 48, 70, 13]] as const) {
      for (const [n, height] of [[1, one], [3, two]] as const) {
        const [row, text] = [await box(page, item(id, n)), await box(page, inside(id, n, 'label'))]
        expect([id, n, row.height, text.y - row.y, row.y + row.height - (text.y + text.height)]).toEqual([id, n, height, space, space])
      }
    }
    // The text of a group with one long word.
    for (const id of ['touch', 'long']) expect(await page.locator(bar(id)).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    const group = await box(page, '#long [data-part="group-label"]')
    expect([group.height > 30, await page.locator('#long [data-part="group-label"]').evaluate((el) => el.scrollWidth <= el.clientWidth)]).toEqual([true, true])
    // sidebar/bar: a larger text can make the sidebar wider, thus a long word stays on one line.
    const words = ['words', 'words-touch']
    expect(await Promise.all(words.map(async (id) => (await box(page, bar(id))).width))).toEqual([240, 240])
    await withLargeText(page, async () => {
      // Each browser rounds a part of a pixel in its own way.
      expect(await Promise.all(words.map(async (id) => Math.round((await box(page, bar(id))).width * 10) / 10))).toEqual([240, 249.6])
      for (const id of [...words, 'pointer', 'touch']) expect([id, await dividedWords(page, `${bar(id)} [data-part="label"]`), await misfits(page, bar(id))]).toEqual([id, [], []])
    })
  })

  it('sidebar/text-size: with a text of 200 %, each text of the sidebar stops at 130 %, the content does not, and no label is cut', async () => {
    // Safari gives a size with a small difference, for example 18.200001px.
    const text = async (selector: string) =>
      (await styles(page, [`#large ${selector}`, 'font-size'], [`#large ${selector}`, 'line-height'])).map((size) => Math.round(Number.parseFloat(size) * 100) / 100)
    const all = async () => [
      await text('[data-part="label"]'),
      await text('[data-part="group-label"]'),
      (await text('[data-mono="badge"]'))[0],
      // A part with a language or a density of its own.
      await text('[lang]'),
      await text('[data-density] p'),
      await text('[data-density] h2'),
      (await text('.plain'))[0],
    ]
    expect(await all()).toEqual([[14, 20], [12, 15], 11, [14, 24], [14, 20], [22, 28], 16])
    await withLargeText(page, async () => {
      expect(await all()).toEqual([[18.2, 26], [15.6, 19.5], 14.3, [18.2, 31.2], [18.2, 26], [28.6, 36.4], 20.8])
      expect(await page.locator('#large').evaluate((el) => {
        const text = el.appendChild(document.createElement('p'))
        text.className = 'text-mono-body'
        const size = getComputedStyle(text).fontSize
        text.remove()
        return size
      })).toBe('28px')
      expect(await misfits(page, bar('large'))).toEqual([])
      expect(await page.locator('#large').getByRole('link', { name: 'A destination with a very long name, 1200 new' }).count()).toBe(1)
    })
    // A text that is smaller than the usual size stays smaller.
    await page.evaluate(() => (document.documentElement.style.fontSize = '50%'))
    expect(await text('[data-part="label"]')).toEqual([7, 10])
    await page.evaluate(() => (document.documentElement.style.fontSize = ''))
  })

  it('sidebar/text-size: a text of the app stops at 130 %, and the key name of a field stops too', async () => {
    // The page has the class of the body text, as the README tells.
    const all = async () => (await styles(page, ['#note .note', 'font-size'], ['#note [data-part="hint"]', 'font-size'])).map((size) => Math.round(Number.parseFloat(size) * 100) / 100)
    expect(await all()).toEqual([14, 11])
    await withLargeText(page, async () => expect(await all()).toEqual([18.2, 14.3]))
  })

  it('sidebar/text-size: the sidebar does not change a line height that the app sets', async () => {
    const look = () => styles(page, ['#own-multiple .small-note', 'line-height'], ['#own-length .small-note', 'line-height'])
    const all = [await look()]
    await withLargeText(page, async () => void all.push(await look()))
    expect(all).toEqual([['18px', '20px'], ['18px', '20px']])
  })

  it('sidebar/current: the selected fill, the text color, and the strong weight in each theme', async () => {
    expect(await style(page, item('dark', 1), 'background-color')).toBe('rgb(37, 37, 37)')
    expect(await style(page, item('light', 1), 'background-color')).toBe('rgb(235, 235, 235)')
    expect(await style(page, item('light', 1), 'color')).toBe('rgb(30, 30, 30)')
    expect([await style(page, inside('dark', 1, 'label'), 'font-weight'), await style(page, inside('dark', 2, 'label'), 'font-weight')]).toEqual(['500', '400'])
    // A disabled destination can be the current page. Its content has the disabled opacity.
    const [row, label] = [item('off', 4), inside('off', 4, 'label')]
    expect(await styles(page, [row, 'background-color'], [row, 'color'], [label, 'font-weight'], [label, 'opacity'])).toEqual(['rgb(37, 37, 37)', 'rgb(224, 224, 224)', '500', '0.4'])
  })

  it('sidebar/hover: the hover fill and the text color in 150 ms, and the current destination keeps the selected fill', async () => {
    await page.locator(item('dark', 2)).hover()
    await page.waitForTimeout(200)
    expect(await styles(page, [item('dark', 2), 'background-color'], [item('dark', 2), 'color'])).toEqual(['rgb(30, 30, 30)', 'rgb(224, 224, 224)'])
    expect(await style(page, item('dark', 2), 'transition-duration')).toBe('0.15s')
    await page.locator(item('dark', 1)).hover()
    await page.waitForTimeout(200)
    expect(await style(page, item('dark', 1), 'background-color')).toBe('rgb(37, 37, 37)')
  })

  it('sidebar/count: the count and the dot are at the end side of the row', async () => {
    const a = await box(page, item('pointer', 2))
    const c = await box(page, `${item('pointer', 2)} [data-mono="badge"]`)
    expect(c.x + c.width).toBeCloseTo(a.x + a.width - 10, 0)
    const [row, d] = [await box(page, item('pointer', 3)), await box(page, inside('pointer', 3, 'dot'))]
    expect([d.width, row.x + row.width - (d.x + d.width)]).toEqual([8, 10])
    expect(await style(page, inside('dark', 3, 'dot'), 'background-color')).toBe('rgb(92, 163, 255)')
  })

  it('sidebar/scroll: a list higher than the window scrolls, and the page does not; a list that fits lets the page scroll', async () => {
    await expectOwnScroll(client, bar('low'), bar('pointer'))
  })

  it('sidebar/forced-colors: system colors show the current destination, the dot, and the focus ring', async () => {
    const own = await client.open()
    const system = await forceColors(own)
    /** Each color changes in 150 ms. */
    const shows = (...pairs: Parameters<typeof styles>[1][]) => expect.poll(() => styles(own, ...pairs), { timeout: 10_000 })
    await shows([item('dark', 1), 'background-color'], [inside('dark', 1, 'label'), 'color'], [inside('dark', 3, 'dot'), 'background-color']).toEqual([system.Highlight, system.HighlightText, system.LinkText])
    // On the current destination, the dot and the count have the color of the label. A disabled destination can be the current one.
    await shows([item('news', 3), 'background-color'], [inside('news', 3, 'dot'), 'background-color'], [item('off', 4), 'background-color']).toEqual([system.Highlight, system.HighlightText, system.Highlight])
    const count = `${item('orders', 2)} [data-mono="badge"]`
    await shows([item('orders', 2), 'background-color'], [count, 'background-color'], [count, 'color']).toEqual([system.Highlight, system.HighlightText, system.Highlight])
    expect(await style(own, item('dark', 2), 'background-color')).not.toBe(system.Highlight)
    await own.locator(item('dark', 2)).focus()
    await own.keyboard.press('Shift+Tab')
    expect(await styles(own, [item('dark', 1), 'outline-style'], [item('dark', 1), 'outline-color'])).toEqual(['solid', system.CanvasText])
  })

  it('sidebar/direction: in right-to-left, the sidebar is at the right and the count is at the left', async () => {
    expect((await box(page, bar('rtl'))).x).toBeGreaterThan((await box(page, '#rtl .content')).x)
    expect(await style(page, bar('rtl'), 'border-left-width')).toBe('1px')
    const label = await box(page, inside('rtl', 2, 'label'))
    expect((await box(page, inside('rtl', 2, 'icon'))).x).toBeGreaterThan(label.x)
    expect((await box(page, `${item('rtl', 2)} [data-mono="badge"]`)).x).toBeLessThan(label.x)
  })
})
