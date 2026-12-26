// @vitest-environment node
// The browser test of the tips of the controls with only an icon (contract: tooltip): the layer, the scroll, the keys, and the
// forced colors in a real Chrome. The tests of the look and of the motion are in tooltip.browser.test.tsx, and the test of the
// tip in full screen is in video-player.browser.test.tsx.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

beforeAll(async () => {
  client = await openClient(
    {
      bar: 'data-density="pointer" style="position:absolute;left:200px;top:100px"',
      scroller: 'data-density="pointer" style="position:absolute;left:600px;top:100px"',
      gallery: 'data-density="pointer" style="position:absolute;left:640px;top:300px;width:400px"',
      toast: 'data-density="pointer"',
      native: 'data-density="pointer" style="position:absolute;left:200px;top:200px"',
      command: 'data-density="pointer" style="position:absolute;left:200px;top:300px"',
    },
    `
import { useRef, useState } from 'react'
import { Button } from '@monorithm/react/components/button/button'
import { CommandMenu } from '@monorithm/react/components/command-menu/command-menu'
import { Dialog } from '@monorithm/react/components/dialog/dialog'
import { Gallery } from '@monorithm/react/components/gallery/gallery'
import { IconButton } from '@monorithm/react/components/icon-button/icon-button'
import { Menu } from '@monorithm/react/components/menu/menu'
import { SegmentedControl } from '@monorithm/react/components/segmented-control/segmented-control'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { IconGrid, IconMore, IconSearch, IconSidebar } from '@monorithm/react/icons'
const photo = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#888"/></svg>')
const segments = [{ value: 'grid', label: 'Grid', icon: <IconGrid />, iconOnly: true }, { value: 'list', label: 'List', icon: <IconSidebar />, iconOnly: true }]
function Bar() {
  const [open, setOpen] = useState(false)
  return <div style={{ display: 'flex', gap: 8 }}>
    <button id="before" type="button">Before</button>
    <IconButton label="Delete" icon={<IconSearch />} onClick={() => setOpen(true)} />
    <SegmentedControl label="Layout" defaultValue="grid" segments={segments} />
    <Menu label="More actions" icon={<IconMore />} items={[{ label: 'Print' }]} />
    <Dialog open={open} onOpenChange={setOpen} title="Delete the list?" description="You cannot get it back." confirmLabel="Delete" cancelLabel="Keep" />
  </div>
}
function Say() {
  const toast = useToast()
  return <Button onClick={() => toast.add({ tone: 'danger', title: 'The list is not saved' })}>Save</Button>
}
function Native() {
  const dialog = useRef(null)
  return <><Button onClick={() => dialog.current.showModal()}>Open</Button><dialog ref={dialog} style={{ padding: 60 }}><IconButton label="Search" icon={<IconSearch />} /></dialog></>
}
const cells = {
  bar: <Bar />,
  scroller: <div id="box" style={{ position: 'relative', width: 200, height: 120, overflow: 'auto' }}><div style={{ height: 600, paddingTop: 60 }}><IconButton label="Search" icon={<IconSearch />} /></div></div>,
  gallery: <Gallery title="A bag" photos={[{ src: photo }, { src: photo }]} />,
  toast: <ToastProvider><Say /></ToastProvider>,
  native: <Native />,
  command: <CommandMenu groups={[{ label: 'Go to', commands: [{ value: 'home', label: 'Home', onSelect: () => {} }] }]} trigger={<Button>Commands</Button>} />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const TIP = '[role="tooltip"]'
const gone = (page: Page) => page.waitForFunction((s) => !document.querySelector(s), TIP)
/** Shows the tip of a control with the mouse, and waits for the end of its entrance. */
async function show(page: Page, selector: string) {
  await page.hover(selector)
  await page.waitForSelector(TIP)
  await page.waitForFunction((s) => document.querySelector(s)?.matches(':not([data-starting-style])') && document.querySelector(s)?.getAnimations().length === 0, TIP)
}
/** The component that the user sees at the center of the tip. */
async function onTop(page: Page): Promise<string | null | undefined> {
  const { x, y, width, height } = await box(page, TIP)
  return page.evaluate(([left, top]) => document.elementFromPoint(left as number, top as number)?.closest('[data-mono]')?.getAttribute('data-mono'), [x + width / 2, y + height / 2])
}
const text = (page: Page) => page.locator(TIP).allTextContents()

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('the tips of the controls with only an icon, in Chrome', () => {
  it('tooltip/layer: the tip is above a toast, and above a modal dialog of the browser', async () => {
    const places = [
      ['#toast button', '[data-mono="toast"] button[aria-label]'],
      ['#native button', 'dialog button'],
    ] as const
    const seen = await Promise.all(
      places.map(async ([opener, control]) => {
        const page = await client.open()
        await page.click(opener)
        await page.waitForSelector(control)
        await page.waitForTimeout(500)
        await show(page, control)
        return onTop(page)
      }),
    )
    expect(seen).toEqual(['tooltip', 'tooltip'])
  })

  it('tooltip/position: the tip stays at its trigger when the page scrolls, and a tip of the focus goes away with its trigger', async ({ expect }) => {
    const page = await client.open()
    const gap = async () => (await box(page, '#scroller button')).y - (await box(page, TIP)).y - (await box(page, TIP)).height
    const scroll = (top: number) => page.evaluate((y) => document.getElementById('box')?.scrollTo(0, y), top)
    await show(page, '#scroller button')
    expect(await gap()).toBeCloseTo(6, 0)
    await scroll(12)
    await expect.poll(gap).toBeCloseTo(6, 0)
    await page.mouse.move(0, 600)
    await gone(page)
    await scroll(0)
    await page.focus('#scroller button')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await page.waitForSelector(TIP)
    await scroll(30)
    await expect.poll(gap).toBeCloseTo(6, 0)
    await scroll(300)
    await gone(page)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Search')
  })

  it('tooltip/focus and tooltip/icon-only: Tab and an arrow key show the name, and a press shows no tip', async ({ expect }) => {
    const page = await client.open()
    await page.focus('#before')
    await page.keyboard.press('Tab')
    await expect.poll(() => text(page)).toEqual(['Delete'])
    await page.keyboard.press('Tab')
    await expect.poll(() => text(page)).toEqual(['Grid'])
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => text(page)).toEqual(['List'])
    await page.keyboard.press('Tab')
    await expect.poll(() => text(page)).toEqual(['More actions'])
    // tooltip/press: Enter opens the menu, and the tip goes away.
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="menu"]')
    await gone(page)
  })

  it('tooltip/focus: when a dialog gives the focus back, no tip shows', async () => {
    const page = await client.open()
    for (const close of ['Escape', 'Enter']) {
      await page.focus('#before')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await page.waitForSelector('[role="alertdialog"]')
      await page.waitForFunction(() => document.activeElement?.closest('[role="alertdialog"]'))
      // The focus is on the button Keep, or Escape does the same.
      await page.keyboard.press(close)
      await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Delete')
      await page.waitForTimeout(300)
      expect([close, await text(page)]).toEqual([close, []])
    }
  })

  it('tooltip/stay: the controls on a photo stay in view while the pointer is on their tip', async () => {
    const page = await client.open()
    await page.hover('#gallery [data-part="track"]')
    await show(page, '#gallery [data-part="next"] button, #gallery button[data-part="next"]')
    const tip = await box(page, TIP)
    const next = '#gallery button[aria-label="Next photo"]'
    await page.mouse.move(tip.x + tip.width / 2, tip.y + 3, { steps: 8 })
    await page.waitForTimeout(400)
    const opacity = await page.locator(next).evaluate((el) => Number(getComputedStyle(el.parentElement as Element).opacity) * Number(getComputedStyle(el).opacity))
    expect([await text(page), opacity]).toEqual([['Next photo'], 1])
  })

  it('tooltip/icon-only: the close button of the command menu shows a tip only in a narrow window, where it has no text', async ({ expect }) => {
    const close = '[data-mono="command-menu"] [data-part="close"]'
    for (const [width, tip] of [[600, ['Close']], [1200, []]] as const) {
      const page = await client.open({ width, height: 700, only: ['command'] })
      await page.click('#command button')
      await page.waitForSelector(close)
      await page.waitForTimeout(400)
      expect(await page.locator(`${close} [data-part="key"]`).isVisible()).toBe(width === 1200)
      await page.hover(close)
      // No tip comes in the wide window, also after the usual wait.
      if (width === 1200) await page.waitForTimeout(800)
      await expect.poll(() => text(page)).toEqual(tip)
      await page.mouse.move(5, 5)
      await page.waitForTimeout(200)
      await page.keyboard.press('Tab')
      await page.waitForTimeout(300)
      expect([await page.evaluate(() => document.activeElement?.getAttribute('data-part')), await text(page)]).toEqual(['close', tip])
    }
  })

  it('tooltip/hover-only: on a touch screen, a press shows no tip', async () => {
    const page = await client.open({ hasTouch: true, isMobile: true })
    await page.tap('#scroller button')
    await page.waitForTimeout(700)
    expect(await text(page)).toEqual([])
  })

  it('tooltip/look: with the forced colors of the system, an outline shows the edge of the tip', async () => {
    const page = await client.open()
    await page.emulateMedia({ forcedColors: 'active' })
    await show(page, '#scroller button')
    expect(await style(page, TIP, 'outline-style')).toBe('solid')
    expect(Number.parseFloat(await style(page, TIP, 'outline-width'))).toBeGreaterThanOrEqual(1)
  })
})
