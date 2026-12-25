// @vitest-environment node
// The browser test of the Popover: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(100, 100),
      touch: at(300, 100, 'data-density="touch"'),
      light: at(500, 100, 'data-density="pointer" data-theme="light"'),
      rtl: at(700, 100, 'data-density="pointer" dir="rtl"'),
      large: at(900, 100),
      bottom: at(100, 680),
      reduced: at(300, 300, 'data-density="pointer" data-motion="reduced"'),
      side: at(500, 300),
      sheet: at(700, 300),
    },
    `
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
import { Popover } from '@monorithm/react/components/popover/popover'
import { Button } from '@monorithm/react/components/button/button'
const one = (props) => <><Popover trigger={<Button variant="outline">Share</Button>} title="Share the list" description="Each person with the link can see it." {...props}>
  <input aria-label="Link" defaultValue="example.com/list" /><Button>Copy</Button></Popover><button type="button" className="after">After</button></>
const inSheet = (layout) => <BottomSheet layout={layout} trigger={<Button>Filters</Button>} title="Filters">{one({ container: 'popover' })}</BottomSheet>
const cells = { pointer: one(), touch: one(), light: one(), rtl: one(), large: one({ size: 'lg' }), bottom: one(), reduced: one(), side: inSheet('side'), sheet: inSheet('bottom') }
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const POPUP = '[data-mono="popover"] [data-part="surface"]'
async function show(page: Page, id: string) {
  await page.click(`#${id} button`)
  await page.waitForSelector(POPUP)
  await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, POPUP)
}

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Popover in Chrome', () => {
  it('popover/position and popover/width: 4 px below the start edge of the trigger, 300 px wide', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const popup = await box(page, POPUP)
    const trigger = await box(page, '#pointer button')
    expect(popup.y - (trigger.y + trigger.height)).toBeCloseTo(4, 0)
    expect(popup.x).toBeCloseTo(trigger.x, 0)
    expect(popup.width).toBe(300)
  })

  it('popover/position: with no space below, the popover goes above', async () => {
    const page = await client.open()
    await show(page, 'bottom')
    const popup = await box(page, POPUP)
    expect((await box(page, '#bottom button')).y - (popup.y + popup.height)).toBeCloseTo(4, 0)
  })

  it('popover/width: the large size is 400 px wide, and the popover stays inside the window', async () => {
    const page = await client.open()
    await show(page, 'large')
    const popup = await box(page, POPUP)
    expect(popup.width).toBe(400)
    expect(popup.x + popup.width).toBeLessThanOrEqual(1280)
  })

  it('popover/direction: in right-to-left, the popover aligns with the right edge of the trigger', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    const popup = await box(page, POPUP)
    const trigger = await box(page, '#rtl button')
    expect(popup.x + popup.width).toBeCloseTo(trigger.x + trigger.width, 0)
  })

  it('popover/look: the padding, the gap, the radius, and the colors of the dark theme', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect([await style(page, POPUP, 'padding'), await style(page, POPUP, 'row-gap'), await style(page, POPUP, 'border-radius')]).toEqual(['16px', '12px', '12px'])
    expect(await style(page, POPUP, 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await style(page, `${POPUP} [data-part="title"]`, 'color')).toBe('rgb(245, 245, 245)')
    expect(await style(page, `${POPUP} [data-part="description"]`, 'color')).toBe('rgb(158, 158, 158)')
  })

  it('popover/look: the colors of the light theme', async () => {
    const page = await client.open()
    await show(page, 'light')
    expect(await style(page, POPUP, 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await style(page, `${POPUP} [data-part="title"]`, 'color')).toBe('rgb(10, 10, 10)')
  })

  it('popover/density: the title is 14 px for pointer and 16 px for touch, and the description is 12 px and 13 px', async () => {
    const sizes = await Promise.all(
      ['pointer', 'touch'].map(async (id) => {
        const page = await client.open()
        await show(page, id)
        return [await style(page, `${POPUP} [data-part="title"]`, 'font-size'), await style(page, `${POPUP} [data-part="description"]`, 'font-size')]
      }),
    )
    expect(sizes).toEqual([['14px', '12px'], ['16px', '13px']])
  })

  it('popover/keyboard and popover/tab: the focus goes through the controls, then to the control after the trigger', async () => {
    const page = await client.open()
    await page.focus('#pointer button')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Link')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Copy')
    expect(await style(page, `${POPUP} button`, 'outline-width')).toBe('2px')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('after')
  })

  it('popover/trigger-look: the open trigger keeps the hover fill', async () => {
    const page = await client.open()
    await page.hover('#pointer button')
    await page.waitForTimeout(250)
    const hover = await style(page, '#pointer button', 'background-color')
    await show(page, 'pointer')
    await page.mouse.move(0, 700)
    await page.waitForTimeout(250)
    expect(await style(page, '#pointer button', 'background-color')).toBe(hover)
    expect(hover).not.toBe('rgba(0, 0, 0, 0)')
  })

  it('popover/motion and popover/motion-reduced: the start of the entrance, with and without motion', async () => {
    const start = (page: Page) =>
      page.locator(POPUP).evaluate((el) => {
        const duration = getComputedStyle(el).transitionDuration
        el.style.transition = 'none'
        el.setAttribute('data-starting-style', '')
        const css = getComputedStyle(el)
        return [css.scale, css.translate, css.opacity, duration]
      })
    const page = await client.open()
    await show(page, 'pointer')
    expect(await start(page)).toEqual(['0.98', '0px -4px', '0', '0.15s'])
    const reduced = await client.open()
    await show(reduced, 'reduced')
    expect(await start(reduced)).toEqual(['1', '0px', '0', '0.15s'])
  })

  it('popover/layer: a popover that opens from a bottom sheet is above the sheet, in its two layouts', async () => {
    const tops = await Promise.all(
      ['side', 'sheet'].map(async (id) => {
        const page = await client.open()
        await page.click(`#${id} button`)
        await page.waitForSelector('[data-mono="bottom-sheet"]')
        await page.waitForTimeout(500)
        await page.click('[data-mono="bottom-sheet"] [data-part="content"] button')
        await page.waitForSelector(POPUP)
        await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, POPUP)
        const popup = await box(page, POPUP)
        // The element that gets a press at the center of the popover.
        return page.evaluate(([x, y]) => document.elementFromPoint(x as number, y as number)?.closest('[data-mono]')?.getAttribute('data-mono'), [popup.x + popup.width / 2, popup.y + 8])
      }),
    )
    expect(tops).toEqual(['popover', 'popover'])
  })

  it('popover/phone: a change of the window keeps the open popover, the typed text, and the focus', async () => {
    const page = await client.open({ width: 844, height: 390 })
    await page.click('#pointer button')
    await page.fill('[role="dialog"] input', 'hello')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(400)
    expect(await page.locator('[role="dialog"] input').inputValue()).toBe('hello')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Link')
    // The next opening uses the container of the new window. The trigger gets the focus back.
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Share')
    await page.keyboard.press('Enter')
    await page.waitForSelector('[data-mono="bottom-sheet"]')
  })

  it('popover/phone: at 390 px, the task is in a sheet at the bottom edge with the full width', async () => {
    const page = await client.open({ width: 390, height: 800 })
    await page.click('#pointer button')
    await page.waitForSelector('[role="dialog"]')
    await page.waitForTimeout(500)
    const sheet = await box(page, '[role="dialog"]')
    expect(sheet.width).toBe(390)
    expect(sheet.y + sheet.height).toBeGreaterThanOrEqual(799)
    expect(await page.locator('[role="dialog"] input').isVisible()).toBe(true)
  })
})
