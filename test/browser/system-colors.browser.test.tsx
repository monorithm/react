// @vitest-environment node
// The colors of the system in a real Chrome. With forced colors (the contrast themes of Windows), the browser removes each
// shadow and each fill of the author. Thus the edges and the states need the colors of the system. With more contrast
// (prefers-contrast: more), the text and the lines get the colors for more contrast. The page renders the components with
// React, because a popup is in a portal. Each test name starts with the id of a clause of the contracts.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { style } from './harness'
import { forceColors } from './navigation'

let client: Client

const code = `
import { AvatarGroup } from '@monorithm/react/components/avatar'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Dialog } from '@monorithm/react/components/dialog'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Menu } from '@monorithm/react/components/menu'
import { ProgressBar, Skeleton, SkeletonShape } from '@monorithm/react/components/progress'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Select } from '@monorithm/react/components/select'
import { Switch } from '@monorithm/react/components/switch'
import { TabBar } from '@monorithm/react/components/tab-bar'
import { ToastProvider } from '@monorithm/react/components/toast'
import { IconVerifiedFilled } from '@monorithm/react/icons'

const options = [{ value: 'a', label: 'First' }, { value: 'b', label: 'Second' }]
const cells = {
  switches: <><Switch label="Off" /><Switch label="On" defaultChecked /></>,
  radios: <RadioGroup label="Plan" defaultValue="a"><Radio value="a" label="First" /><Radio value="b" label="Second" /></RadioGroup>,
  tabs: <TabBar label="Main" current="home" onSelect={() => {}} destinations={[
    { value: 'home', label: 'Home', icon: <svg />, href: '#home', count: 4 },
    { value: 'news', label: 'News', icon: <svg />, href: '#news', count: 12 },
    { value: 'me', label: 'Me', icon: <svg />, href: '#me', dot: 'New items' },
  ]} />,
  group: <AvatarGroup items={[{ name: 'Sam Lee' }, { name: 'Alex Kim' }, { name: 'Robin Day' }, { name: 'Kai Moss' }]} total={9} />,
  skeleton: <Skeleton label="Loading" loading shapes={<SkeletonShape className="w-32" />} />,
  bar: <ProgressBar label="Files" value={40} />,
  segments: <SegmentedControl label="Period" segments={options} defaultValue="b" />,
  select: <Select label="Category" options={options} defaultValue="b" native={false} />,
  icons: <>{['ghost', 'round', 'primary', 'destructive'].map((variant) => <IconButton key={variant} variant={variant} label={variant} icon={<svg />} badge="New items" />)}</>,
  menu: <Menu label="Actions" groups={[{ items: [{ label: 'Edit' }, { label: 'Copy' }] }, { items: [{ label: 'Move' }] }]} />,
  sheet: <Menu label="Share" container="action-sheet" groups={[{ items: [{ label: 'Send' }] }, { items: [{ label: 'Save' }] }]} />,
  dialog: <Dialog trigger={<button type="button">Delete</button>} title="Delete this product?" description="You cannot undo it." confirmLabel="Delete product" onConfirm={() => {}} />,
  bottom: <BottomSheet title="Comments" trigger={<button type="button">Show comments</button>}><p>Text</p></BottomSheet>,
  icon: <IconVerifiedFilled />,
  toasts: <ToastProvider defaultToasts={[{ tone: 'info', title: 'New order', text: 'Order 1042' }]} />,
}
`
beforeAll(async () => {
  client = await openClient({ switches: '', radios: '', tabs: '', group: '', skeleton: '', bar: '', segments: '', select: '', icons: '', menu: '', sheet: '', dialog: '', bottom: '', icon: '', toasts: '' }, code)
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

/** Opens a page with forced colors. */
async function forced(size?: { width: number; height: number }): Promise<[Page, Awaited<ReturnType<typeof forceColors>>]> {
  const page = await client.open({ reducedMotion: 'reduce', ...size })
  return [page, await forceColors(page)]
}
/** The outline of an element: its width, its style, and its color. */
const outline = async (page: Page, selector: string) => [await style(page, selector, 'outline-width'), await style(page, selector, 'outline-style'), await style(page, selector, 'outline-color')]
const fill = (page: Page, selector: string) => style(page, selector, 'background-color')

describe('Forced colors in Chrome', () => {
  it('switch/forced-colors: an edge shows the track; on, the track has the highlight color; the knob has a color on each track', async () => {
    const [page, system] = await forced()
    const [off, on] = ['#switches [role="switch"][aria-checked="false"]', '#switches [role="switch"][aria-checked="true"]']
    expect((await outline(page, off)).slice(0, 2)).toEqual(['1px', 'solid'])
    expect(await fill(page, on)).toBe(system.Highlight)
    expect(await fill(page, off)).not.toBe(system.Highlight)
    expect([await fill(page, `${off} > span`), await fill(page, `${on} > span`)]).toEqual([system.ButtonText, system.HighlightText])
    // The focus ring takes the place of the edge.
    await page.locator(off).focus()
    await page.keyboard.press('Shift')
    expect((await outline(page, off)).slice(0, 2)).toEqual(['2px', 'solid'])
  })

  it('radio-group/forced-colors: the dot of the selected option has the highlight color, and each ring has a border', async () => {
    const [page, system] = await forced()
    const [selected, other] = ['#radios [role="radio"][aria-checked="true"]', '#radios [role="radio"][aria-checked="false"]']
    expect(await fill(page, `${selected} [data-part="dot"]`)).toBe(system.Highlight)
    expect(await style(page, `${selected} [data-part="dot"]`, 'scale')).not.toBe('0')
    expect(await style(page, `${other} [data-part="dot"]`, 'scale')).toBe('0')
    expect(await style(page, other, 'border-top-width')).not.toBe('0px')
  })

  it('progress/forced-colors: an edge shows the track, and the fill has the highlight color', async () => {
    const [page, system] = await forced()
    expect(await outline(page, '#bar [data-part="track"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await fill(page, '#bar [data-part="fill"]')).toBe(system.Highlight)
  })

  it('progress/forced-colors: an outline in the gray of the system shows the shape of a skeleton', async () => {
    const [page, system] = await forced()
    expect(await outline(page, '#skeleton [data-part="shape"]')).toEqual(['1px', 'solid', system.GrayText])
  })

  it('tab-bar/forced-colors: the current destination has the highlight fill; the count and the dot are visible', async () => {
    const [page, system] = await forced()
    const [current, other] = ['#tabs [data-current]', '#tabs a:not([data-current])']
    // The color changes in 150 ms.
    const color = () => style(page, current, 'color')
    expect(await fill(page, current)).toBe(system.Highlight)
    await expect.poll(color).toBe(system.HighlightText)
    expect(await fill(page, other)).not.toBe(system.Highlight)
    // The pointer does not give the color of the author to the current destination.
    await page.locator(current).hover()
    await page.waitForTimeout(200)
    expect(await color()).toBe(system.HighlightText)
    expect([await fill(page, `${current} [data-part="count"]`), await style(page, `${current} [data-part="count"]`, 'color')]).toEqual([system.HighlightText, system.Highlight])
    expect(await outline(page, `${other} [data-part="count"]`)).toEqual(['1px', 'solid', system.CanvasText])
    expect(await fill(page, '#tabs [data-part="dot"]')).toBe(system.LinkText)
    // The ring is outside the fill, on the color of the page.
    await page.locator(current).focus()
    await page.keyboard.press('Shift')
    expect(await outline(page, current)).toEqual(['2px', 'solid', system.CanvasText])
  })

  it('icon-button/forced-colors: the dot for new items has a color of the system in each variant', async () => {
    const [page, system] = await forced()
    const dots = await page.locator('#icons [data-part="badge"]').evaluateAll((all) => all.map((el) => getComputedStyle(el).backgroundColor))
    expect(dots).toEqual(Array(4).fill(system.LinkText))
  })

  it('avatar/forced-colors: an outline shows the edge of each item of a group', async () => {
    const [page, system] = await forced()
    const items = page.locator('#group [data-part="item"]')
    expect(await items.count()).toBeGreaterThan(1)
    expect(await outline(page, '#group [data-part="item"]')).toEqual(['1px', 'solid', system.CanvasText])
  })

  it('segmented-control/forced-colors: an edge shows the track, and an outline shows the selected segment', async () => {
    const [page, system] = await forced()
    expect(await outline(page, '#segments [role="radiogroup"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await outline(page, '#segments [data-part="pill"]')).toEqual(['2px', 'solid', system.Highlight])
  })

  it('select/forced-colors: an outline shows the focus of the trigger, the edge of the list, and the active option', async () => {
    const [page, system] = await forced()
    const trigger = '#select [role="combobox"]'
    expect((await outline(page, trigger))[1]).toBe('none')
    await page.locator(trigger).focus()
    expect(await outline(page, trigger)).toEqual(['2px', 'solid', system.Highlight])
    await page.keyboard.press('Enter')
    const active = '[role="option"][data-highlighted]'
    await page.waitForSelector(active)
    expect(await outline(page, active)).toEqual(['2px', 'solid', system.Highlight])
    expect(await outline(page, '[data-part="list"]')).toEqual(['1px', 'solid', system.CanvasText])
  })

  it('menu/forced-colors: an outline shows the edge of the menu and the active item, and the line between two groups shows, also in the action sheet', async () => {
    const [page, system] = await forced()
    await page.getByRole('button', { name: 'Actions' }).click()
    await page.waitForSelector('[role="menu"]')
    expect(await outline(page, '[role="menu"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await fill(page, '[role="menu"] [role="separator"]')).toBe(system.CanvasText)
    await page.keyboard.press('ArrowDown')
    const active = '[role="menuitem"][data-highlighted]'
    await page.waitForSelector(active)
    expect(await outline(page, active)).toEqual(['2px', 'solid', system.Highlight])
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Share' }).click()
    await page.waitForSelector('[data-part="action-sheet"]')
    expect(await outline(page, '[data-part="action-sheet"]')).toEqual(['1px', 'solid', system.CanvasText])
    for (const line of ['[data-part="handle"]', '[role="separator"]']) expect(await fill(page, `[data-part="action-sheet"] ${line}`), line).toBe(system.CanvasText)
  })

  it('dialog/forced-colors: an outline shows the edge of the dialog, and on a phone the handle has a system color', async () => {
    const [page, system] = await forced({ width: 390, height: 844 })
    await page.locator('#dialog button').click()
    await page.waitForSelector('[role="alertdialog"]')
    expect(await outline(page, '[role="alertdialog"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await fill(page, '[role="alertdialog"] [data-part="handle"]')).toBe(system.CanvasText)
  })

  it('bottom-sheet/forced-colors: an outline shows the edge of the sheet, at the bottom and at the side, and the handle has a system color', async () => {
    for (const width of [390, 1024]) {
      const [page, system] = await forced({ width, height: 800 })
      await page.locator('#bottom button').click()
      await page.waitForSelector('[data-mono="bottom-sheet"][role="dialog"]')
      expect(await outline(page, '[data-mono="bottom-sheet"][role="dialog"]'), `${width} px`).toEqual(['1px', 'solid', system.CanvasText])
      if (width === 390) expect(await fill(page, '[data-part="handle"]')).toBe(system.CanvasText)
    }
  })

  it('the cut of a filled icon has the color of the page, and its shape has the color of the text', async () => {
    const [page, system] = await forced()
    const canvas = await page.evaluate(() => {
      document.body.style.backgroundColor = 'Canvas'
      return getComputedStyle(document.body).backgroundColor
    })
    expect(await style(page, '#icon path:last-child', 'stroke')).toBe(canvas)
    expect(await style(page, '#icon path:first-child', 'fill')).toBe(system.CanvasText)
  })

  it('toast/forced-colors: an outline shows the edge of the toast', async () => {
    const [page, system] = await forced()
    expect(await outline(page, '[data-part="container"][data-type="info"]')).toEqual(['1px', 'solid', system.CanvasText])
  })
})

/** The contrast of each color role on the three grounds of a theme: the lowest value. */
const lowest = (page: Page, roles: readonly string[]) =>
  page.evaluate((names) => {
    const css = getComputedStyle(document.documentElement)
    const luminance = (role: string) => {
      const hex = css.getPropertyValue(`--mono-color-role-${role}`).trim()
      const [r = 0, g = 0, b = 0] = (hex.match(/[0-9a-f]{2}/gi) ?? []).map((n) => Number.parseInt(n, 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    return Object.fromEntries(names.map((name) => [name, Math.min(...['bg', 'surface', 'raised'].map((ground) => ratio(luminance(name), luminance(ground))))]))
  }, roles)

describe('More contrast in Chrome', () => {
  const texts = ['fg-2', 'fg-muted'] as const
  const lines = ['line', 'line-strong', 'field-line'] as const

  it.each(['dark', 'light'])('more contrast: each text has 7 to 1 or more, and each line 3 to 1 or more (%s)', async (theme) => {
    const page = await client.open()
    await page.evaluate((name) => void (document.documentElement.dataset.theme = name), theme)
    const label = () => style(page, '#select [data-part="label"]', 'color')
    const [before, color] = [await lowest(page, [...texts, ...lines, 'line-subtle']), await label()]
    await page.emulateMedia({ contrast: 'more' })
    const after = await lowest(page, [...texts, ...lines, 'line-subtle'])
    for (const role of texts) expect(after[role], role).toBeGreaterThanOrEqual(7)
    for (const role of lines) expect(after[role], role).toBeGreaterThanOrEqual(3)
    for (const role of Object.keys(after)) expect(after[role], role).toBeGreaterThan(before[role] as number)
    // The components read the roles, thus their colors change too.
    expect(await label()).not.toBe(color)
  })

  it('more contrast: a part of the page with its own theme gets the colors of that theme', async () => {
    const page = await client.open()
    await page.emulateMedia({ contrast: 'more' })
    await page.evaluate(() => void (document.getElementById('select')!.dataset.theme = 'light'))
    const value = (selector: string) => style(page, selector, '--mono-color-role-fg-2')
    expect(await value('#select')).not.toBe(await value('html'))
    expect(await value('#select')).toBe(await style(page, '#select', '--mono-color-contrast-fg-2'))
  })
})
